import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();

export const MAX_IMAGE_BYTES = 300 * 1024;
export const MAX_LEGACY_PR_IMAGES = 118;

const HEX_EXCLUDE_FILES = new Set([
  'src/app/layout.tsx',
  'src/app/manifest.ts',
  'src/app/globals.css',
]);

const HEX_ALLOWLIST = new Map([
  [
    'src/app/global-error.tsx',
    {
      maxCount: 12,
      reason: 'replaces root layout so it must inline its own light/dark CSS fallback variables',
    },
  ],
]);

const DATE_ALLOWLIST = new Map([
  [
    'src/use-cases/sprint-summary.ts',
    {
      maxCount: 1,
      reason: 'default value for caller-supplied now parameter',
    },
  ],
  [
    'src/app/dashboard/sprint/page.tsx',
    {
      maxCount: 1,
      reason: 'fallback createdAt timestamp when migrating legacy goals without one',
    },
  ],
]);

const HEX_RE = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-fA-F])/g;
const RAW_NEW_DATE_RE = /\bnew\s+Date\s*\(\s*\)/g;
const ALL_CAPS_RE = /^[A-Z][A-Z0-9_]+$/;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.(?:ts|tsx)$/;
const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp)$/i;
const OPENGRAPH_RE = /^opengraph-image\./i;

function toPosix(filePath) {
  return filePath.replace(/\\/g, '/');
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Scan source text into string literal spans and a comment/string-masked code view
 * while preserving exact line numbers and character offsets.
 */
function scanSource(source) {
  const stringSpans = [];
  const codeChars = new Array(source.length);
  let i = 0;
  let line = 1;
  const templateStack = [];

  const blank = (idx, ch) => {
    codeChars[idx] = ch === '\n' || ch === '\r' ? ch : ' ';
  };

  // Mask string/template interiors with a non-whitespace char so calls like
  // new Date("2026-01-01") or new Date("") are never misread as zero-arg new Date().
  const maskStr = (idx, ch) => {
    codeChars[idx] = ch === '\n' || ch === '\r' ? ch : 'x';
  };

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    // Resume template literal text after closing `}` of `${...}`
    if (templateStack.length > 0 && templateStack[templateStack.length - 1] === 0 && ch === '}') {
      templateStack.pop();
      codeChars[i] = '}';
      i++;
      const start = i;
      const startLine = line;
      while (i < source.length) {
        const tc = source[i];
        if (tc === '\\' && i + 1 < source.length) {
          maskStr(i, tc);
          maskStr(i + 1, source[i + 1]);
          if (source[i + 1] === '\n') line++;
          i += 2;
          continue;
        }
        if (tc === '$' && source[i + 1] === '{') {
          stringSpans.push({ start, end: i, line: startLine, text: source.slice(start, i), isTemplate: true });
          maskStr(i, tc);
          codeChars[i + 1] = '{';
          templateStack.push(0);
          i += 2;
          break;
        }
        if (tc === '`') {
          stringSpans.push({ start, end: i, line: startLine, text: source.slice(start, i), isTemplate: true });
          codeChars[i] = '`';
          i++;
          break;
        }
        maskStr(i, tc);
        if (tc === '\n') line++;
        i++;
      }
      continue;
    }

    // Track brace depth inside template `${...}` expressions
    if (templateStack.length > 0) {
      if (ch === '{') templateStack[templateStack.length - 1]++;
      else if (ch === '}') templateStack[templateStack.length - 1]--;
    }

    // Single-line comment
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') {
        blank(i, source[i]);
        i++;
      }
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      blank(i, ch);
      blank(i + 1, next);
      i += 2;
      while (i < source.length) {
        const bc = source[i];
        blank(i, bc);
        if (bc === '\n') line++;
        if (bc === '*' && source[i + 1] === '/') {
          blank(i + 1, '/');
          i += 2;
          break;
        }
        i++;
      }
      continue;
    }

    // Single or double quoted string
    if (ch === '"' || ch === "'") {
      const quote = ch;
      codeChars[i] = ch;
      i++;
      const start = i;
      const startLine = line;
      while (i < source.length) {
        const sc = source[i];
        if (sc === '\\' && i + 1 < source.length) {
          maskStr(i, sc);
          maskStr(i + 1, source[i + 1]);
          if (source[i + 1] === '\n') line++;
          i += 2;
          continue;
        }
        if (sc === quote) {
          stringSpans.push({ start, end: i, line: startLine, text: source.slice(start, i), isTemplate: false });
          codeChars[i] = sc;
          i++;
          break;
        }
        maskStr(i, sc);
        if (sc === '\n') line++;
        i++;
      }
      continue;
    }

    // Template literal
    if (ch === '`') {
      codeChars[i] = ch;
      i++;
      const start = i;
      const startLine = line;
      while (i < source.length) {
        const tc = source[i];
        if (tc === '\\' && i + 1 < source.length) {
          maskStr(i, tc);
          maskStr(i + 1, source[i + 1]);
          if (source[i + 1] === '\n') line++;
          i += 2;
          continue;
        }
        if (tc === '$' && source[i + 1] === '{') {
          stringSpans.push({ start, end: i, line: startLine, text: source.slice(start, i), isTemplate: true });
          maskStr(i, tc);
          codeChars[i + 1] = '{';
          templateStack.push(0);
          i += 2;
          break;
        }
        if (tc === '`') {
          stringSpans.push({ start, end: i, line: startLine, text: source.slice(start, i), isTemplate: true });
          codeChars[i] = '`';
          i++;
          break;
        }
        maskStr(i, tc);
        if (tc === '\n') line++;
        i++;
      }
      continue;
    }

    codeChars[i] = ch;
    if (ch === '\n') line++;
    i++;
  }

  return { stringSpans, codeOnly: codeChars.join('') };
}

