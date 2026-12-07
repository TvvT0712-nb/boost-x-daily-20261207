// Entry program for the make.fun bounty "Boost make.fun's newest posts on X"
// (boost-x-daily-20261207-2000). Node 22, standard library only, no network.
//
// All this program has to do is hand POSTS.json through: read it from the
// repository root and write the same bytes to the output directory, then
// exit 0. Nothing it writes is scored — the house reads POSTS.json from the
// submitted repository and reads each post's reposts, quotes and likes from
// X itself. The program must finish with exit code 0 and write the same
// bytes on both of its runs, so it does nothing but this copy.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const source = join(BOT_DIR, 'POSTS.json');
const target = join(OUTPUT_DIR, 'POSTS.json');

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  const bytes = readFileSync(source);
  writeFileSync(target, bytes);
} catch (err) {
  console.error(`POSTS.json could not be copied from ${source}: ${(err as Error).message}`);
  process.exit(1);
}
