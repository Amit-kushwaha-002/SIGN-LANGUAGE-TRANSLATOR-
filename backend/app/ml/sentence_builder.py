"""Deterministic sentence formation from recognized ISL sign sequences.

Preserves the original recognized sign token sequence separately from the
readable constructed output and does not claim complete ISL-to-English
grammatical translation.
"""

from __future__ import annotations

from app.core.config import get_settings


def format_tokens_to_text(tokens: list[str]) -> str:
    """Join confirmed sign tokens deterministically.

    Single-letter fingerspelling tokens consecutive to one another are joined
    into words unless separated by an explicit space token (' ').
    """
    if not tokens:
        return ""

    parts: list[str] = []
    letter_buf: list[str] = []

    def _flush_letters() -> None:
        if letter_buf:
            parts.append("".join(letter_buf))
            letter_buf.clear()

    for raw in tokens:
        tok = raw.strip()
        if raw == " " or tok == "<SPACE>":
            _flush_letters()
            continue
        if not tok:
            continue
        if tok in {".", ",", "?", "!"}:
            _flush_letters()
            if parts:
                parts[-1] = parts[-1] + tok
            continue
        if len(tok) == 1 and tok.isalnum():
            letter_buf.append(tok)
        else:
            _flush_letters()
            parts.append(tok)

    _flush_letters()
    return " ".join(parts)


def apply_sentence_action(
    tokens: list[str],
    action: str,
    value: str = "",
    punctuation: str = ".",
) -> dict:
    """Apply deterministic sentence editing action and return sequence + text."""
    seq = list(tokens)

    if action == "append" and value.strip():
        seq.append(value.strip())
    elif action == "space":
        if seq and seq[-1] != " ":
            seq.append(" ")
    elif action == "delete_last":
        while seq and seq[-1] == " ":
            seq.pop()
        if seq:
            seq.pop()
    elif action == "clear":
        seq.clear()
    elif action == "punctuate":
        cleaned = punctuation.strip()
        if cleaned in {".", ",", "?", "!"} and seq:
            seq.append(cleaned)

    settings = get_settings()
    note = (
        "Deterministic token assembly (raw sign sequence preserved)."
        if not settings.enable_grammar_assist
        else "Deterministic assembly active; optional grammar assist configured."
    )

    return {
        "raw_sequence": seq,
        "constructed_text": format_tokens_to_text(seq),
        "grammar_note": note,
    }
