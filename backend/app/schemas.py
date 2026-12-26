from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Category = Literal[
    "Termination",
    "Confidentiality",
    "Liability",
    "Indemnification",
    "Data Protection",
    "Governing Law",
    "Dispute Resolution",
    "Audit Rights",
    "Payment Terms",
    "Renewal",
    "Other",
]
Severity = Literal["High", "Medium", "Low"]
Status = Literal["PENDING", "IN_REVIEW", "ACCEPTED", "REJECTED", "OVERRIDDEN"]


class Input(BaseModel):
    @field_validator("*", mode="before")
    @classmethod
    def reject_null_byte(cls, value: object) -> object:
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("Invalid text")
        return value

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Create(Input):
    name: str = Field(min_length=1, max_length=180)


class Record(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    created_at: datetime


class Agreement(Record):
    revision: int
    name: str
    title: str | None
    parties: str | None
    effective: str | None
    expiration: str | None
    law: str | None
    status: str
    analysis: str
    updated: datetime
    finding_count: int = 0


class FileInfo(Record):
    version_id: UUID
    uploaded_by: UUID | None
    uploader: str | None
    mime: str | None
    size: int | None
    storage_ref: UUID | None
    contract_id: UUID
    filename: str
    digest: str


class Detail(Agreement):
    documents: list[FileInfo] = []


class Segment(Record):
    version_id: UUID
    contract_id: UUID
    document_id: UUID
    position: int
    original: str
    normalized: str
    category: Category
    section: str
    page: int | None
    confidence: float
    uncertain: bool


class Page[T](BaseModel):
    items: list[T]
    total: int


class Error(BaseModel):
    detail: str


class Rule(Input):
    code: str = Field(pattern="^POL-[A-Z0-9-]{2,40}$")
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=500)
    requirement: str = Field(min_length=1, max_length=500)
    category: Category
    severity: Severity
    active: bool = True
    kind: Literal["presence", "dates", "notice", "cap"]
    threshold: int | None = Field(default=None, ge=1, le=2000000000)
    version: int = Field(default=1, ge=1)

    @model_validator(mode="after")
    def valid(self) -> Self:
        if (self.kind in ("notice", "cap")) != (self.threshold is not None):
            raise ValueError("Threshold required only for notice and cap")
        if self.category != {
            "notice": "Termination",
            "cap": "Liability",
            "dates": "Other",
        }.get(self.kind, self.category):
            raise ValueError("Rule category mismatch")
        return self


class RuleView(Rule, Record):
    pass


class Issue(Record):
    version_id: UUID
    contract_id: UUID
    clause_id: UUID | None
    policy_id: UUID
    policy_ref: str
    category: Category
    severity: Severity
    description: str
    expected: str
    observed: str | None
    evidence: str
    method: str
    status: Status


class Activity(Record):
    sequence: int
    version_id: UUID | None
    previous_hash: str
    event_hash: str
    contract_id: UUID
    finding_id: UUID | None
    actor: str
    actor_id: UUID | None
    action: str
    previous: str | None
    current: str
    justification: str | None


class Overview(BaseModel):
    agreements: int
    awaiting: int
    open: int
    high: int
    recent: list[Agreement]
    activity: list[Activity]


class Decision(Input):
    justification: str | None = Field(None, max_length=2000)
    status: Literal["IN_REVIEW", "ACCEPTED", "REJECTED", "OVERRIDDEN"]

    @model_validator(mode="after")
    def reason(self) -> Self:
        if self.status in ("REJECTED", "OVERRIDDEN") and not self.justification:
            raise ValueError("Justification required")
        return self


class VersionView(Record):
    contract_id: UUID
    number: int
    status: str
    snapshot: dict
    files: list[FileInfo] = []
