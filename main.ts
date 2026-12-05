// Stellar Drift — a make.fun best-space-exploration-game entry (Node 22, stdlib only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network).
// This program hands it in: it copies game/ and screenshots/ from beside this file
// into the output directory, builds dossier.json with the vendored make.fun library,
// checks the dossier it just wrote, and prints a short summary of what went in.
//
// Serve it locally: `node serve.ts`, then open http://localhost:8080.
// Locally, MAKEFUN_OUTPUT_DIR takes the place of /output:
//   MAKEFUN_OUTPUT_DIR=/tmp/sd-out node main.ts

import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath as urlToPath } from 'node:url';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DOSSIER_SCHEMA, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

// --- where the game lives and where the entry goes ---------------------------
// The project root is the directory holding this file; the hand-in directory is
// /output unless MAKEFUN_OUTPUT_DIR points somewhere else (local runs use that).
const projectRoot = dirname(urlToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// --- copying -----------------------------------------------------------------
interface TreeTally {
  files: number;
  dirs: number;
  bytes: number;
}

function emptyTally(): TreeTally {
  return { files: 0, dirs: 0, bytes: 0 };
}

/**
 * Copy a directory tree file by file (plain files and directories only; links
 * and special files are skipped, since an entry hands in plain files), and
 * count what was copied so the summary below can report it.
 */
function copyTree(sourceDir: string, targetDir: string): TreeTally {
  const tally = emptyTally();
  mkdirSync(targetDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      const sub = copyTree(from, to);
      tally.files += sub.files;
      tally.dirs += sub.dirs + 1;
      tally.bytes += sub.bytes;
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      tally.files += 1;
      tally.bytes += statSync(from).size;
    }
  }
  return tally;
}

// --- dossier caps -------------------------------------------------------------
// The scorer's caps: text_max_bytes is the only one that shapes the dossier
// bytes; the rest refuse an entry the scorer would refuse (at most 4 shots of
// 256 KiB, at most 993 game entries / 48 MiB of game files, paths under 1000
// bytes — game/ counts beside /output's own 1000-entry cap).
const dossierCaps: DossierCaps = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000 };

// --- dossier validation -------------------------------------------------------
interface DossierProblem {
  field: string;
  detail: string;
}

const SHA256_HEX = /^[0-9a-f]{64}$/;

/**
 * Read the dossier back and check it is what the judge expects: the right
 * schema, non-empty text, a cover index inside the image list, and one record
 * per screenshot with a plausible name, media type, sha256 and base64 payload
 * whose decoded size stays under the screenshot byte cap. Returns every
 * problem found, so a bad dossier fails loudly instead of slipping through.
 */
