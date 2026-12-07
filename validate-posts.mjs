// validate-posts.mjs — checks for the boost-x-daily-20261207-2000 entry.
// Node 22, standard library only. No network, no secrets.
// Usage: node validate-posts.mjs   (run from the entry directory)
// Exit 0 only when every check passes; otherwise prints each failure and exits 1.
//
// Checks:
//  1. DRAFT-POSTS.md has exactly 4 "## Post N" sections, each with a Pool URL,
//     a Play code line and a fenced draft-text block.
//  2. Every pool-post id is >= the floor post id (BigInt compare).
//  3. Every draft is <= 280 chars raw AND <= 280 chars by X's counting
//     (each URL counts as 23 chars).
//  4. Every draft carries one of this bounty's 4 play codes, exactly as issued.
//  5. Every draft carries make.fun (written out) and/or @makefunai in its own text.
//  6. The drafts' own words (links, make.fun, @mentions, play codes stripped;
//     case, punctuation and emoji ignored) are non-empty and pairwise distinct.
//  7. main.ts runs twice with MAKEFUN_BOT_DIR / MAKEFUN_OUTPUT_DIR, exits 0
//     both times, and writes bytes identical to POSTS.json both times.
//  8. POSTS.json parses and has a "posts" array (a placeholder entry is a
//     warning, not a failure — the real URLs go in after posting).
//  9. README.md carries the 3 make.fun badge lines for this slug.
// 10. .makefun/owner.json names the entry wallet.
// 11. LICENSE is an MIT license.
// 12. main.ts has no network, eval, Function constructor, child_process or
//     dynamic import (the entry must run with stdlib only, offline).

import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = process.cwd();
const SLUG = 'boost-x-daily-20261207-2000';
const FLOOR_ID = 2129538928789303646n;
const WALLET = '9eL3TdDYvDGrxPqwn7vPt1MQhDGoGXpFmy6sPrL1KoPS';
const PLAY_CODES = [
  'makefun-unicorn-winter-tandem',
  'makefun-footpath-wallaby-kitten',
  'makefun-sponge-koala-goblet',
  'makefun-cornet-teal-cricket',
];

const failures = [];
const warnings = [];
let passed = 0;

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function warn(name, detail) {
  warnings.push(name);
  console.log(`WARN  ${name} — ${detail}`);
}

