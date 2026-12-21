"""Markdown regression table: per-version metrics, per-case pass/fail, regressions marked."""

from backend.app.contract import EvalRunSummary


def render_markdown(summaries: list[EvalRunSummary]) -> str:
    lines = ["# Agent eval: prompt version comparison", ""]
    lines += ["| Version | Model | Accuracy | Grounding | Avg latency | p95 latency | Cost |"]
    lines += ["|---|---|---|---|---|---|---|"]
    for s in summaries:
        lines.append(
            f"| {s.prompt_version} | {s.model} | {s.passed}/{s.total} ({s.accuracy:.0%}) | "
            f"{s.grounding_rate:.0%} | {s.avg_latency_ms / 1000:.1f}s | "
            f"{s.p95_latency_ms / 1000:.1f}s | ${s.cost_usd:.2f} |"
        )
    if len(summaries) < 2:
        return "\n".join(lines) + "\n"

    base, new = summaries[0], summaries[-1]
    base_by_id = {c.case_id: c for c in base.cases}
    lines += ["", f"## Per case ({base.prompt_version} -> {new.prompt_version})", ""]
    lines += [
        f"| Case | Category | {base.prompt_version} | {new.prompt_version} | Codes | Change |"
    ]
    lines += ["|---|---|---|---|---|---|"]
    regressions = fixes = 0
    for c in new.cases:
        old = base_by_id.get(c.case_id)
        old_mark = "-" if old is None else ("pass" if old.passed else "FAIL")
        change = ""
        if old is not None and old.passed and not c.passed:
            change, regressions = "REGRESSION", regressions + 1
        elif old is not None and not old.passed and c.passed:
            change, fixes = "fixed", fixes + 1
        lines.append(
            f"| {c.case_id} | {c.category} | {old_mark} | {'pass' if c.passed else 'FAIL'} | "
            f"{', '.join(c.violation_codes) or '-'} | {change} |"
        )
    lines += ["", f"**{fixes} fixed, {regressions} regressed.**"]
    return "\n".join(lines) + "\n"
