from datetime import datetime
from uuid import UUID
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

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
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Create(Input):
    name: str = Field(min_length=1, max_length=180)


class Record(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    created_at: datetime


class Agreement(Record):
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
    contract_id: UUID
    filename: str
    digest: str


class Detail(Agreement):
    documents: list[FileInfo] = []


class Segment(Record):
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