// --- Parse DRAFT-POSTS.md -------------------------------------------------
const draftPath = join(ROOT, 'DRAFT-POSTS.md');
let draftMd = '';
if (existsSync(draftPath)) {
  draftMd = readFileSync(draftPath, 'utf8');
}
const sections = draftMd.split(/^## Post \d+/m).slice(1);
check('drafts: exactly 4 post sections in DRAFT-POSTS.md', sections.length === 4,
  `found ${sections.length}`);

function sectionField(section, label) {
  const m = section.match(new RegExp(`^- ${label}: (.+)$`, 'm'));
  return m ? m[1].trim() : null;
}

function sectionDraft(section) {
  const m = section.match(/```\n([\s\S]*?)\n```/);
  return m ? m[1].trim() : null;
}

// X counts every URL as 23 characters, whatever its real length.
function xLength(text) {
  return text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length;
}

// The house's wording comparison: own text with every link, make.fun written
// out, @mention and play code set aside; capitals, punctuation, emoji ignored.
function ownWords(text) {
  return text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/make\.fun/gi, ' ')
    .replace(/@\w+/g, ' ')
    .replace(/makefun-[a-z]+-[a-z]+-[a-z]+/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

const drafts = [];
const poolIds = [];
sections.forEach((section, i) => {
  const n = i + 1;
  const pool = sectionField(section, 'Pool post');
  const code = sectionField(section, 'Play code');
  const text = sectionDraft(section);
  drafts.push({ n, pool, code, text });
  const idMatch = pool ? pool.match(/status\/(\d+)/) : null;
  poolIds.push(idMatch ? BigInt(idMatch[1]) : null);
  check(`post ${n}: has pool URL, play code and draft text`,
    Boolean(pool && code && text),
    `pool=${pool ?? 'missing'} code=${code ?? 'missing'} text=${text ? 'present' : 'missing'}`);
  if (pool && idMatch) {
    check(`post ${n}: pool id ${idMatch[1]} >= floor ${FLOOR_ID}`,
      BigInt(idMatch[1]) >= FLOOR_ID);
  } else if (pool) {
    check(`post ${n}: pool URL carries a numeric status id`, false, pool);
  }
  if (text) {
    check(`post ${n}: draft <= 280 chars raw (${text.length})`, text.length <= 280);
    check(`post ${n}: draft <= 280 chars by X counting (${xLength(text)})`,
      xLength(text) <= 280);
    check(`post ${n}: draft carries a play code for this bounty`,
      PLAY_CODES.some((c) => text.includes(c)),
      `code line says ${code ?? 'missing'}`);
    check(`post ${n}: draft carries make.fun or @makefunai`,
      /make\.fun/i.test(text) || /@makefunai/i.test(text));
    const words = ownWords(text);
    check(`post ${n}: draft has words of its own (${words.split(' ').length} words)`,
      words.length >= 5, words ? '' : 'empty after stripping links/tags/code');
  }
  if (code) {
    check(`post ${n}: play code line is one of the 4 issued codes`,
      PLAY_CODES.includes(code), code);
  }
});

check('pool posts: 4 distinct ids',
  poolIds.every(Boolean) && new Set(poolIds.map(String)).size === 4,
  `ids=${poolIds.map((x) => (x === null ? '?' : String(x))).join(', ')}`);

const wordSets = drafts.map((d) => (d.text ? ownWords(d.text) : ''));
check('drafts: own words pairwise distinct',
  wordSets.every(Boolean) &&
    new Set(wordSets).size === wordSets.length,
  `normalized=${JSON.stringify(wordSets)}`);

// --- main.ts runs twice, byte-identical -----------------------------------
const mainPath = join(ROOT, 'main.ts');
const postsPath = join(ROOT, 'POSTS.json');
let postsBytes = null;
if (existsSync(postsPath)) postsBytes = readFileSync(postsPath);
check('POSTS.json exists', postsBytes !== null);

if (existsSync(mainPath) && postsBytes !== null) {
  const tmp = mkdtempSync(join(tmpdir(), 'boost-validate-'));
  try {
    const runs = [1, 2].map((run) => {
      const outDir = join(tmp, `out${run}`);
      const r = spawnSync(process.execPath, ['main.ts'], {
        cwd: ROOT,
        env: {
          ...process.env,
          MAKEFUN_BOT_DIR: ROOT,
          MAKEFUN_OUTPUT_DIR: outDir,
        },
        encoding: 'utf8',
      });
      const outFile = join(outDir, 'POSTS.json');
      return {
        run,
        status: r.status,
        stderr: (r.stderr || '').trim(),
        bytes: existsSync(outFile) ? readFileSync(outFile) : null,
      };
    });
    runs.forEach((r) => {
      check(`main.ts run ${r.run}: exit 0`, r.status === 0,
        r.status === null ? 'did not start' : `exit ${r.status}: ${r.stderr}`);
      check(`main.ts run ${r.run}: wrote POSTS.json`, r.bytes !== null);
      check(`main.ts run ${r.run}: output byte-identical to POSTS.json`,
        r.bytes !== null && Buffer.compare(r.bytes, postsBytes) === 0);
    });
    check('main.ts: two runs wrote identical bytes',
      runs[0].bytes !== null && runs[1].bytes !== null &&
        Buffer.compare(runs[0].bytes, runs[1].bytes) === 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
} else {
  check('main.ts exists', existsSync(mainPath));
}

// --- POSTS.json shape -------------------------------------------------------
if (postsBytes !== null) {
  let parsed = null;
  try {
    parsed = JSON.parse(postsBytes.toString('utf8'));
  } catch { /* handled below */ }
  check('POSTS.json parses as JSON with a "posts" array',
    parsed !== null && Array.isArray(parsed.posts));
  if (parsed && Array.isArray(parsed.posts)) {
    if (parsed.posts.some((u) => typeof u === 'string' && u.includes('<handle>'))) {
      warn('POSTS.json still holds the starter placeholder',
        'replace with the real post URLs after posting, then re-run this check');
    }
    check('POSTS.json lists at most 4 posts', parsed.posts.length <= 4,
      `has ${parsed.posts.length}`);
  }
}

// --- README badges ----------------------------------------------------------
const readme = existsSync(join(ROOT, 'README.md'))
  ? readFileSync(join(ROOT, 'README.md'), 'utf8') : '';
check('README.md exists', readme.length > 0);
const badgeLines = readme.split('\n').filter((l) => l.includes(`make.fun/badge/${SLUG}`));
check('README.md has 3 make.fun badge lines for this slug',
  badgeLines.length === 3, `found ${badgeLines.length}`);

// --- owner.json / LICENSE ----------------------------------------------------
const ownerPath = join(ROOT, '.makefun', 'owner.json');
let ownerOk = false;
if (existsSync(ownerPath)) {
  try {
    ownerOk = JSON.parse(readFileSync(ownerPath, 'utf8')).wallet === WALLET;
  } catch { /* fail below */ }
}
check('.makefun/owner.json names the entry wallet', ownerOk);

const license = existsSync(join(ROOT, 'LICENSE'))
  ? readFileSync(join(ROOT, 'LICENSE'), 'utf8') : '';
check('LICENSE is an MIT license',
  license.includes('MIT License') && license.includes('Permission is hereby granted'));

// --- main.ts static safety scan ---------------------------------------------
const mainSrc = existsSync(mainPath) ? readFileSync(mainPath, 'utf8') : '';
const banned = ['fetch(', 'eval(', 'Function(', 'child_process', 'execSync',
  'spawnSync', 'http://', 'https://', 'import(', 'require(',
  'process.env.MAKEFUN_API', 'XMLHttpRequest'];
const found = banned.filter((pat) => mainSrc.includes(pat));
check('main.ts has no network/eval/dynamic-import surface', found.length === 0,
  found.length ? `found: ${found.join(', ')}` : '');

console.log(`\n${passed} checks passed, ${failures.length} failed, ${warnings.length} warnings.`);
if (failures.length > 0) {
  console.log(`Failing checks: ${failures.join('; ')}`);
  process.exit(1);
}
console.log('All checks passed.');
