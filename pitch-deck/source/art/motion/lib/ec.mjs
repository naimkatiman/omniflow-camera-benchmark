// Thin wrapper around the portable EffectCraft CLI (effectcraft-cli 0.26.0, headless).
// Every temp, settings and cache write stays inside the deck folder.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MOTION_DIR = path.resolve(HERE, '..');
export const DECK = path.resolve(MOTION_DIR, '..', '..');
export const BUILD_DIR = path.join(MOTION_DIR, 'build');
export const OUT_DIR = path.join(DECK, 'public', 'motion');
export const TMP_DIR = path.join(DECK, '.tmp');
export const CLI = path.join(
  DECK,
  'tools',
  'effectcraft',
  'v0.26.0-win-x64-portable',
  'effectcraft-0.26.0-windows-x64-portable',
  'effectcraft-cli.exe',
);
const WORK = path.join(DECK, 'tools', 'effectcraft-work');

export function toolEnv() {
  mkdirSync(TMP_DIR, { recursive: true });
  return {
    ...process.env,
    TEMP: TMP_DIR,
    TMP: TMP_DIR,
    EFFECTCRAFT_CONFIG_DIR: path.join(WORK, '_appdata', 'config'),
    LOCALAPPDATA: path.join(WORK, '_appdata', 'local'),
    APPDATA: path.join(WORK, '_appdata', 'roaming'),
    EFFECTCRAFT_FONT_DIRS: path.join(WORK, 'fonts'),
  };
}

/** Runs the CLI in `cwd` and returns stdout. Throws with the tool's own output when it fails. */
export function ec(args, cwd = BUILD_DIR) {
  mkdirSync(cwd, { recursive: true });
  const r = spawnSync(CLI, args, { cwd, env: toolEnv(), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    throw new Error(`effectcraft-cli ${args.join(' ')}\nexit ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
  return r.stdout;
}

/** Same, parsed as JSON (pass --json yourself). */
export function ecJson(args, cwd = BUILD_DIR) {
  const out = ec(args, cwd);
  try {
    return JSON.parse(out);
  } catch {
    throw new Error(`effectcraft-cli ${args.join(' ')}: not JSON\n${out.slice(0, 2000)}`);
  }
}

/** Plain environment for every other tool: only TEMP and TMP move into the deck folder.
 *  (Never hand toolEnv's LOCALAPPDATA to python: the Windows launcher then sees no runtime and installs one.) */
export function plainEnv() {
  mkdirSync(TMP_DIR, { recursive: true });
  return { ...process.env, TEMP: TMP_DIR, TMP: TMP_DIR };
}

export function run(cmd, args, cwd = BUILD_DIR) {
  const r = spawnSync(cmd, args, { cwd, env: plainEnv(), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')}\nexit ${r.status}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}
