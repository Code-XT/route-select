export type BbNode =
  | { type: 'text'; text: string }
  | { type: 'b' | 'i' | 'u' | 's' | 'spoiler' | 'quote'; children: BbNode[] }
  | { type: 'url'; href: string; children: BbNode[] }
  | { type: 'code'; text: string }
  | { type: 'br' }
  | { type: 'idlink'; id: string };

const FORMAT_TAGS = new Set(['b', 'i', 'u', 's', 'spoiler', 'quote']);
const LITERAL_TAGS = new Set(['raw', 'code']);

interface ParsedTag {
  kind: 'open' | 'close';
  name: string;
  attr?: string;
  raw: string;
}

function readTag(src: string, pos: number): ParsedTag | null {
  if (src[pos] !== '[') return null;
  const end = src.indexOf(']', pos + 1);
  if (end === -1) return null;
  const inner = src.slice(pos + 1, end);
  // Tags are short and contain no whitespace.
  if (!inner || inner.length > 200 || /\s/.test(inner)) return null;
  const raw = src.slice(pos, end + 1);
  if (inner.startsWith('/')) {
    const name = inner.slice(1).toLowerCase();
    if (!/^[a-z]+$/.test(name)) return null;
    return { kind: 'close', name, raw };
  }
  const eq = inner.indexOf('=');
  const namePart = eq === -1 ? inner : inner.slice(0, eq);
  const name = namePart.toLowerCase();
  if (!/^[a-z]+$/.test(name)) return null;
  if (!FORMAT_TAGS.has(name) && !LITERAL_TAGS.has(name) && name !== 'url') return null;
  const attr = eq === -1 ? undefined : inner.slice(eq + 1);
  return { kind: 'open', name, attr, raw };
}

function pushText(out: BbNode[], text: string): void {
  if (!text) return;
  const last = out[out.length - 1];
  if (last && last.type === 'text') {
    last.text += text;
  } else {
    out.push({ type: 'text', text });
  }
}

const BARE_LINK_RE =
  /(https?:\/\/[^\s\[\]<>]+)|((?<![A-Za-z0-9_])[vrcspgiu]\d+(?:\.\d+)?(?![A-Za-z0-9_]))/g;

function parseInlineText(out: BbNode[], text: string): void {
  const parts = text.split('\n');
  parts.forEach((part, idx) => {
    if (idx > 0) out.push({ type: 'br' });
    if (!part) return;
    let lastIndex = 0;
    BARE_LINK_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = BARE_LINK_RE.exec(part)) !== null) {
      if (m.index > lastIndex) pushText(out, part.slice(lastIndex, m.index));
      if (m[1]) {
        let href = m[1];
        // Trim trailing sentence punctuation that is rarely part of a URL.
        const trail = /[.,;:!?]+$/.exec(href);
        if (trail) href = href.slice(0, -trail[0].length);
        out.push({ type: 'url', href, children: [{ type: 'text', text: href }] });
        const consumed = href.length;
        lastIndex = m.index + consumed;
      } else if (m[2]) {
        out.push({ type: 'idlink', id: m[2] });
        lastIndex = m.index + m[2].length;
      }
    }
    if (lastIndex < part.length) pushText(out, part.slice(lastIndex));
  });
}

class Parser {
  private src: string;
  private pos = 0;

  constructor(src: string) {
    this.src = src;
  }

  parseNodes(stopTag: string | null): { nodes: BbNode[]; closed: boolean } {
    const out: BbNode[] = [];
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos];
      if (ch === '[') {
        const tag = readTag(this.src, this.pos);
        if (tag) {
          if (tag.kind === 'close') {
            if (stopTag && tag.name === stopTag) {
              this.pos += tag.raw.length;
              return { nodes: out, closed: true };
            }
            // stray closing tag: literal
            pushText(out, tag.raw);
            this.pos += tag.raw.length;
            continue;
          }

          // Opening tag.
          if (LITERAL_TAGS.has(tag.name)) {
            const close = `[/${tag.name}]`;
            const lowerSrc = this.src.toLowerCase();
            const endIdx = lowerSrc.indexOf(close, this.pos + tag.raw.length);
            if (endIdx === -1) {
              pushText(out, tag.raw);
              this.pos += tag.raw.length;
              continue;
            }
            const content = this.src.slice(this.pos + tag.raw.length, endIdx);
            this.pos = endIdx + close.length;
            if (tag.name === 'raw') {
              pushText(out, content);
            } else {
              out.push({ type: 'code', text: content });
            }
            continue;
          }

          if (tag.name === 'url') {
            const saved = this.pos;
            this.pos += tag.raw.length;
            const inner = this.parseNodes('url');
            if (!inner.closed) {
              // Unclosed url: emit the literal opening tag and continue after it.
              this.pos = saved + tag.raw.length;
              pushText(out, tag.raw);
              continue;
            }
            out.push({ type: 'url', href: tag.attr ?? '', children: mergeText(inner.nodes) });
            continue;
          }

          // Formatting tags.
          const saved = this.pos;
          this.pos += tag.raw.length;
          const inner = this.parseNodes(tag.name);
          if (!inner.closed) {
            this.pos = saved + tag.raw.length;
            pushText(out, tag.raw);
            continue;
          }
          out.push({
            type: tag.name as 'b' | 'i' | 'u' | 's' | 'spoiler' | 'quote',
            children: mergeText(inner.nodes),
          });
          continue;
        }
      }

      // Plain text up to the next tag-ish bracket.
      let next = this.pos + 1;
      while (next < this.src.length && this.src[next] !== '[') next += 1;
      if (ch === '[') {
        // '[' that isn't a recognized tag: consume just it and continue.
        parseInlineText(out, '[');
        this.pos += 1;
        continue;
      }
      const text = this.src.slice(this.pos, next);
      parseInlineText(out, text);
      this.pos = next;
    }
    return { nodes: out, closed: false };
  }
}

function mergeText(nodes: BbNode[]): BbNode[] {
  const out: BbNode[] = [];
  for (const n of nodes) {
    if (n.type === 'text') {
      if (!n.text) continue;
      pushText(out, n.text);
    } else {
      out.push(n);
    }
  }
  return out;
}

export function parseBBCode(src: string): BbNode[] {
  if (!src) return [];
  const parser = new Parser(src);
  return mergeText(parser.parseNodes(null).nodes);
}
