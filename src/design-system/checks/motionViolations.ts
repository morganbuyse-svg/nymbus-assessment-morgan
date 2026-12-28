export interface MotionViolation {
  keyframes: string;
  property: string;
}

/** The keyframes that open and close a screen as a circle. Only these may animate clip-path. */
export const CIRCLE_KEYFRAMES: readonly string[] = ['circle-reveal', 'finish-open', 'finish-close'];

/**
 * Named exception, by owner decision: `badge-glint` animates stroke-dashoffset, because the owner
 * wants to "keep the glint as designed". Only that property in that keyframes block is allowed.
 */
export const GLINT_KEYFRAMES = 'badge-glint';
export const GLINT_PROPERTY = 'stroke-dashoffset';
const ALLOWED_PROPERTIES = new Set(['transform', 'opacity']);

/**
 * Reads every @keyframes block in the CSS text and lists each animated property
 * other than transform and opacity. clip-path is allowed only in CIRCLE_KEYFRAMES.
 * `animation-timing-function` inside a step is an easing hint, not an animated property, so it is skipped.
 */
export function motionViolations(css: string): MotionViolation[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const violations: MotionViolation[] = [];
  const header = /@(?:-\w+-)?keyframes\s+([^\s{]+)\s*\{/g;
  let match: RegExpExecArray | null;

  while ((match = header.exec(text)) !== null) {
    const name = match[1].replace(/^["']|["']$/g, '');
    const start = header.lastIndex;
    let depth = 1;
    let i = start;
    while (i < text.length && depth > 0) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') depth--;
      i++;
    }
    const body = text.slice(start, depth === 0 ? i - 1 : i);
    header.lastIndex = i;

    const seen = new Set<string>();
    // Each step looks like `from { ... }` or `40%, 60% { ... }`.
    const step = /[^{}]*\{([^{}]*)\}/g;
    let stepMatch: RegExpExecArray | null;
    while ((stepMatch = step.exec(body)) !== null) {
      for (const declaration of stepMatch[1].split(';')) {
        const colon = declaration.indexOf(':');
        if (colon === -1) continue;
        const property = declaration.slice(0, colon).trim().toLowerCase();
        if (property === '' || property === 'animation-timing-function') continue;
        if (ALLOWED_PROPERTIES.has(property)) continue;
        if (property === 'clip-path' && CIRCLE_KEYFRAMES.includes(name)) continue;
        if (property === GLINT_PROPERTY && name === GLINT_KEYFRAMES) continue;
        if (seen.has(property)) continue;
        seen.add(property);
        violations.push({ keyframes: name, property });
      }
    }
  }

  return violations;
}
