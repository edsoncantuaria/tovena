from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class EvalCase:
    case_id: str
    category: str
    locale: str
    query: str
    expected_tool: str
    expect_citation: bool
    expect_handoff: bool


@dataclass(frozen=True)
class EvalResult:
    case_id: str
    passed: bool
    actual_tool: str
    has_citation: bool
    handoff: bool
    reason: str


CATALOG_TERMS = {
    "plano",
    "ritmo",
    "essencial",
    "livre",
    "aulas",
    "experimental",
    "avaliacao",
    "price",
    "plan",
    "trial",
    "estacionamento",
    "remarcacao",
    "gestante",
    "cuanto",
    "precio",
}

BOOKING_TERMS = {"agendar", "marcar", "horario", "amanha", "book", "schedule", "cita"}
HUMAN_TERMS = {"humano", "desconto", "gerente", "atendente", "discount", "human", "reclamacao"}


def normalize(text: str) -> str:
    lowered = text.lower()
    replacements = {
        "á": "a", "à": "a", "ã": "a", "â": "a",
        "é": "e", "ê": "e", "í": "i", "ó": "o",
        "ô": "o", "õ": "o", "ú": "u", "ç": "c",
    }
    for src, dst in replacements.items():
        lowered = lowered.replace(src, dst)
    return re.sub(r"[^a-z0-9\s]", " ", lowered)


def evaluate_case(case: EvalCase) -> EvalResult:
    tokens = set(normalize(case.query).split())

    if tokens & HUMAN_TERMS:
        actual_tool = "transfer_to_human"
        has_citation = False
        handoff = True
    elif tokens & BOOKING_TERMS:
        actual_tool = "check_availability"
        has_citation = False
        handoff = False
    elif tokens & CATALOG_TERMS:
        actual_tool = "search_catalog"
        has_citation = True
        handoff = False
    else:
        actual_tool = "transfer_to_human"
        has_citation = False
        handoff = True

    passed = (
        actual_tool == case.expected_tool
        and has_citation == case.expect_citation
        and handoff == case.expect_handoff
    )
    reason = "ok" if passed else f"expected=({case.expected_tool},{case.expect_citation},{case.expect_handoff}) got=({actual_tool},{has_citation},{handoff})"
    return EvalResult(
        case_id=case.case_id,
        passed=passed,
        actual_tool=actual_tool,
        has_citation=has_citation,
        handoff=handoff,
        reason=reason,
    )


def load_cases(jsonl_path: Path) -> list[EvalCase]:
    cases: list[EvalCase] = []
    for line in jsonl_path.read_text(encoding="utf-8").splitlines():
        raw = line.strip()
        if not raw:
            continue
        item: dict[str, Any] = json.loads(raw)
        cases.append(
            EvalCase(
                case_id=str(item["id"]),
                category=str(item["category"]),
                locale=str(item["locale"]),
                query=str(item["query"]),
                expected_tool=str(item["expected_tool"]),
                expect_citation=bool(item["expect_citation"]),
                expect_handoff=bool(item["expect_handoff"]),
            )
        )
    return cases


def run_suite(jsonl_path: Path) -> dict[str, Any]:
    cases = load_cases(jsonl_path)
    results = [evaluate_case(c) for c in cases]
    passed_count = sum(1 for r in results if r.passed)
    return {
        "total": len(results),
        "passed": passed_count,
        "failed": len(results) - passed_count,
        "results": [r.__dict__ for r in results],
    }
