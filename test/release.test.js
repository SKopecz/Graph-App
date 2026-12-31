import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Versionsnummern in sw.js und app.js stimmen überein', () => {
  assert.equal(read('sw.js').match(/graph-app-v(\d+)/)[1], read('js/app.js').match(/VERSION = (\d+)/)[1]);
});

test('alle Module sind offline verfügbar', () => {
  for (const f of readdirSync(new URL('../js', import.meta.url))) assert.ok(read('sw.js').includes(`'js/${f}'`), f);
});
