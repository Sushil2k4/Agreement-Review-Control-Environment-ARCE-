from typing import Annotated, Literal
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import Select, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import Clause, Contract, Document, Event, Finding, Policy, now, session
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
)

app = FastAPI(
    title="ARCE",
    version="1.0",
    responses={i: {"model": Error} for i in (404, 409, 413, 415, 422)},
)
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
def health(db: DB) -> dict[str, str]:
    db.execute(select(1))
    return {"status": "ok"}


@app.post(V + "/contracts", status_code=201)
def create(body: Create, db: DB) -> Agreement:
    c = Contract(name=body.name)
    db.add(c)
    db.commit()
    return Agreement.model_validate(c)


@app.get(V + "/contracts")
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
            .where(Finding.contract_id.in_([x.id for x in result.items]))
            .group_by(Finding.contract_id)
        ).all()
    )
    for item in result.items:
        item.finding_count = counts.get(item.id, 0)
    return result


@app.get(V + "/contracts/{contract_id}")
def detail(contract_id: UUID, db: DB) -> Detail:
    result = Detail.model_validate(get_contract(db, contract_id))
    result.documents = [
        FileInfo.model_validate(x)
        for x in db.scalars(select(Document).where(Document.contract_id == contract_id))
    ]
    result.finding_count = db.scalar(
        select(func.count()).where(Finding.contract_id == contract_id)
    )
    return result


@app.post(V + "/contracts/{contract_id}/documents", status_code=201)
def upload(contract_id: UUID, file: UploadFile, db: DB) -> FileInfo:
    doc = ingest(
        db, draft(db, contract_id), file.filename or "", file.file.read(LIMIT + 1)
    )
    db.commit()
    return FileInfo.model_validate(doc)


@app.get(V + "/contracts/{contract_id}/clauses")
def clauses(contract_id: UUID, db: DB, page: Paging) -> Page[Segment]:
    get_contract(db, contract_id)
    return page.read(
        db,
        select(Clause)
        .where(Clause.contract_id == contract_id)
        .order_by(Clause.document_id, Clause.position),
        Segment,
    )


@app.get(V + "/policies")
def policies(db: DB, page: Paging) -> Page[RuleView]:
    return page.read(db, select(Policy).order_by(Policy.code), RuleView)


@app.post(V + "/policies", status_code=201)
def add_rule(db: DB, body: Rule) -> RuleView:
    if body.version != 1:
        raise HTTPException(422, "New policies start at version 1")
    p = Policy(**body.model_dump())
    db.add(p)
    db.commit()
    return RuleView.model_validate(p)


@app.put(V + "/policies/{id}")
def edit_rule(id: UUID, body: Rule, db: DB) -> RuleView:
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


@app.post(V + "/contracts/{contract_id}/analyze")
def run_analysis(contract_id: UUID, db: DB) -> Detail:
    analyze(db, draft(db, contract_id))
    db.commit()
    return detail(contract_id, db)


@app.get(V + "/findings")
def findings(
    db: DB,
    page: Paging,
    contract_id: UUID | None = None,
    status: Status | Literal["OPEN"] | None = None,
    category: Category | None = None,
    severity: Severity | None = None,
) -> Page[Issue]:
    stmt = select(Finding).order_by(Finding.created_at.desc(), Finding.id)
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


@app.get(V + "/findings/{finding_id}")
def issue(finding_id: UUID, db: DB) -> Issue:
    f = db.get(Finding, finding_id)
    if not f:
        raise HTTPException(404, "Finding not found")
    return Issue.model_validate(f)


@app.get(V + "/overview")
def overview(db: DB) -> Overview:
    pending = Finding.status.in_(["PENDING", "IN_REVIEW"])
    return Overview(
        agreements=db.scalar(select(func.count()).select_from(Contract)),
        awaiting=db.scalar(
            select(func.count()).where(Contract.status == "AWAITING_REVIEW")
        ),
        open=db.scalar(select(func.count()).where(pending)),
        high=db.scalar(select(func.count()).where(pending, Finding.severity == "High")),
        recent=contracts(db, Window(5), "", "REVIEWED").items,
        activity=Window(6)
        .read(db, select(Event).order_by(Event.created_at.desc()), Activity)
        .items,
    )


@app.post(V + "/findings/{finding_id}/review")
def review(finding_id: UUID, body: Decision, db: DB) -> Issue:
    parent = db.scalar(select(Finding.contract_id).where(Finding.id == finding_id))
    if not parent:
        raise HTTPException(404, "Finding not found")
    contract = get_contract(db, parent, True)
    f = db.get(Finding, finding_id, with_for_update=True)
    if f.status not in ("PENDING", "IN_REVIEW") or f.status == body.status:
        raise HTTPException(409, "Decision no longer available")
    db.add(
        Event(
            contract_id=parent,
            finding_id=f.id,
            actor=body.actor,
            action="Review",
            previous=f.status,
            current=body.status,
            justification=body.justification,
        )
    )
    f.status = body.status
    contract.updated = now()
    db.flush()
    if not db.scalar(
        select(func.count()).where(
            Finding.contract_id == parent, Finding.status.in_(["PENDING", "IN_REVIEW"])
        )
    ):
        contract.status = "REVIEWED"
    db.commit()
    return Issue.model_validate(f)


@app.get(V + "/contracts/{contract_id}/audit")
def history(contract_id: UUID, page: Paging, db: DB) -> Page[Activity]:
    get_contract(db, contract_id)
    return page.read(
        db,
        select(Event)
        .where(Event.contract_id == contract_id)
        .order_by(Event.created_at, Event.id),
        Activity,
    )
