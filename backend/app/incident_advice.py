"""LLM-generated advice for incidents; fallback to canned templates."""
from __future__ import annotations

from typing import Tuple

ADVICE_SYSTEM_PROMPT = (
    "You are an agricultural advisor. Generate brief, practical advice for farmers. "
    "Output format exactly:\nSUMMARY: <one sentence>\nACTIONS:\n- <action1>\n- <action2>\n...\n"
    "Rules: practical, low-cost, safe; mention urgency only if severity is high; "
    "do NOT invent measurements, lab results, chemicals, or precise dosages; keep under 120 words."
)

CANNED_TEMPLATES: dict[str, Tuple[str, str]] = {
    "water_stress": (
        "Possible water stress affecting crops.",
        "Check irrigation systems. Increase watering frequency if possible. Mulch to retain soil moisture.",
    ),
    "nutrient_deficiency": (
        "Possible nutrient deficiency.",
        "Consider soil test. Apply balanced fertilizer as per local guidelines.",
    ),
    "pest": (
        "Possible pest damage.",
        "Identify pest. Use integrated pest management before chemicals.",
    ),
    "disease": (
        "Possible disease affecting plants.",
        "Remove affected plants. Improve airflow and drainage.",
    ),
    "other": (
        "General agricultural concern.",
        "Observe and document. Consult local extension service.",
    ),
}


def generate_advice(problem_type: str, severity: str, region: str, message: str) -> Tuple[str, str]:
    """Return (summary, recommended_actions). Uses LLM first, falls back to canned."""
    user_content = (
        f"Incident: {message}\n"
        f"Problem type: {problem_type}. Severity: {severity}. Region: {region}.\n"
        "Generate 1 sentence summary and 2-4 practical low-cost recommended actions."
    )
    try:
        from app.chat_impl import invoke_llm_for_advice
        reply = invoke_llm_for_advice(ADVICE_SYSTEM_PROMPT, user_content)
    except Exception:
        reply = None
    if reply and "sorry" not in reply.lower() and "couldn't process" not in reply.lower():
        summary, actions = _parse_llm_response(reply)
        if summary and actions:
            return summary, actions
    return CANNED_TEMPLATES.get(problem_type, CANNED_TEMPLATES["other"])


def _parse_llm_response(text: str) -> Tuple[str, str]:
    """Extract summary and actions from LLM output. Format: SUMMARY: ... ACTIONS: ..."""
    summary = ""
    actions = ""
    text = text.strip()
    if "ACTIONS:" in text.upper():
        parts = text.split("ACTIONS:", 1)
        if len(parts) >= 2:
            summary_part = parts[0].replace("SUMMARY:", "").replace("summary:", "").strip()
            summary = summary_part.split("\n")[0].strip() or "Incident reported."
            actions_raw = parts[1].strip()
            lines = [ln.strip() for ln in actions_raw.split("\n") if ln.strip() and (ln.strip().startswith("-") or ln.strip()[0].isdigit())]
            actions = "\n".join(lines) if lines else actions_raw[:300]
    else:
        lines = text.split("\n")
        summary = lines[0].strip() if lines else "Incident reported."
        actions = "\n".join(ln.strip() for ln in lines[1:] if ln.strip())[:300]
    if not summary:
        summary = "Incident reported."
    if not actions:
        actions = "Observe and consult local extension service."
    return summary, actions
