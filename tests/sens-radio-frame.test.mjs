import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeSensRadioFrame,
  encodeSensRadioFrame,
  SENS_RADIO_HEADER_BYTES
} from '../.test-build/src/lib/sens-radio/frame.js';

// Build a valid CRC around deliberately invalid payload padding. This keeps
// the decoder's padding check reachable instead of letting CRC fail first.
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) === 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU32Be(bytes, offset, value) {
  bytes[offset] = (value >>> 24) & 0xff;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}

test('round-trips exact bit payloads including leading zeroes', () => {
  for (const bits of ['', '0', '1', '001', '10 001 01'.replaceAll(' ', ''), '0000000011111111']) {
    const decoded = decodeSensRadioFrame(encodeSensRadioFrame(bits));
    assert.equal(decoded.bits, bits);
    assert.equal(decoded.bitLength, bits.length);
  }
});

test('preserves non-byte-aligned payload length', () => {
  const bits = '0010110';
  const encoded = encodeSensRadioFrame(bits);
  assert.equal(encoded.length, SENS_RADIO_HEADER_BYTES + 1 + 4);
  assert.equal(decodeSensRadioFrame(encoded).bits, bits);
});

test('rejects non-binary payload text', () => {
  assert.throws(() => encodeSensRadioFrame('10 01'), /only 0 and 1/);
  assert.throws(() => encodeSensRadioFrame('sens'), /only 0 and 1/);
});

test('detects a one-bit payload mutation through CRC', () => {
  const encoded = encodeSensRadioFrame('100010101');
  encoded[SENS_RADIO_HEADER_BYTES] ^= 0x80;
  assert.throws(() => decodeSensRadioFrame(encoded), /CRC mismatch/);
});

test('rejects unsupported flags instead of silently accepting extensions', () => {
  const encoded = encodeSensRadioFrame('101');
  encoded[5] = 1;
  assert.throws(() => decodeSensRadioFrame(encoded), /flags/);
});

test('rejects non-zero tail padding even when the frame CRC is valid', () => {
  const encoded = encodeSensRadioFrame('101');
  encoded[SENS_RADIO_HEADER_BYTES] |= 0x01;

  const crcOffset = encoded.length - 4;
  writeU32Be(encoded, crcOffset, crc32(encoded.subarray(0, crcOffset)));

  assert.throws(() => decodeSensRadioFrame(encoded), /non-zero tail padding/);
});

test('rejects truncation and trailing bytes', () => {
  const encoded = encodeSensRadioFrame('101010101');
  assert.throws(() => decodeSensRadioFrame(encoded.slice(0, -1)), /truncated|length|CRC/);

  const extended = new Uint8Array(encoded.length + 1);
  extended.set(encoded);
  assert.throws(() => decodeSensRadioFrame(extended), /length mismatch/);
});
