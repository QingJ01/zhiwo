import type { AppChatIntent, AppChatPart } from '@zhiwo/app-api';

export type ChatComposeMode = 'auto' | 'ask' | 'source';

export function draftText(parts: AppChatPart[]): string {
  return parts.map((part) => part.text).join('');
}

function joinParts(parts: AppChatPart[]): AppChatPart[] {
  const joined: AppChatPart[] = [];
  for (const part of parts) {
    if (!part.text) continue;
    const previous = joined.at(-1);
    if (previous?.kind === part.kind) previous.text += part.text;
    else joined.push({ ...part });
  }
  return joined;
}

function sliceParts(parts: AppChatPart[], start: number, end: number): AppChatPart[] {
  let offset = 0;
  return parts.flatMap((part) => {
    const index = offset;
    offset += part.text.length;
    if (start >= offset || end <= index) return [];
    return [{ kind: part.kind, text: part.text.slice(Math.max(0, start - index), end - index) }];
  });
}

export function replaceDraft(parts: AppChatPart[], start: number, end: number, insert: AppChatPart): AppChatPart[] {
  return joinParts([...sliceParts(parts, 0, start), insert, ...sliceParts(parts, end, Infinity)]);
}

/** Preserve the provenance of untouched text when the textarea inserts a typed range. */
export function editDraft(parts: AppChatPart[], text: string, cursor: number, kind: 'typed' | 'pasted' = 'typed'): AppChatPart[] {
  const original = draftText(parts);
  if (original === text) return parts;
  let end = 0;
  while (end < Math.min(original.length, text.length - cursor) && original.at(-end - 1) === text.at(-end - 1)) end += 1;
  let start = 0;
  while (start < Math.min(original.length - end, text.length - end) && original[start] === text[start]) start += 1;
  return replaceDraft(parts, start, original.length - end, { kind, text: text.slice(start, text.length - end) });
}

/** Markdown blockquote lines have explicit provenance even when entered by hand. */
export function chatParts(draft: AppChatPart[]): AppChatPart[] {
  const lines = draftText(draft).match(/[^\n]*\n|[^\n]+$/g) ?? [];
  let offset = 0;
  return joinParts(lines.flatMap((line) => {
    const parts = sliceParts(draft, offset, offset + line.length);
    offset += line.length;
    if (!/^[\t ]*>/.test(line)) return parts;
    return parts.map((part) => part.kind === 'typed' ? { ...part, kind: 'quoted' } : part);
  }));
}

export function chatIntent(parts: AppChatPart[], mode: ChatComposeMode, followUp: boolean): AppChatIntent {
  const first = parts.find((part) => part.text.trim());
  if (first?.kind === 'typed' && /^(?:[?？]|\/(?:找|recall|search)(?=\s|$))/i.test(first.text.trimStart())) return 'lookup';
  if (mode !== 'auto') return mode === 'source' ? 'capture' : mode;
  const last = [...parts].reverse().find((part) => part.text.trim());
  if (last?.kind === 'typed' && /[?？吗么呢]$/.test(last.text.trimEnd())) return 'ask';
  if (first?.kind === 'typed' && /^(?:请问|(?:为什么|继续|展开说说|换个说法)(?=\s|[，。？]|$))/.test(first.text.trimStart())
    && (followUp || first.text.trimStart().startsWith('请问'))) return 'ask';
  return 'capture';
}
