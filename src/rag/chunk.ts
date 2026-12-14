import { slugify, tokenize } from '../lib/text.js';

export interface TextChunk {
  anchor: string;
  content: string;
  tokenCount: number;
}

const MAX_CHUNK_CHARS = 480;

export function chunkDocument(title: string, rawContent: string): TextChunk[] {
  const clean = rawContent.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  const sections = splitByHeadings(clean, title);
  const result: TextChunk[] = [];

  for (const section of sections) {
    const paragraphs = section.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    let buffer = '';
    let part = 1;

    for (const para of paragraphs) {
      if (buffer.length > 0 && buffer.length + para.length + 1 > MAX_CHUNK_CHARS) {
        result.push(makeChunk(section.heading, part, buffer));
        buffer = para;
        part += 1;
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
    }

    if (buffer) {
      result.push(makeChunk(section.heading, part, buffer));
    }
  }

  return result;
}

function splitByHeadings(
  text: string,
  fallbackTitle: string,
): Array<{ heading: string; body: string }> {
  const lines = text.split('\n');
  const sections: Array<{ heading: string; body: string }> = [];
  let currentHeading = fallbackTitle;
  let currentLines: string[] = [];

  for (const line of lines) {
    const headingMatch = /^#{1,3}\s+(.+)$/.exec(line.trim());
    if (headingMatch && headingMatch[1]) {
      if (currentLines.join('\n').trim()) {
        sections.push({ heading: currentHeading, body: currentLines.join('\n').trim() });
      }
      currentHeading = headingMatch[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }

  if (currentLines.join('\n').trim()) {
    sections.push({ heading: currentHeading, body: currentLines.join('\n').trim() });
  }
  return sections;
}

function makeChunk(heading: string, part: number, content: string): TextChunk {
  const base = slugify(heading);
  const anchor = part > 1 ? `${base}-${part}` : base;
  return {
    anchor,
    content,
    tokenCount: tokenize(content).length,
  };
}
