// Token Radar's entrypoint: one frozen DefiLlama snapshot in, one ranked board out.
//
//   node main.ts [--input <snapshot.json>]
//
// With no --input, the snapshot comes from $MAKEFUN_INPUT_DIR/snapshot.json,
// or input/snapshot.json when that variable is unset (the kit's input directory).
// The grader runs it bare — `node /bot/main.ts` with no arguments — so --input
// must stay optional: the run fails outright if the snapshot path is required.
// Node 22, standard library only, no dependencies, no network. Reads the snapshot,
// scores every protocol with the model in lib/model.ts, and writes to the output
// directory (MAKEFUN_OUTPUT_DIR, default "out"):
//
//   board.json      the ranked board: every rankable pre-token protocol, strongest first
//   data.js         the dashboard's whole dataset as one script (window.RADAR)
//   dashboard/      the static page: index.html, app.css, app.js (copied from this repo)
//   screenshots/    the board, detail and filtered views (copied from this repo)
//   dossier.json    the makefun/dossier/v1 dossier of dashboard/ and screenshots/
//
// Deterministic: run it twice on the same snapshot and board.json and dossier.json
// come out byte-identical — the board is a pure function of the snapshot, the
// dashboard and screenshots are copied byte for byte, and the dossier is a pure
// function of those bytes.

import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

/** The most bytes the dossier's text may hold (the gate's cap, and the scorer's). */
const DOSSIER_TEXT_MAX_BYTES = 65_536;

/** This file's directory: the repo root, where dashboard/ and screenshots/ live. */
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

function usage(): string {
  return [
    'usage: node main.ts [--input <snapshot.json>]',
    '       MAKEFUN_OUTPUT_DIR=<dir> node main.ts [--input <snapshot.json>]',
    '       (no --input: reads $MAKEFUN_INPUT_DIR/snapshot.json, else input/snapshot.json)',
  ].join('\n');
}

/**
 * The snapshot path from the command line: `--input <path>` or `--input=<path>`.
 * With no --input, the snapshot defaults to `$MAKEFUN_INPUT_DIR/snapshot.json`,
 * or `input/snapshot.json` when that variable is unset — the grader runs this
 * file bare (`node /bot/main.ts`, no arguments), so a missing --input must not
 * be an error. An explicit --input always wins.
 */
function inputPath(argv: string[]): string {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--input') {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error('--input needs a path');
      return value;
    }
    if (arg.startsWith('--input=')) {
      const value = arg.slice('--input='.length);
      if (value === '') throw new Error('--input needs a path');
      return value;
    }
    if (arg === '--help' || arg === '-h') {
      process.stdout.write(`${usage()}\n`);
      process.exit(0);
    }
  }
  const inputDir = process.env.MAKEFUN_INPUT_DIR;
  return inputDir !== undefined && inputDir !== ''
    ? join(inputDir, 'snapshot.json')
    : 'input/snapshot.json';
}

/** Copy every regular file out of one directory into another, in name order.
 *  Dotfiles (e.g. a .gitkeep) are skipped: the output directory only admits
 *  names starting with a letter, digit or underscore. */
function copyDir(from: string, to: string): string[] {
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  for (const name of names) copyFileSync(join(from, name), join(to, name));
  return names;
}

function main(): void {
  const snapshotFile = inputPath(process.argv.slice(2));
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? 'out');

  const snapshot = parseSnapshot(readFileSync(snapshotFile, 'utf8'));
  const { board, radar } = buildRadar(snapshot);
  const issue = boardIssue(board, snapshot);
  if (issue !== null) throw new Error(`the board fails the gate: ${issue}`);

  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, 'dashboard'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });

  // The board, as one JSON object whose `rows` is the ranked array: the gate reads
  // the object form (a bare array is read too), and the file ends with a newline.
  writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`, 'utf8');
  // The dashboard's dataset, beside dashboard/: the page reads window.RADAR, no fetch.
  writeFileSync(join(outDir, 'data.js'), dataScript(radar), 'utf8');

  // The page and its screenshots, copied byte for byte: the dossier is built from
  // these copies, so what the judge reads is exactly what the repo holds.
  copyDir(join(REPO_ROOT, 'dashboard'), join(outDir, 'dashboard'));
  copyDir(join(REPO_ROOT, 'screenshots'), join(outDir, 'screenshots'));

  // The dossier, last: it reads the dashboard/ and screenshots/ just written.
  const dossier = buildDossier(outDir, { text_max_bytes: DOSSIER_TEXT_MAX_BYTES });
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  process.stdout.write(
    [
      `token radar: ${snapshot.protocols.length} protocols in, ${board.length} rows out`,
      `board: ${board[0]?.name ?? 'none'} $${board[0]?.implied_value_usd ?? 0} at the top`,
      `wrote ${outDir}/board.json, data.js, dashboard/, screenshots/, dossier.json`,
      '',
    ].join('\n'),
  );
}

main();
