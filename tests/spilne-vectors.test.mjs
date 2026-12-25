// Shared vectors from ecosystem/scripts/spilne checked against radio-log's own code.
// hash-vectors.tsv: crc32 of src/lib/sens-radio/frame.ts (the SHA-256 column comes
// from WebCrypto crypto.subtle, not from radio-log code, so it is not checked here).
// codec-vectors.tsv: base64url encode/decode of src/lib/connect/protocol.ts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { crc32 } from '../.test-build/src/lib/sens-radio/frame.js';
import { toBase64Url, fromBase64Url } from '../.test-build/src/lib/connect/protocol.js';

function rows(name) {
  return readFileSync(new URL(`./spilne/${name}`, import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.split('\t'));
}

test('shared hash vectors: radio-log crc32 matches every row', () => {
  const vectors = rows('hash-vectors.tsv');
  assert.ok(vectors.length >= 18);
  for (const [name, inputHex, expectedCrc] of vectors) {
    const bytes = Uint8Array.from(Buffer.from(inputHex, 'hex'));
    const actual = crc32(bytes).toString(16).padStart(8, '0');
    assert.equal(actual, expectedCrc, `crc32 mismatch for "${name}"`);
  }
});

test('shared codec vectors: radio-log base64url encode and decode match every row', () => {
  const vectors = rows('codec-vectors.tsv');
  assert.ok(vectors.length >= 27);
  for (const [name, inputHex, , expectedBase64Url] of vectors) {
    const bytes = Uint8Array.from(Buffer.from(inputHex, 'hex'));
    assert.equal(toBase64Url(bytes), expectedBase64Url, `base64url encode mismatch for "${name}"`);
    assert.deepEqual(Uint8Array.from(fromBase64Url(expectedBase64Url)), bytes, `base64url decode mismatch for "${name}"`);
  }
});

test('shared codec vectors: radio-log decoder rejects out-of-alphabet and bad-length input', () => {
  assert.throws(() => fromBase64Url('YQ*'), /InvalidCharacterError|invalid/i);
  assert.throws(() => fromBase64Url('YWJjY'), /InvalidCharacterError|invalid/i);
});

// Спільний набір хибних входів ecosystem/scripts/spilne/codec-bad.tsv.
// radio-log має власний декодер base64url (fromBase64Url), тож із 25 хибних рядків
// його стосуються лише рядки виду base64url. Він відхиляє не всі: сьогодні
// відмовляє на символі поза абеткою і на довжині 1 за модулем 4, але приймає
// вирівнювання «YQ==», звичайну абетку «+w», «u/8» і неканонічні молодші біти «YR».
// Тест фіксує саме це, щоб розбіжність було видно, і не змінює поведінки протоколу.
test('shared codec-bad vectors: radio-log decoder is strict only on two of the base64url rows', () => {
  const bad = rows('codec-bad.tsv');
  assert.ok(bad.length >= 25, 'codec-bad.tsv має містити 25 хибних входів');
  const urlRows = bad.filter(([, kind]) => kind === 'base64url');
  assert.ok(urlRows.length >= 7, 'у наборі має бути щонайменше 7 хибних входів base64url');

  const rejected = [];
  const accepted = [];
  for (const [name, , value] of urlRows) {
    try {
      fromBase64Url(value);
      accepted.push(`${name}: ${value}`);
    } catch {
      rejected.push(value);
    }
  }
  assert.deepEqual(rejected.sort(), ['YQ*', 'YWJjY'].sort(), 'відхиляти має лише ці два входи');
  assert.deepEqual(
    accepted.sort(),
    [
      "base64url, '=' у кінці: YQ=",
      'base64url, з вирівнюванням: YQ==',
      'base64url, звичайна абетка /: u/8',
      'base64url, звичайна абетка: +w',
      'base64url, ненульові молодші біти: YR',
    ].sort(),
    'решта хибних входів сьогодні проходить — це нестрогість, а не дозвіл',
  );
});
