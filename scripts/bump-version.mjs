#!/usr/bin/env node
/**
 * Keeps package.json, src-tauri/tauri.conf.json, and src-tauri/Cargo.toml
 * versions in lockstep and verifies release tags in CI.
 *
 * Usage:
 *   node scripts/bump-version.mjs --check [vX.Y.Z]
 *   node scripts/bump-version.mjs patch|minor|major|X.Y.Z
 */
import fs from 'node:fs';
import path from 'node:path';

const PKG_PATH = path.join(process.cwd(), 'package.json');
const TAURI_CONF_PATH = path.join(process.cwd(), 'src-tauri/tauri.conf.json');
const CARGO_PATH = path.join(process.cwd(), 'src-tauri/Cargo.toml');

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;

function readVersions() {
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const tauri = JSON.parse(fs.readFileSync(TAURI_CONF_PATH, 'utf8'));
  const cargoRaw = fs.readFileSync(CARGO_PATH, 'utf8');
  const cargoMatch = cargoRaw.match(/^\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m);
  if (!cargoMatch) {
    throw new Error('Could not find [package] version in src-tauri/Cargo.toml');
  }
  return {
    pkg,
    tauri,
    cargoRaw,
    versions: {
      'package.json': pkg.version,
      'src-tauri/tauri.conf.json': tauri.version,
      'src-tauri/Cargo.toml': cargoMatch[1],
    },
  };
}

function nextVersion(current, spec) {
  const m = current.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) throw new Error(`Invalid current version: ${current}`);
  const major = Number(m[1]);
  const minor = Number(m[2]);
  const patch = Number(m[3]);

  if (spec === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (spec === 'minor') return `${major}.${minor + 1}.0`;
  if (spec === 'major') return `${major + 1}.0.0`;
  if (SEMVER_RE.test(spec)) return spec;
  throw new Error(`Invalid version bump "${spec}". Use patch, minor, major, or X.Y.Z.`);
}

const arg = process.argv[2];

if (!arg || arg === '--help' || arg === '-h') {
  console.log('Usage: node scripts/bump-version.mjs [--check [vX.Y.Z] | patch | minor | major | X.Y.Z]');
  process.exit(arg ? 0 : 1);
}

const { pkg, tauri, cargoRaw, versions } = readVersions();

if (arg === '--check') {
  const expectedRaw = process.argv[3];
  const unique = new Set(Object.values(versions));
  if (unique.size !== 1) {
    console.error('Version mismatch detected:', versions);
    process.exit(1);
  }
  const actual = Object.values(versions)[0];
  if (expectedRaw) {
    const expected = expectedRaw.replace(/^v/, '');
    if (actual !== expected) {
      console.error(`Version mismatch: tag expects ${expected}, but files are at ${actual}`);
      process.exit(1);
    }
  }
  console.log(`Versions aligned: ${actual}`);
  process.exit(0);
}

const target = nextVersion(pkg.version, arg);

pkg.version = target;
fs.writeFileSync(PKG_PATH, `${JSON.stringify(pkg, null, 2)}\n`);

tauri.version = target;
fs.writeFileSync(TAURI_CONF_PATH, `${JSON.stringify(tauri, null, 2)}\n`);

const updatedCargo = cargoRaw.replace(
  /(^\[package\][\s\S]*?^version\s*=\s*")([^"]+)(")/m,
  `$1${target}$3`,
);
fs.writeFileSync(CARGO_PATH, updatedCargo);

console.log(`Updated version to ${target} in:`);
console.log('  - package.json');
console.log('  - src-tauri/tauri.conf.json');
console.log('  - src-tauri/Cargo.toml');
console.log('');
console.log('Next steps to cut a release:');
console.log(`  git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml`);
console.log(`  git commit -m "chore: release v${target}"`);
console.log(`  git tag v${target}`);
console.log(`  git push origin main v${target}`);