function checkDossier(dossierPath: string, caps: DossierCaps): DossierProblem[] {
  const problems: DossierProblem[] = [];
  const report = (field: string, detail: string): void => {
    problems.push({ field, detail });
  };
  let raw: Buffer;
  try {
    raw = readFileSync(dossierPath);
  } catch (err) {
    report('dossier.json', `cannot be read: ${(err as Error).message}`);
    return problems;
  }
  if (raw.length > DOSSIER_MAX_BYTES) {
    report('dossier.json', `${raw.length} bytes, over the ${DOSSIER_MAX_BYTES}-byte dossier cap`);
  }
  let doc: unknown;
  try {
    doc = JSON.parse(raw.toString('utf8')) as unknown;
  } catch {
    report('json', 'dossier.json is not valid JSON');
    return problems;
  }
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    report('json', 'the dossier is not a JSON object');
    return problems;
  }
  const record = doc as Record<string, unknown>;
  if (record.schema !== DOSSIER_SCHEMA) {
    report('schema', `expected ${DOSSIER_SCHEMA}, got ${String(record.schema)}`);
  }
  if (typeof record.text !== 'string' || record.text.length === 0) {
    report('text', 'the dossier text is missing or empty');
  }
  const images = record.images;
  if (!Array.isArray(images) || images.length === 0) {
    report('images', 'the dossier holds no screenshot');
    return problems;
  }
  if (images.length > DOSSIER_MAX_IMAGES) {
    report('images', `${images.length} screenshots, over the ${DOSSIER_MAX_IMAGES} a dossier holds`);
  }
  if (typeof record.cover !== 'number' || !Number.isInteger(record.cover) || record.cover < 0 || record.cover >= images.length) {
    report('cover', `cover index ${String(record.cover)} is outside 0..${images.length - 1}`);
  }
  const maxShotBytes = caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES;
  images.forEach((shot, i) => {
    const where = `images[${i}]`;
    if (typeof shot !== 'object' || shot === null || Array.isArray(shot)) {
      report(where, 'not an object');
      return;
    }
    const entry = shot as Record<string, unknown>;
    if (typeof entry.name !== 'string' || entry.name.length === 0) report(where, 'no screenshot name');
    if (entry.media_type !== 'image/png' && entry.media_type !== 'image/jpeg') {
      report(where, `media_type is ${String(entry.media_type)}, not image/png or image/jpeg`);
    }
    if (typeof entry.sha256 !== 'string' || !SHA256_HEX.test(entry.sha256)) {
      report(where, 'sha256 is not 64 lowercase hex characters');
    }
    if (typeof entry.base64 !== 'string' || entry.base64.length === 0) {
      report(where, 'no base64 image data');
      return;
    }
    const decoded = Buffer.from(entry.base64, 'base64');
    if (decoded.length > maxShotBytes) {
      report(where, `decodes to ${decoded.length} bytes, over the ${maxShotBytes}-byte screenshot cap`);
    }
  });
  return problems;
}

// --- summary ------------------------------------------------------------------
interface BuildReport {
  game: TreeTally;
  shots: TreeTally;
  dossierBytes: number;
  imageCount: number;
  textBytes: number;
}

function printSummary(report: BuildReport): void {
  const lines = [
    `Stellar Drift handed in to ${outputDir}`,
    `  game/: ${report.game.files} files in ${report.game.dirs} directories, ${report.game.bytes} bytes`,
    `  screenshots/: ${report.shots.files} files, ${report.shots.bytes} bytes`,
    `  dossier.json: ${report.dossierBytes} bytes, ${report.imageCount} images, ${report.textBytes} bytes of text`,
  ];
  console.log(lines.join('\n'));
}

// --- the hand-in ---------------------------------------------------------------
function main(): void {
  mkdirSync(outputDir, { recursive: true });
  const game = copyTree(join(projectRoot, 'game'), join(outputDir, 'game'));
  const shotsSource = join(projectRoot, 'screenshots');
  const shots = existsSync(shotsSource)
    ? copyTree(shotsSource, join(outputDir, 'screenshots'))
    : (mkdirSync(join(outputDir, 'screenshots'), { recursive: true }), emptyTally());

  let dossierBytes: Uint8Array;
  try {
    dossierBytes = buildDossier(outputDir, dossierCaps);
  } catch (err) {
    if (err instanceof DossierError) {
      // buildDossier stops at its first refusal; print every one, each path with
      // the cap it is over, and exit 1.
      console.error(refusalReport(outputDir, 'game', dossierCaps, err));
      process.exitCode = 1; return;
    }
    throw err;
  }
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);
  const problems = checkDossier(dossierPath, dossierCaps);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`dossier check: ${problem.field}: ${problem.detail}`);
    process.exitCode = 1; return;
  }
  const doc = JSON.parse(readFileSync(dossierPath, 'utf8')) as { text: string; images: unknown[] };
  printSummary({
    game,
    shots,
    dossierBytes: dossierBytes.length,
    imageCount: doc.images.length,
    textBytes: Buffer.byteLength(doc.text, 'utf8'),
  });
}

main();

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
