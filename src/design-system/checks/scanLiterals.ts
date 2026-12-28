/**
 * scanLiterals: finds color and shadow literals in source text.
 *
 * Reports hex, rgb(), rgba(), hsl() and hsla() colors, and box-shadow and
 * drop-shadow literals. Reads declaration values (CSS) and values in script or
 * markup files (including SVG color attributes). Never reads selectors, so an
 * id such as `#face` is not a color. Skips comments, `var(--…)` references, and
 * color inside a mask declaration (the named exception, requirement 1.8).
 *
 * A shadow literal is reported once as a "shadow" hit. The colors written inside
 * it are not reported again.
 */
export interface LiteralHit {
  file: string; // as given by the caller
  line: number; // 1-based
  kind: "color" | "shadow";
  text: string; // the literal as written
}

const CSS_FILE = /\.(css|scss|pcss|postcss)$/i;
const MARKUP_FILE = /\.html?$/i;

const blank = (s: string) => s.replace(/[^\n]/g, " ");

/** Replace every match of `re` with spaces of the same length, keeping newlines. */
function blankMatches(text: string, re: RegExp): string {
  return text.replace(re, (m) => blank(m));
}

/** Blank out comments but keep every offset and newline where it was. */
function stripComments(text: string, mode: "css" | "script" | "markup"): string {
  let out = blankMatches(text, /\/\*[\s\S]*?\*\//g);
  if (mode === "markup") out = blankMatches(out, /<!--[\s\S]*?-->/g);
  if (mode !== "css") {
    // Line comments: not after a colon or a quote or word (so "http://" survives).
    out = out.replace(/(^|[^:"'`\w/\\])(\/\/[^\n]*)/gm, (_m, pre: string, c: string) => pre + blank(c));
  }
  return out;
}

/** Index of the `)` that closes the `(` at `open`, or text.length if unbalanced. */
function closeParen(text: string, open: number): number {
  let depth = 0;
  let quote = "";
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  return text.length - 1;
}

const VAR_REF = /var\(\s*--[\w-]+/gi;
const KEYWORDS = /!\s*important|\b(none|inherit|initial|unset|revert|revert-layer)\b/gi;

/** True when a shadow value holds more than var() references and keywords. */
function isShadowLiteral(value: string): boolean {
  let v = blankMatches(value, VAR_REF);
  v = v.replace(KEYWORDS, " ").replace(/[\s,()]/g, "");
  return v.length > 0;
}

interface Region {
  start: number;
  end: number;
  text: string;
  kind: "color" | "shadow";
}

/**
 * Scan a value (or a whole file in script mode). `text` keeps its original
 * offsets. Returns hits as offsets into `text`.
 */
function scanValue(text: string): Region[] {
  const hits: Region[] = [];
  let work = text;

  // drop-shadow(...) calls
  const drop = /drop-shadow\(/gi;
  let m: RegExpExecArray | null;
  while ((m = drop.exec(work))) {
    const open = m.index + m[0].length - 1;
    const close = closeParen(work, open);
    const inner = work.slice(open + 1, close);
    if (isShadowLiteral(inner)) {
      hits.push({ start: m.index, end: close + 1, text: work.slice(m.index, close + 1), kind: "shadow" });
    }
    work = work.slice(0, m.index) + blank(work.slice(m.index, close + 1)) + work.slice(close + 1);
  }

  // var(--name references are not literals. Any fallback after the comma still is scanned.
  work = blankMatches(work, VAR_REF);
  // url(#fragment) is an id reference, not a color.
  work = blankMatches(work, /url\(\s*(["']?)#[^)"']*\1\s*\)/gi);

  // color functions
  const fn = /(?<![\w-])(?:rgba?|hsla?)\(/gi;
  while ((m = fn.exec(work))) {
    const open = m.index + m[0].length - 1;
    const close = closeParen(work, open);
    hits.push({ start: m.index, end: close + 1, text: work.slice(m.index, close + 1), kind: "color" });
    work = work.slice(0, m.index) + blank(work.slice(m.index, close + 1)) + work.slice(close + 1);
    fn.lastIndex = close + 1;
  }

  // hex colors
  const hex = /(?<![\w&#-])#([0-9a-f]{3,8})(?![\w-])/gi;
  while ((m = hex.exec(work))) {
    if ([3, 4, 6, 8].includes(m[1].length)) {
      hits.push({ start: m.index, end: m.index + m[0].length, text: m[0], kind: "color" });
    }
  }
  return hits;
}

const MASK_PROP = /^(?:-webkit-)?mask(?:-image)?$/i;

/** CSS: walk declarations, skipping selectors and at-rule preludes. */
function scanCss(text: string): Region[] {
  const hits: Region[] = [];
  let start = 0;
  let quote = "";
  let paren = 0;

  const declaration = (from: number, to: number) => {
    const seg = text.slice(from, to);
    if (/^\s*@/.test(seg)) return;
    const colon = seg.indexOf(":");
    if (colon < 0) return;
    const prop = seg.slice(0, colon).trim();
    if (!/^[-\w]+$/.test(prop)) return;
    if (MASK_PROP.test(prop)) return;
    const valueStart = from + colon + 1;
    let value = text.slice(valueStart, to);

    if (/^box-shadow$/i.test(prop)) {
      if (isShadowLiteral(value)) {
        const lead = value.length - value.trimStart().length;
        const shown = value.trim();
        hits.push({ start: valueStart + lead, end: valueStart + lead + shown.length, text: shown, kind: "shadow" });
      }
      return;
    }
    for (const h of scanValue(value)) {
      hits.push({ ...h, start: h.start + valueStart, end: h.end + valueStart });
    }
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") paren++;
    else if (c === ")") paren = Math.max(0, paren - 1);
    else if (paren === 0) {
      if (c === "{") start = i + 1; // selector or at-rule prelude: skipped
      else if (c === ";" || c === "}") {
        declaration(start, i);
        start = i + 1;
      }
    }
  }
  declaration(start, text.length);
  return hits;
}

/** Script and markup (TSX, TS, JS, HTML): scan strings and attributes. */
function scanScript(text: string): Region[] {
  let work = text;
  const hits: Region[] = [];

  // Mask declarations in CSS text, and in style objects (maskImage, WebkitMaskImage).
  work = blankMatches(work, /(?:-webkit-)?mask(?:-image)?\s*:\s*(?:"[^"]*"|'[^']*'|`[^`]*`|[^;"'`}]*)/gi);
  work = blankMatches(work, /\b(?:Webkit|webkit)?[mM]ask(?:Image)?\s*:\s*(?:"[^"]*"|'[^']*'|`[^`]*`)/g);

  // box-shadow in CSS text or boxShadow in a style object.
  const box = /\b(?:box-shadow|boxShadow|WebkitBoxShadow)["']?\s*[:=]\s*(?:\{\s*)?(["'`]?)([^"'`;}\n]*)\1/g;
  let m: RegExpExecArray | null;
  while ((m = box.exec(work))) {
    const value = m[2];
    const valueStart = m.index + m[0].length - m[1].length - value.length - m[1].length;
    if (isShadowLiteral(value)) {
      const lead = value.length - value.trimStart().length;
      const shown = value.trim();
      hits.push({ start: valueStart + lead, end: valueStart + lead + shown.length, text: shown, kind: "shadow" });
    }
    work = work.slice(0, m.index) + blank(m[0]) + work.slice(m.index + m[0].length);
  }

  // Attributes and calls that hold ids, not colors.
  work = blankMatches(
    work,
    /\b(?:xlink:?[hH]ref|href|id|htmlFor|to|clipPath|aria-[\w-]+)\s*=\s*\{?\s*(["'`])#[^"'`]*\1/g,
  );
  work = blankMatches(work, /\b(?:querySelector(?:All)?|getElementById|closest|matches)\(\s*(["'`])[^"'`]*\1/g);

  return [...hits, ...scanValue(work)];
}

export function scanLiterals(file: string, text: string): LiteralHit[] {
  const mode = CSS_FILE.test(file) ? "css" : MARKUP_FILE.test(file) ? "markup" : "script";
  const clean = stripComments(text, mode);
  const regions = mode === "css" ? scanCss(clean) : scanScript(clean);

  // Line of an offset, from a table of line starts.
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") lineStarts.push(i + 1);
  const lineOf = (offset: number) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };

  return regions
    .sort((a, b) => a.start - b.start)
    .map((r) => ({ file, line: lineOf(r.start), kind: r.kind, text: r.text }));
}
