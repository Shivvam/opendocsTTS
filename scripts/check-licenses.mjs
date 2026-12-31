#!/usr/bin/env node
/**
 * CI / build-time license guard (spec §2 & Acceptance Test 9).
 * Fails if any EigenPal Pro Evaluation or telemetry package appears in
 * package.json, package-lock.json, or installed @docx-editor.dev node_modules.
 */
import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_PACKAGES = [
  '@docx-editor.dev/pro',
  '@docx-editor.dev/editor-api',
  '@docx-editor.dev/docx-to-pdf',
  '@docx-editor.dev/telemetry',
  'docx-to-pdf',
];

const root = process.cwd();
const violations = [];

function checkObjectDeps(source, obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    const map = obj[field];
    if (!map || typeof map !== 'object') continue;
    for (const pkg of Object.keys(map)) {
      if (FORBIDDEN_PACKAGES.includes(pkg)) {
        violations.push(`${source} (${field}): forbidden package "${pkg}"`);
      }
    }
  }
}

const pkgPath = path.join(root, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  checkObjectDeps('package.json', pkg);
}

const lockPath = path.join(root, 'package-lock.json');
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  if (lock.packages && typeof lock.packages === 'object') {
    for (const key of Object.keys(lock.packages)) {
      for (const bad of FORBIDDEN_PACKAGES) {
        if (key === `node_modules/${bad}` || key.endsWith(`/node_modules/${bad}`)) {
          violations.push(`package-lock.json: forbidden package "${key}"`);
        }
      }
    }
  }
  checkObjectDeps('package-lock.json', lock);
}

for (const bad of FORBIDDEN_PACKAGES) {
  const dir = path.join(root, 'node_modules', bad);
  if (fs.existsSync(dir)) {
    violations.push(`node_modules: forbidden package directory "${bad}"`);
  }
}

if (violations.length > 0) {
  console.error('License check FAILED:\n' + violations.map((v) => `  - ${v}`).join('\n'));
  process.exit(1);
}

console.log('License check passed: no forbidden Pro/telemetry packages found.');
