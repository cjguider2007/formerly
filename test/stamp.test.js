import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamped } from '../tools/stamp.js';
test('the page asks for the current version of every file (run: node tools/stamp.js)', () => { const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.equal(stamped(h), h); });
