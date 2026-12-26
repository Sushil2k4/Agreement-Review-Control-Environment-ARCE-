from typing import Annotated, Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    FastAPI,
    HTTPException,
    Query,
    Request,
    UploadFile,
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import Select, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import Admin, Writer, router, workspace
from app.boundary import Boundary
from app.comparison import Report, compare
from app.db import (
    Clause,
    Contract,
    Document,
    Event,
    Finding,
    Policy,
    Version,
    active_versions,
    now,
    session,
    version,
)
from app.ingestion import LIMIT, ingest
from app.rules import analyze
from app.schemas import (
    Activity,
    Agreement,
    Category,
    Create,
    Decision,
    Detail,
    Error,
    FileInfo,
    Issue,
    Overview,
    Page,
    Rule,
    RuleView,
    Segment,
    Severity,
    Status,
    VersionView,
)
from app.services.audit_verification import Verification, verify

app = FastAPI(
    title="ARCE",
    version="2.1",
    openapi_url=None,
    docs_url=None,
    redoc_url=None,
    responses={
        i: {"model": Error} for i in (401, 403, 404, 409, 413, 415, 422, 429, 503)
    },
)
app.add_middleware(Boundary)
app.include_router(router)
protected = APIRouter(dependencies=[Depends(workspace)])
V = "/api/v1"
DB = Annotated[Session, Depends(session)]


class Window:
    def __init__(
        self,
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
        offset: Annotated[int, Query(ge=0)] = 0,
    ):
        self.limit, self.offset = limit, offset

    def read[T](self, db: Session, stmt: Select, model: type[T]) -> Page[T]:
        total = db.scalar(
            select(func.count()).select_from(stmt.order_by(None).subquery())
        )
        return Page[model](
            items=[
                model.model_validate(x)
                for x in db.scalars(stmt.limit(self.limit).offset(self.offset))
            ],
            total=total,
        )


Paging = Annotated[Window, Depends()]


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, exc: RequestValidationError) -> JSONResponse:
    issue = exc.errors()[0]
    return JSONResponse({"detail": f"{issue['loc'][-1]} — {issue['msg']}"}, 422)


@app.exception_handler(IntegrityError)
async def conflict(request: Request, exc: IntegrityError) -> JSONResponse:
    return JSONResponse({"detail": "Duplicate document or conflicting record"}, 409)


def get_contract(db: Session, id: UUID, lock: bool = False) -> Contract:
    c = db.get(Contract, id, with_for_update=lock)
    if not c:
        raise HTTPException(404, "Agreement not found")
    return c


def draft(db: Session, id: UUID) -> Contract:
    c = get_contract(db, id, True)
    if c.status != "DRAFT":
        raise HTTPException(409, "Analysis already finalized")
    return c