function isUrlOrSelectorHex(source, absStart, absEnd, spanText, localIndex) {
  const beforeInSpan = spanText.slice(0, localIndex);
  const afterInSpan = spanText.slice(localIndex + (absEnd - absStart));

  // SVG/CSS url(#id)
  if (/url\(\s*$/i.test(beforeInSpan)) return true;

  // URL fragment inside a path or URL (e.g. "/docs#fade", "https://example.com#abc")
  if (/(?:https?:\/\/|\S+\/|\?[^#]*$)/.test(beforeInSpan)) return true;

  // Standalone fragment identifier in href="#...", xlinkHref="#...", action="#..."
  const beforeQuote = source.slice(Math.max(0, absStart - localIndex - 24), absStart - localIndex);
  if (/(?:href|xlinkHref|action|to)\s*=\s*["']?$/i.test(beforeQuote) && localIndex === 0) {
    return true;
  }

  // CSS ID selector (e.g. `#abc {` or line start `#abc,`)
  const lineStart = beforeInSpan.lastIndexOf('\n') + 1;
  const beforeOnLine = beforeInSpan.slice(lineStart);
  if (/^\s*$/.test(beforeOnLine) && /^\s*[{,.:>~+\[]/.test(afterInSpan)) {
    return true;
  }

  // querySelector / getElementById-style selector argument like querySelector("#abc")
  if (/(?:querySelector|querySelectorAll|closest|matches)\s*\(\s*["'`]?$/.test(beforeQuote) && localIndex === 0) {
    return true;
  }

  return false;
}

/**
 * Find raw hex color literals (#RGB, #RRGGBB, #RRGGBBAA) inside strings,
 * template literals, and JSX attributes.
 */
export function findHexViolations(source, filePath = '<input>') {
  const lines = source.split(/\r?\n/);
  const { stringSpans } = scanSource(source);
  const violations = [];

  for (const span of stringSpans) {
    HEX_RE.lastIndex = 0;
    let match;
    while ((match = HEX_RE.exec(span.text)) !== null) {
      const localIndex = match.index;
      const absStart = span.start + localIndex;
      const absEnd = absStart + match[0].length;

      // Compute exact 1-based line number for matches inside multi-line strings
      const lineOffset = span.text.slice(0, localIndex).split('\n').length - 1;
      const lineNo = span.line + lineOffset;
      const rawLine = lines[lineNo - 1] ?? '';

      if (rawLine.includes('invariant-allow: hex')) continue;
      if (isUrlOrSelectorHex(source, absStart, absEnd, span.text, localIndex)) continue;

      violations.push({
        file: toPosix(filePath),
        line: lineNo,
        match: match[0],
        snippet: rawLine.trim(),
      });
    }
  }

  return violations;
}

/**
 * Find zero-argument `new Date()` calls outside comments and strings.
 */
export function findRawNewDateViolations(source, filePath = '<input>') {
  const lines = source.split(/\r?\n/);
  const { codeOnly } = scanSource(source);
  const codeLines = codeOnly.split(/\r?\n/);
  const violations = [];

  for (let i = 0; i < codeLines.length; i++) {
    const rawLine = lines[i] ?? '';
    if (rawLine.includes('invariant-allow: date')) continue;

    RAW_NEW_DATE_RE.lastIndex = 0;
    let match;
    while ((match = RAW_NEW_DATE_RE.exec(codeLines[i])) !== null) {
      violations.push({
        file: toPosix(filePath),
        line: i + 1,
        snippet: rawLine.trim(),
      });
    }
  }

  return violations;
}

function isClientModule(source) {
  const stripped = source
    .replace(/^\uFEFF/, '')
    .replace(/^(?:\s|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)*/, '');
  return /^(['"])use client\1(?:\s*;)?/.test(stripped);
}

function findAssignmentRhs(source, startIndex) {
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let depthAngle = 0;

  for (let i = startIndex; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    const prev = source[i - 1];

    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);
    else if (ch === '<' && prev !== '=') depthAngle++;
    else if (ch === '>' && prev !== '=') depthAngle = Math.max(0, depthAngle - 1);
    else if (
      ch === '=' &&
      next !== '>' &&
      next !== '=' &&
      prev !== '=' &&
      prev !== '!' &&
      prev !== '<' &&
      prev !== '>' &&
      depthParen === 0 &&
      depthBracket === 0 &&
      depthBrace === 0 &&
      depthAngle === 0
    ) {
      return source.slice(i + 1, i + 120).trimStart();
    } else if (ch === ';' && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      return null;
    }
  }

  return null;
}

function isFunctionLikeInitializer(rhs) {
  if (!rhs) return false;
  if (/^(?:async\s+)?function\b/.test(rhs)) return true;
  if (/^(?:async\s+)?(?:<[^>]*>\s*)?\([^)]*\)\s*(?::[^=>]+)?=>/.test(rhs)) return true;
  if (/^(?:async\s+)?[A-Za-z_$][A-Za-z0-9_$]*\s*=>/.test(rhs)) return true;
  if (/^(?:React\.)?(?:memo|forwardRef)\s*(?:<[^>]*>)?\s*\(/.test(rhs)) return true;
  if (/^dynamic\s*(?:<[^>]*>)?\s*\(/.test(rhs)) return true;
  return false;
}

function findExportedNonFunctionConstants(source) {
  const { codeOnly } = scanSource(source);
  const constants = new Set();

  // export const/let/var NAME ... = <rhs>
  const declRe = /\bexport\s+(?:const|let|var)\s+([A-Z][A-Z0-9_]+)\b/g;
  let match;
  while ((match = declRe.exec(codeOnly)) !== null) {
    const name = match[1];
    if (!ALL_CAPS_RE.test(name)) continue;
    const rhs = findAssignmentRhs(source, match.index + match[0].length);
    if (!isFunctionLikeInitializer(rhs)) {
      constants.add(name);
    }
  }

  // export enum NAME
  const enumRe = /\bexport\s+(?:const\s+)?enum\s+([A-Z][A-Z0-9_]+)\b/g;
  while ((match = enumRe.exec(codeOnly)) !== null) {
    if (ALL_CAPS_RE.test(match[1])) {
      constants.add(match[1]);
    }
  }

  return constants;
}

function resolveModulePath(fromFile, specifier, existsFn) {
  let base;
  if (specifier.startsWith('@/')) {
    base = path.posix.join('src', specifier.slice(2));
  } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
    base = path.posix.normalize(path.posix.join(path.posix.dirname(toPosix(fromFile)), specifier));
  } else {
    return null;
  }

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.mts`,
    `${base}.js`,
    `${base}.jsx`,
    path.posix.join(base, 'index.ts'),
    path.posix.join(base, 'index.tsx'),
  ];

  for (const cand of candidates) {
    if (existsFn(cand)) return cand;
  }
  return null;
}

/**
 * Find Server Component page/layout files importing ALL_CAPS non-function
 * constants from "use client" modules.
 *
 * Accepts either `{ rootDir }` (reads from disk) or `{ files }` (virtual map
 * of POSIX relative path -> file contents, for unit testing).
 */
export function findClientConstantImports({ rootDir = ROOT, files } = {}) {
  let entryPaths;
  let existsFn;
  let readFn;

  if (files) {
    const normalized = new Map(Object.entries(files).map(([k, v]) => [toPosix(k), v]));
    entryPaths = [...normalized.keys()].filter(
      (p) => /^src\/app\/(?:.*\/)?(?:page|layout)\.tsx$/.test(p) && !TEST_FILE_RE.test(p),
    );
    existsFn = (p) => normalized.has(toPosix(p));
    readFn = (p) => normalized.get(toPosix(p)) ?? '';
  } else {
    const appDir = path.join(rootDir, 'src', 'app');
    entryPaths = walkFiles(appDir)
      .map((full) => toPosix(path.relative(rootDir, full)))
      .filter((p) => /(?:^|\/)(?:page|layout)\.tsx$/.test(p) && !TEST_FILE_RE.test(p));
    existsFn = (p) => {
      const full = path.join(rootDir, p);
      return fs.existsSync(full) && fs.statSync(full).isFile();
    };
    readFn = (p) => fs.readFileSync(path.join(rootDir, p), 'utf8');
  }

  const violations = [];
  const importRe = /\bimport\s+(?!type\b)(?:[A-Za-z_$][A-Za-z0-9_$]*\s*,\s*)?\{([\s\S]*?)\}\s*from\s*(['"])([^'"]+)\2/g;

  for (const entry of entryPaths) {
    const source = readFn(entry);
    if (isClientModule(source)) continue;

    const { codeOnly } = scanSource(source);
    // Use original source for specifier strings while verifying import is not inside comment/string.
    importRe.lastIndex = 0;
    let match;
    while ((match = importRe.exec(source)) !== null) {
      const keywordStart = match.index;
      // Ensure the `import` keyword is real code (not in a comment or string).
      if (codeOnly.slice(keywordStart, keywordStart + 6) !== 'import') continue;

      const specifiersRaw = match[1];
      const moduleSpecifier = match[3];
      const resolved = resolveModulePath(entry, moduleSpecifier, existsFn);
      if (!resolved) continue;

      const targetSource = readFn(resolved);
      if (!isClientModule(targetSource)) continue;

      const exportedConstants = findExportedNonFunctionConstants(targetSource);
      const lineNo = source.slice(0, keywordStart).split('\n').length;

      for (const rawPart of specifiersRaw.split(',')) {
        const part = rawPart.replace(/\/\/[^\r\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
        if (!part || /^type\s+/.test(part)) continue;

        const importedName = part.split(/\s+as\s+/)[0].trim();
        if (!ALL_CAPS_RE.test(importedName)) continue;

        if (exportedConstants.has(importedName)) {
          violations.push({
            file: entry,
            line: lineNo,
            importedName,
            from: resolved,
          });
        }
      }
    }
  }

  return violations;
}

/**
 * Check image asset sizes under public/ and optional src/app/opengraph-image.*.
 *
 * Accepts either `{ rootDir, maxImageBytes }` or `{ files, maxImageBytes }`
 * where `files` is an array of `{ path, size }` entries.
 */
export function checkMediaSizes({ rootDir = ROOT, maxImageBytes = MAX_IMAGE_BYTES, files } = {}) {
  let entries;

  if (files) {
    entries = files.map((f) => ({ path: toPosix(f.path), size: f.size }));
  } else {
    entries = [];
    const publicDir = path.join(rootDir, 'public');
    for (const full of walkFiles(publicDir)) {
      const rel = toPosix(path.relative(rootDir, full));
      if (IMAGE_EXT_RE.test(rel)) {
        entries.push({ path: rel, size: fs.statSync(full).size });
      }
    }

    const appDir = path.join(rootDir, 'src', 'app');
    if (fs.existsSync(appDir)) {
      for (const entry of fs.readdirSync(appDir, { withFileTypes: true })) {
        if (entry.isFile() && OPENGRAPH_RE.test(entry.name)) {
          const full = path.join(appDir, entry.name);
          entries.push({
            path: toPosix(path.relative(rootDir, full)),
            size: fs.statSync(full).size,
          });
        }
      }
    }
  }

  const violations = entries
    .filter((entry) => entry.size > maxImageBytes)
    .map((entry) => ({
      file: entry.path,
      size: entry.size,
      maxBytes: maxImageBytes,
    }));

  return {
    checkedCount: entries.length,
    violations,
  };
}

/**
 * Count legacy files under .github/pr-images/ against the ratchet ceiling.
 */
export function checkPrImagesCount({ rootDir = ROOT, maxCount = MAX_LEGACY_PR_IMAGES } = {}) {
  const dir = path.join(rootDir, '.github', 'pr-images');
  const count = walkFiles(dir).length;
  return {
    count,
    maxCount,
    ok: count <= maxCount,
  };
}

/**
 * Verify security headers, CSP nonce, and required app metadata/error files.
 */
export function checkSecurityContract({ rootDir = ROOT, files } = {}) {
  const existsFn = (rel) => {
    if (files) return Object.prototype.hasOwnProperty.call(files, rel);
    return fs.existsSync(path.join(rootDir, rel));
  };
  const readFn = (rel) => {
    if (files) return files[rel] ?? '';
    const full = path.join(rootDir, rel);
    return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
  };

  const failures = [];

  const proxyPath = 'src/proxy.ts';
  if (!existsFn(proxyPath)) {
    failures.push(`${proxyPath} is missing`);
  } else {
    const proxy = readFn(proxyPath);
    for (const token of ['Content-Security-Policy', 'nonce-']) {
      if (!proxy.includes(token)) {
        failures.push(`${proxyPath} must contain "${token}"`);
      }
    }
  }

  const configPath = 'next.config.ts';
  if (!existsFn(configPath)) {
    failures.push(`${configPath} is missing`);
  } else {
    const config = readFn(configPath);
    for (const header of [
      'Strict-Transport-Security',
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Referrer-Policy',
    ]) {
      if (!config.includes(header)) {
        failures.push(`${configPath} must contain header "${header}"`);
      }
    }
  }

  for (const required of ['src/app/manifest.ts', 'src/app/not-found.tsx', 'src/app/global-error.tsx']) {
    if (!existsFn(required)) {
      failures.push(`${required} is missing`);
    }
  }

  return {
    ok: failures.length === 0,
    failures,
  };
}

function collectSourceFiles(rootDir, roots, excludeExact = new Set(), excludePrefixes = []) {
  const results = [];
  for (const root of roots) {
    const absRoot = path.join(rootDir, root);
    for (const full of walkFiles(absRoot)) {
      const rel = toPosix(path.relative(rootDir, full));
      if (!/\.(?:ts|tsx)$/.test(rel)) continue;
      if (TEST_FILE_RE.test(rel)) continue;
      if (excludeExact.has(rel)) continue;
      if (excludePrefixes.some((prefix) => rel.startsWith(prefix))) continue;
      results.push({ rel, full });
    }
  }
  return results;
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function runCli() {
  let hasFailure = false;

  // 1. Theme token discipline (hex)
  const hexFiles = collectSourceFiles(
    ROOT,
    ['src/components', 'src/app'],
    HEX_EXCLUDE_FILES,
    ['src/lib/theme/'],
  );
  const hexFailures = [];
  let hexAllowlistedCount = 0;

  for (const { rel, full } of hexFiles) {
    const source = fs.readFileSync(full, 'utf8');
    const hits = findHexViolations(source, rel);
    if (hits.length === 0) continue;

    const allow = HEX_ALLOWLIST.get(rel);
    if (allow && hits.length <= allow.maxCount) {
      hexAllowlistedCount += hits.length;
      continue;
    }

    hexFailures.push({ rel, hits, allow });
  }

  if (hexFailures.length === 0) {
    console.log(
      `PASS hex: ${hexFiles.length} files scanned, 0 new raw hex literals (${hexAllowlistedCount} allowlisted)`,
    );
  } else {
    hasFailure = true;
    console.error(`FAIL hex: ${hexFailures.length} file(s) with disallowed raw hex literals`);
    for (const { rel, hits, allow } of hexFailures) {
      const limitNote = allow ? ` (allowlist max ${allow.maxCount}, found ${hits.length})` : '';
      console.error(`  ${rel}${limitNote}`);
      for (const hit of hits) {
        console.error(`    L${hit.line}: ${hit.match} -> ${hit.snippet}`);
      }
    }
  }

  // 2. Timezone safety (new Date())
  const dateFiles = collectSourceFiles(ROOT, ['src/use-cases', 'src/app']);
  const dateFailures = [];
  let dateAllowlistedCount = 0;

  for (const { rel, full } of dateFiles) {
    const source = fs.readFileSync(full, 'utf8');
    const hits = findRawNewDateViolations(source, rel);
    if (hits.length === 0) continue;

    const allow = DATE_ALLOWLIST.get(rel);
    if (allow && hits.length <= allow.maxCount) {
      dateAllowlistedCount += hits.length;
      continue;
    }

    dateFailures.push({ rel, hits, allow });
  }

  if (dateFailures.length === 0) {
    console.log(
      `PASS date: ${dateFiles.length} files scanned, 0 new raw new Date() calls (${dateAllowlistedCount} allowlisted)`,
    );
  } else {
    hasFailure = true;
    console.error(`FAIL date: ${dateFailures.length} file(s) with disallowed new Date() calls`);
    for (const { rel, hits, allow } of dateFailures) {
      const limitNote = allow ? ` (allowlist max ${allow.maxCount}, found ${hits.length})` : '';
      console.error(`  ${rel}${limitNote}`);
      for (const hit of hits) {
        console.error(`    L${hit.line}: ${hit.snippet}`);
      }
    }
  }

  // 3. Server/Client constant export guard
  const clientConstViolations = findClientConstantImports({ rootDir: ROOT });
  if (clientConstViolations.length === 0) {
    console.log('PASS client-constants: no server page/layout imports ALL_CAPS constants from "use client" modules');
  } else {
    hasFailure = true;
    console.error(`FAIL client-constants: ${clientConstViolations.length} disallowed import(s)`);
    for (const v of clientConstViolations) {
      console.error(`  ${v.file}:L${v.line} imports ${v.importedName} from ${v.from}`);
    }
  }

  // 4. Security & metadata contract
  const security = checkSecurityContract({ rootDir: ROOT });
  if (security.ok) {
    console.log('PASS security: CSP nonce, security headers, manifest, not-found, and global-error present');
  } else {
    hasFailure = true;
    console.error('FAIL security:');
    for (const failure of security.failures) {
      console.error(`  ${failure}`);
    }
  }

  // 5. Media & PR bloat hygiene
  const media = checkMediaSizes({ rootDir: ROOT, maxImageBytes: MAX_IMAGE_BYTES });
  const prImages = checkPrImagesCount({ rootDir: ROOT, maxCount: MAX_LEGACY_PR_IMAGES });
  if (media.violations.length === 0 && prImages.ok) {
    console.log(
      `PASS media: ${media.checkedCount} image(s) <= ${formatKb(MAX_IMAGE_BYTES)}, .github/pr-images has ${prImages.count}/${prImages.maxCount} file(s)`,
    );
  } else {
    hasFailure = true;
    if (media.violations.length > 0) {
      console.error(`FAIL media: ${media.violations.length} image(s) exceed ${formatKb(MAX_IMAGE_BYTES)}`);
      for (const v of media.violations) {
        console.error(`  ${v.file}: ${formatKb(v.size)} (limit ${formatKb(v.maxBytes)})`);
      }
    }
    if (!prImages.ok) {
      console.error(
        `FAIL pr-images: .github/pr-images has ${prImages.count} files (limit ${prImages.maxCount}). Use "gh pr create --attach" / "gh pr edit --attach" or a separate "pr-images" branch instead of committing screenshots to main.`,
      );
    }
  }

  if (hasFailure) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runCli();
}
