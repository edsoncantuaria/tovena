from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Chunk:
    anchor: str
    content: str


def chunk_markdown(title: str, markdown: str, max_chars: int = 480) -> list[Chunk]:
    clean = markdown.replace("\r\n", "\n").strip()
    if not clean:
        return []
    heading = title
    buffer: list[str] = []
    sections: list[tuple[str, str]] = []

    for line in clean.splitlines():
        match = re.match(r"^#{1,3}\s+(.+)$", line.strip())
        if match:
            if buffer:
                sections.append((heading, "\n".join(buffer).strip()))
            heading = match.group(1).strip()
            buffer = []
        else:
            buffer.append(line)

    if buffer:
        sections.append((heading, "\n".join(buffer).strip()))

    chunks: list[Chunk] = []
    for sec_heading, body in sections:
        slug = re.sub(r"[^a-z0-9]+", "-", sec_heading.lower()).strip("-") or "section"
        part = 1
        acc = ""
        for para in [p.strip() for p in re.split(r"\n{2,}", body) if p.strip()]:
            if acc and len(acc) + len(para) + 2 > max_chars:
                anchor = f"{slug}-{part}" if part > 1 else slug
                chunks.append(Chunk(anchor=anchor, content=acc))
                acc = para
                part += 1
            else:
                acc = f"{acc}\n\n{para}" if acc else para
        if acc:
            anchor = f"{slug}-{part}" if part > 1 else slug
            chunks.append(Chunk(anchor=anchor, content=acc))
    return chunks
