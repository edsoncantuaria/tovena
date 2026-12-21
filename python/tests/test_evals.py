from pathlib import Path

from tovena_evals.ingest import chunk_markdown
from tovena_evals.runner import load_cases, run_suite


def test_golden_eval_suite_has_at_least_20_cases_and_all_pass() -> None:
    golden = Path(__file__).resolve().parents[2] / "evals" / "cases" / "golden.jsonl"
    cases = load_cases(golden)
    assert len(cases) >= 20
    report = run_suite(golden)
    assert report["failed"] == 0, f"Failed cases: {[r for r in report['results'] if not r['passed']]}"


def test_markdown_chunker_preserves_heading_anchors() -> None:
    md = "# Planos\nPlano Ritmo R$ 420.\n\n# Políticas\nRemarcação com 4h."
    chunks = chunk_markdown("Catálogo", md)
    assert len(chunks) == 2
    assert chunks[0].anchor == "planos"
    assert chunks[1].anchor == "pol-ticas" or "ticas" in chunks[1].anchor