@app.get(V + "/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get(V + "/ready")
def ready(db: DB) -> dict[str, str]:
    db.execute(select(1))
    return {"status": "ok"}


@protected.post(V + "/contracts", status_code=201)
def create(user: Writer, body: Create, db: DB) -> Agreement:
    c = Contract(name=body.name)
    db.add(c)
    db.commit()
    return Agreement.model_validate(c)


@protected.get(V + "/contracts")
def contracts(
    db: DB,
    page: Paging,
    q: str = "",
    status: Literal["DRAFT", "AWAITING_REVIEW", "REVIEWED", "NO_FLAGS"] | None = None,
) -> Page[Agreement]:
    stmt = select(Contract).order_by(Contract.updated.desc(), Contract.id)
    if status:
        stmt = stmt.where(Contract.status == status)
    if "\x00" in q:
        raise HTTPException(422, "Invalid query")
    if q:
        stmt = stmt.where(
            or_(
                Contract.name.icontains(q, autoescape=True),
                Contract.parties.icontains(q, autoescape=True),
            )
        )
    result = page.read(db, stmt, Agreement)
    counts = dict(
        db.execute(
            select(Finding.contract_id, func.count())
            .where(
                Finding.version_id.in_(active_versions()),
                Finding.contract_id.in_([x.id for x in result.items]),
            )
            .group_by(Finding.contract_id)
        ).all()
    )
    for item in result.items:
        item.finding_count = counts.get(item.id, 0)
    return result


@protected.get(V + "/contracts/{contract_id}")
def detail(contract_id: UUID, db: DB) -> Detail:
    result = Detail.model_validate(get_contract(db, contract_id))
    result.documents = [
        FileInfo.model_validate(x)
        for x in db.scalars(
            select(Document).where(
                Document.contract_id == contract_id,
                Document.version_id.in_(active_versions()),
            )
        )
    ]
    result.finding_count = db.scalar(
        select(func.count()).where(
            Finding.contract_id == contract_id,
            Finding.version_id.in_(active_versions()),
        )
    )
    return result


@protected.post(V + "/contracts/{contract_id}/documents", status_code=201)
def upload(user: Writer, contract_id: UUID, file: UploadFile, db: DB) -> FileInfo:
    doc = ingest(
        db,
        draft(db, contract_id),
        file.filename or "",
        file.file.read(LIMIT + 1),
        user,
        file.content_type,
    )
    db.commit()
    return FileInfo.model_validate(doc)


@protected.get(V + "/contracts/{contract_id}/clauses")
def clauses(
    contract_id: UUID, db: DB, page: Paging, version_id: UUID | None = None
) -> Page[Segment]:
    get_contract(db, contract_id)
    return page.read(
        db,
        select(Clause)
        .where(
            Clause.contract_id == contract_id,
            Clause.version_id == version_id
            if version_id
            else Clause.version_id.in_(active_versions()),
        )
        .order_by(Clause.document_id, Clause.position),
        Segment,
    )


@protected.get(V + "/policies")
def policies(db: DB, page: Paging) -> Page[RuleView]:
    return page.read(db, select(Policy).order_by(Policy.code), RuleView)


@protected.post(V + "/policies", status_code=201)
def add_rule(user: Admin, db: DB, body: Rule) -> RuleView:
    if body.version != 1:
        raise HTTPException(422, "New policies start at version 1")
    p = Policy(**body.model_dump())
    db.add(p)
    db.commit()
    return RuleView.model_validate(p)


@protected.put(V + "/policies/{id}")
def edit_rule(user: Admin, id: UUID, body: Rule, db: DB) -> RuleView:
    p = db.get(Policy, id, with_for_update=True)
    if not p:
        raise HTTPException(404, "Policy not found")
    if p.version != body.version or p.code != body.code:
        raise HTTPException(409, "Code or version conflict")
    for k, v in body.model_dump().items():
        setattr(p, k, v)
    p.version += 1
    db.commit()
    return RuleView.model_validate(p)


@protected.post(V + "/contracts/{contract_id}/analyze")
def run_analysis(user: Writer, contract_id: UUID, db: DB) -> Detail:
    analyze(db, draft(db, contract_id), user)
    db.commit()
    return detail(contract_id, db)


@protected.get(V + "/findings")
def findings(
    db: DB,
    page: Paging,
    contract_id: UUID | None = None,
    version_id: UUID | None = None,
    status: Status | Literal["OPEN"] | None = None,
    category: Category | None = None,
    severity: Severity | None = None,
) -> Page[Issue]:
    stmt = (
        select(Finding)
        .where(
            Finding.version_id == version_id
            if version_id
            else Finding.version_id.in_(active_versions())
        )
        .order_by(Finding.created_at.desc(), Finding.id)
    )
    if status == "OPEN":
        stmt = stmt.where(Finding.status.in_(["PENDING", "IN_REVIEW"]))
        status = None
    for field, value in [
        (Finding.contract_id, contract_id),
        (Finding.category, category),
        (Finding.severity, severity),
        (Finding.status, status),
    ]:
        if value:
            stmt = stmt.where(field == value)
    return page.read(db, stmt, Issue)


@protected.get(V + "/findings/{finding_id}")
def issue(finding_id: UUID, db: DB) -> Issue:
    f = db.get(Finding, finding_id)
    if not f:
        raise HTTPException(404, "Finding not found")
    return Issue.model_validate(f)


@protected.get(V + "/overview")
def overview(db: DB) -> Overview:
    pending = Finding.status.in_(["PENDING", "IN_REVIEW"]) & Finding.version_id.in_(
        active_versions()
    )
    return Overview(
        agreements=db.scalar(select(func.count()).select_from(Contract)),
        awaiting=db.scalar(
            select(func.count()).where(Contract.status == "AWAITING_REVIEW")
        ),
        open=db.scalar(select(func.count()).where(pending)),
        high=db.scalar(select(func.count()).where(pending, Finding.severity == "High")),
        recent=contracts(db, Window(5), "", "REVIEWED").items,
        activity=Window(6)
        .read(
            db,
            select(Event)
            .where(Event.contract_id.is_not(None))
            .order_by(Event.sequence.desc()),
            Activity,
        )
        .items,
    )


@protected.post(V + "/findings/{finding_id}/review")
def review(user: Writer, finding_id: UUID, body: Decision, db: DB) -> Issue:
    parent = db.scalar(select(Finding.contract_id).where(Finding.id == finding_id))
    if not parent:
        raise HTTPException(404, "Finding not found")
    contract = get_contract(db, parent, True)
    f = db.get(Finding, finding_id, with_for_update=True)
    v = version(db, contract)
    if v.id != f.version_id:
        raise HTTPException(409, "Historical findings are closed")
    if f.status not in ("PENDING", "IN_REVIEW") or f.status == body.status:
        raise HTTPException(409, "Decision no longer available")
    from app.services.audit import append

    append(
        db,
        Event(
            version_id=v.id,
            contract_id=parent,
            finding_id=f.id,
            actor=user.email,
            actor_id=user.id,
            action="Review",
            previous=f.status,
            current=body.status,
            justification=body.justification,
        ),
    )
    f.status = body.status
    contract.updated = now()
    db.flush()
    if not db.scalar(
        select(func.count()).where(
            Finding.version_id == v.id, Finding.status.in_(["PENDING", "IN_REVIEW"])
        )
    ):
        contract.status = v.status = "REVIEWED"
    db.commit()
    return Issue.model_validate(f)


@protected.get(V + "/contracts/{contract_id}/audit")
def history(contract_id: UUID, page: Paging, db: DB) -> Page[Activity]:
    get_contract(db, contract_id)
    return page.read(
        db,
        select(Event).where(Event.contract_id == contract_id).order_by(Event.sequence),
        Activity,
    )


@protected.get(V + "/contracts/{contract_id}/versions")
def versions(
    contract_id: UUID, db: DB, page: Paging, version_id: UUID | None = None
) -> Page[VersionView]:
    get_contract(db, contract_id)
    result = page.read(
        db,
        select(Version)
        .where(
            Version.contract_id == contract_id,
            Version.id == version_id if version_id else True,
        )
        .order_by(Version.number.desc()),
        VersionView,
    )
    by_id = {v.id: v for v in result.items}
    for doc in db.scalars(
        select(Document)
        .where(Document.version_id.in_(list(by_id)))
        .order_by(Document.created_at)
    ):
        by_id[doc.version_id].files.append(FileInfo.model_validate(doc))
    return result


@protected.post(V + "/contracts/{contract_id}/versions", status_code=201)
def replace(
    contract_id: UUID, base: int, file: UploadFile, user: Writer, db: DB
) -> Detail:
    c = get_contract(db, contract_id, True)
    if c.status == "DRAFT" or c.revision != base:
        raise HTTPException(409, "Analyze the latest draft or refresh before replacing")
    c.revision += 1
    c.title = c.effective = c.expiration = c.law = c.parties = None
    ingest(
        db, c, file.filename or "", file.file.read(LIMIT + 1), user, file.content_type
    )
    analyze(db, c, user)
    db.commit()
    return detail(contract_id, db)


@protected.get(V + "/audit/verify")
def verify_history(user: Admin, db: DB) -> Verification:
    return verify(db)


@protected.get(V + "/contracts/{contract_id}/versions/{number}/compare")
def comparison(contract_id: UUID, number: int, db: DB) -> Report:
    return compare(db, contract_id, number)


@protected.get(V + "/clauses/{id}")
def passage(id: UUID, db: DB) -> Segment:
    x = db.get(Clause, id)
    if not x:
        raise HTTPException(404, "Clause not found")
    return Segment.model_validate(x)


@protected.get(V + "/openapi.json", include_in_schema=False)
def schema(user: Admin) -> dict:
    return app.openapi()


app.include_router(protected)
