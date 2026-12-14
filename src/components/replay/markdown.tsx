import type { ReactNode } from 'react';
import styles from './replay.module.css';

// Just enough markdown for the messages agents and clients write: paragraphs, line breaks,
// numbered and bulleted lists, headings, **bold**, *italic* and `code`. Text only ever becomes
// React text nodes; nothing is parsed as HTML.

// Underscores count as emphasis only at word edges, as in GFM, so names such as
// grid_opening_budget or row_primary stay as written.
const INLINE =
  /(\*\*[^*\n]+\*\*|(?<!\w)__[^_\n]+__(?!\w)|`[^`\n]+`|\*[^*\s][^*\n]*\*|(?<!\w)_[^_\s][^_\n]*_(?!\w))/g;

function inline(text: string, key: string): ReactNode[] {
  return text.split(INLINE).map((part, index) => {
    const k = `${key}.${index}`;
    if (/^(\*\*|__).+\1$/.test(part)) return <strong key={k}>{inline(part.slice(2, -2), k)}</strong>;
    if (/^`.+`$/.test(part)) return <code key={k}>{part.slice(1, -1)}</code>;
    if (/^([*_]).+\1$/.test(part)) return <em key={k}>{part.slice(1, -1)}</em>;
    return part;
  });
}

const ORDERED = /^\s*(\d+)[.)]\s+(.*)$/;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'ol'; start: number; items: string[] }
  | { kind: 'ul'; items: string[] }
  | { kind: 'h'; text: string };

function blocks(text: string): Block[] {
  const out: Block[] = [];
  const last = () => out[out.length - 1];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const ordered = ORDERED.exec(line);
    const bullet = BULLET.exec(line);
    const heading = HEADING.exec(line);
    const prev = last();
    if (!line.trim()) {
      out.push({ kind: 'p', lines: [] });
    } else if (heading) {
      out.push({ kind: 'h', text: heading[1] });
    } else if (ordered) {
      if (prev?.kind === 'ol') prev.items.push(ordered[2]);
      else out.push({ kind: 'ol', start: Number(ordered[1]), items: [ordered[2]] });
    } else if (bullet) {
      if (prev?.kind === 'ul') prev.items.push(bullet[1]);
      else out.push({ kind: 'ul', items: [bullet[1]] });
    } else if ((prev?.kind === 'ol' || prev?.kind === 'ul') && /^\s{2,}\S/.test(line)) {
      // An indented line continues the list item above it.
      prev.items[prev.items.length - 1] += `\n${line.trim()}`;
    } else if (prev?.kind === 'p') {
      prev.lines.push(line);
    } else {
      out.push({ kind: 'p', lines: [line] });
    }
  }
  return out.filter((b) => b.kind !== 'p' || b.lines.length > 0);
}

function withBreaks(text: string, key: string): ReactNode[] {
  return text.split('\n').flatMap((line, index) => [
    ...(index > 0 ? [<br key={`${key}.br${index}`} />] : []),
    ...inline(line, `${key}.${index}`),
  ]);
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className={styles.markdown}>
      {blocks(text).map((block, index) => {
        const key = String(index);
        switch (block.kind) {
          case 'h':
            return <p key={key}>{<strong>{inline(block.text, key)}</strong>}</p>;
          case 'ol':
            return (
              <ol key={key} start={block.start}>
                {block.items.map((item, i) => (
                  <li key={i}>{withBreaks(item, `${key}.${i}`)}</li>
                ))}
              </ol>
            );
          case 'ul':
            return (
              <ul key={key}>
                {block.items.map((item, i) => (
                  <li key={i}>{withBreaks(item, `${key}.${i}`)}</li>
                ))}
              </ul>
            );
          default:
            return <p key={key}>{withBreaks(block.lines.join('\n'), key)}</p>;
        }
      })}
    </div>
  );
}
