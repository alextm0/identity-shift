import assert from 'node:assert/strict';
import test from 'node:test';

import {
  checkMediaSizes,
  findClientConstantImports,
  findHexViolations,
  findRawNewDateViolations,
} from '../check-invariants.mjs';

test('findHexViolations flags raw hex color literals', () => {
  const source = [
    'const a = "#ff0000";',
    'const b = <div className="bg-[#123456]" />;',
    'const c = <svg><path fill="#fff" /></svg>;',
    'const d = `border: 1px solid #00ff0080`;',
  ].join('\n');

  const hits = findHexViolations(source, 'src/components/example.tsx');
  assert.deepEqual(
    hits.map((h) => ({ line: h.line, match: h.match })),
    [
      { line: 1, match: '#ff0000' },
      { line: 2, match: '#123456' },
      { line: 3, match: '#fff' },
      { line: 4, match: '#00ff0080' },
    ],
  );
});

test('findHexViolations allows URL fragments, allow comments, non-hex lengths, and comments', () => {
  const source = [
    'const a = <a href="#section">Jump</a>;',
    'const b = <a href="#fade">Fade</a>;',
    'const c = "url(#abc)";',
    'const d = "https://example.com/page#def";',
    'const e = "#ff0000"; // invariant-allow: hex',
    'const f = "#12";',
    '// #ff0000 in line comment',
    '/* #112233 in block comment */',
  ].join('\n');

  const hits = findHexViolations(source, 'src/components/example.tsx');
  assert.deepEqual(hits, []);
});

test('findRawNewDateViolations flags zero-arg new Date()', () => {
  const source = [
    'const d = new Date();',
    'const e = new Date( );',
  ].join('\n');

  const hits = findRawNewDateViolations(source, 'src/use-cases/example.ts');
  assert.deepEqual(
    hits.map((h) => h.line),
    [1, 2],
  );
});

test('findRawNewDateViolations allows new Date(arg), allow comments, comments, and strings', () => {
  const source = [
    'const a = new Date(1700000000000);',
    'const b = new Date("2026-01-01");',
    'const c = new Date(); // invariant-allow: date',
    '// const d = new Date();',
    '/* const e = new Date(); */',
    'const f = "new Date()";',
  ].join('\n');

  const hits = findRawNewDateViolations(source, 'src/use-cases/example.ts');
  assert.deepEqual(hits, []);
});

test('findClientConstantImports flags server component importing ALL_CAPS constant from client module', () => {
  const violations = findClientConstantImports({
    files: {
      'src/components/marks.tsx': [
        '"use client";',
        'export const DAY_MARKS = ["a", "b"] as const;',
        'export function MarksView() { return null; }',
      ].join('\n'),
      'src/app/demo/page.tsx': [
        'import { DAY_MARKS, MarksView } from "@/components/marks";',
        'export default function Page() { return DAY_MARKS.length + String(MarksView); }',
      ].join('\n'),
    },
  });

  assert.deepEqual(violations, [
    {
      file: 'src/app/demo/page.tsx',
      line: 1,
      importedName: 'DAY_MARKS',
      from: 'src/components/marks.tsx',
    },
  ]);
});

test('findClientConstantImports allows functions, components, type imports, and non-client modules', () => {
  const violations = findClientConstantImports({
    files: {
      'src/components/client-widget.tsx': [
        '"use client";',
        'export const MAX_ITEMS = 10;',
        'export const WIDGET_VIEW = () => null;',
        'export function Foo() { return null; }',
      ].join('\n'),
      'src/lib/shared-constants.ts': [
        'export const SHARED_MARKS = [1, 2, 3];',
      ].join('\n'),
      'src/app/demo/page.tsx': [
        'import type { MAX_ITEMS as MaxItemsType } from "@/components/client-widget";',
        'import { Foo, WIDGET_VIEW } from "@/components/client-widget";',
        'import { SHARED_MARKS } from "@/lib/shared-constants";',
        'export default function Page() { return [Foo, WIDGET_VIEW, SHARED_MARKS] as unknown as MaxItemsType; }',
      ].join('\n'),
      'src/app/client-page/page.tsx': [
        '"use client";',
        'import { MAX_ITEMS } from "@/components/client-widget";',
        'export default function Page() { return MAX_ITEMS; }',
      ].join('\n'),
    },
  });

  assert.deepEqual(violations, []);
});

test('checkMediaSizes passes <= 300 KB and fails > 300 KB', () => {
  const passResult = checkMediaSizes({
    files: [
      { path: 'public/icon-192.png', size: 10 * 1024 },
      { path: 'public/exact-limit.png', size: 300 * 1024 },
    ],
  });
  assert.equal(passResult.checkedCount, 2);
  assert.deepEqual(passResult.violations, []);

  const failResult = checkMediaSizes({
    files: [
      { path: 'public/ok.webp', size: 300 * 1024 },
      { path: 'public/too-big.png', size: 300 * 1024 + 1 },
    ],
  });
  assert.equal(failResult.checkedCount, 2);
  assert.deepEqual(failResult.violations, [
    {
      file: 'public/too-big.png',
      size: 300 * 1024 + 1,
      maxBytes: 300 * 1024,
    },
  ]);
});
