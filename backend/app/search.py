"""Small in-memory latent semantic index with explicit topical training corpus."""

import re
from dataclasses import dataclass
from typing import Protocol

import numpy as np
from rank_bm25 import BM25Plus

from app.db import Clause, Policy

TRAINING = [
    "termination terminate exit cancellation cancel end withdraw rescind discontinue",
    "termination notice written advance warning cancel exit terminate days",
    "liability damages compensation exposure indemnity responsibility cap ceiling",
    "liability limit maximum aggregate capped exceed damages ceiling",
    "governing law jurisdiction courts venue governed laws choice",
    "governing law construed legislation interpreted statutes applicable",
    "audit rights inspect inspection audit examine books records access",
    "audit inspection verify ledgers review examine accounts records auditors",
    "confidentiality confidential secret secrecy disclosure proprietary protected private",
    "confidentiality nondisclosure disclose share sensitive information confidential",
    "payment invoices pay fees charges invoice remittance settlement",
    "renewal extend extension renew automatic rollover term",
    "protection personal privacy deletion data encryption processing",
    "arbitration dispute mediation tribunal settlement resolution",
    "effective expiration dates commencement expires expiry date",
    "indemnification indemnify claims defend indemnity harmless",
]


def tokens(text: str) -> list[str]:
    return re.findall(r"[a-z]{3,}", text.casefold())


class Encoder(Protocol):
    def encode(self, text: str) -> np.ndarray: ...


class Latent:
    def __init__(self) -> None:
        self.index = {
            t: i for i, t in enumerate(sorted(set(tokens(" ".join(TRAINING)))))
        }
        matrix = np.zeros((len(self.index), len(TRAINING)))
        for i, line in enumerate(TRAINING):
            for t in tokens(line):
                matrix[self.index[t], i] += 1
        u, s, _ = np.linalg.svd(matrix, full_matrices=False)
        self.vectors = u[:, :11] * s[:11]

    def encode(self, text: str) -> np.ndarray:
        rows = [self.index[t] for t in tokens(text) if t in self.index]
        vec = self.vectors[rows].sum(axis=0)
        return vec / max(float(np.linalg.norm(vec)), 1e-8)


model = Latent()
DEFAULT = 0.49


@dataclass(frozen=True)
class Hit:
    clause: Clause
    policy: Policy
    lexical: float
    semantic: float
    score: float

    def source(self) -> dict:
        x = self.clause
        return dict(
            version=str(x.version_id),
            clause=str(x.id),
            policy=self.policy.code,
            policy_version=self.policy.version,
            section=x.section,
            page=x.page,
        )

    def trace(self) -> dict:
        return dict(
            **self.source(),
            lexical=round(self.lexical, 4),
            semantic=round(self.semantic, 4),
            score=round(self.score, 4),
        )


def retrieve(
    rows: list[Clause],
    policies: list[Policy],
    floor: float = DEFAULT,
    mode: str = "hybrid",
    encoder: Encoder = model,
) -> list[Hit]:
    passages = [x.original[:1500] for x in rows]
    corpus = list(map(tokens, passages))
    if not any(corpus):
        return []
    index = BM25Plus(corpus, delta=0)
    vectors = np.array([encoder.encode(x) for x in passages])
    pairs = []
    for p in sorted(policies, key=lambda x: x.code):
        query = p.category + " " + p.requirement
        weights = index.get_scores(tokens(query))
        semantic = vectors @ encoder.encode(
            p.category if p.category != "Other" else p.requirement
        )
        choices = []
        relevant_terms = {
            t
            for t in model.index
            if float(encoder.encode(t) @ encoder.encode(p.category)) > 0.55
        }
        for x, w, cos, terms in zip(rows, weights, semantic, corpus):
            lexical = float(w / (w + 1))
            similarity = max(0.0, min(1.0, float(cos)))
            score = {
                "hybrid": 0.44 * lexical + 0.56 * similarity,
                "semantic": similarity,
                "bm25": lexical,
            }[mode]
            if mode == "hybrid":
                # Discount isolated topical words in otherwise unrelated passages.
                support = len(relevant_terms.intersection(terms))
                if support < 2 and not any(
                    t in terms
                    for t in set(tokens(p.category))
                    & {"termination", "liability", "confidentiality"}
                ):
                    score *= 0.5
            if score >= floor:
                choices.append(Hit(x, p, lexical, similarity, score))
        pairs.extend(sorted(choices, key=lambda h: -h.score)[:3])
    unique = {(x.policy.code, x.clause.id): x for x in pairs}
    return sorted(unique.values(), key=lambda h: -h.score)[:16]
