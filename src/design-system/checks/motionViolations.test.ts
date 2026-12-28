import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { motionViolations, CIRCLE_KEYFRAMES, GLINT_KEYFRAMES } from './motionViolations';

const allowed = fc.constantFrom('transform', 'opacity');
const disallowed = fc.constantFrom(
  'width',
  'height',
  'left',
  'top',
  'margin-top',
  'background-color',
  'color',
  'filter',
  'box-shadow',
  'stroke-dashoffset',
  'border-radius',
  'clip-path',
);
const plainName = fc
  .stringMatching(/^[a-z][a-z0-9-]{0,12}$/)
  .filter((n) => !CIRCLE_KEYFRAMES.includes(n) && n !== GLINT_KEYFRAMES);
const circleName = fc.constantFrom(...CIRCLE_KEYFRAMES);

/** Builds a @keyframes block that animates each property in a from step and a to step. */
function build(name: string, props: string[]): string {
  const step = (label: string) =>
    `${label} { ${props.map((p) => `${p}: 0;`).join(' ')} }`;
  return `@keyframes ${name} { ${step('from')} ${step('to')} }`;
}

describe('motionViolations', () => {
  it('Feature: design-system, Property 4: flags exactly the disallowed properties, allows clip-path only in circle keyframes', () => {
    // **Validates: Requirements 8.1, 8.7**
    fc.assert(
      fc.property(
        fc.oneof(plainName, circleName),
        fc.uniqueArray(fc.oneof(allowed, disallowed), { maxLength: 8 }),
        (name, props) => {
          const found = motionViolations(build(name, props));
          const expected = props.filter(
            (p) =>
              p !== 'transform' &&
              p !== 'opacity' &&
              !(p === 'clip-path' && CIRCLE_KEYFRAMES.includes(name)),
          );
          expect(found.map((v) => v.property).sort()).toEqual([...expected].sort());
          expect(found.every((v) => v.keyframes === name)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Feature: design-system, Property 4: reports nothing when every property is allowed', () => {
    // **Validates: Requirements 8.1, 8.7**
    fc.assert(
      fc.property(
        plainName,
        fc.uniqueArray(allowed, { minLength: 1, maxLength: 2 }),
        (name, props) => {
          expect(motionViolations(build(name, props))).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('allows stroke-dashoffset only in badge-glint (owner exception)', () => {
    expect(motionViolations(build(GLINT_KEYFRAMES, ['stroke-dashoffset']))).toEqual([]);
    expect(motionViolations(build(GLINT_KEYFRAMES, ['width']))).toEqual([
      { keyframes: GLINT_KEYFRAMES, property: 'width' },
    ]);
  });

  it('flags clip-path in a keyframe that is not a circle', () => {
    expect(motionViolations(build('fade', ['clip-path']))).toEqual([
      { keyframes: 'fade', property: 'clip-path' },
    ]);
  });
});
