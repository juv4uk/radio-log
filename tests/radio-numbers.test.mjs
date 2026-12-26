import assert from 'node:assert/strict';
import test from 'node:test';
import { qsoToRuleContext } from '../.test-build/src/lib/radio-rules.js';

function contextWithPower(txPower) {
  return qsoToRuleContext({
    call: 'UR1AAA', band: '20M', mode: 'CW', txPower, rstSent: '599', rstRcvd: '599'
  });
}

test('від\'ємна потужність — недійсне значення й дає 0 мВт, а не від\'ємне число', () => {
  assert.equal(contextWithPower('-5').txPowerMw, 0);
  assert.equal(contextWithPower('-0.5').txPowerMw, 0);
});

test('нульова й додатна потужність рахуються як раніше', () => {
  assert.equal(contextWithPower('0').txPowerMw, 0);
  assert.equal(contextWithPower('0.5').txPowerMw, 500);
  assert.equal(contextWithPower('0,5').txPowerMw, 500);
  assert.equal(contextWithPower('100').txPowerMw, 100000);
});

test('порожнє й нечислове значення дають 0 мВт', () => {
  assert.equal(contextWithPower('').txPowerMw, 0);
  assert.equal(contextWithPower('abc').txPowerMw, 0);
});

test('хвіст після числа, друга кома, експонента й шістнадцяткове — недійсні, а не число', () => {
  assert.equal(contextWithPower('9abc').txPowerMw, 0);
  assert.equal(contextWithPower('5 W').txPowerMw, 0);
  assert.equal(contextWithPower('5,5,5').txPowerMw, 0);
  assert.equal(contextWithPower('1e3').txPowerMw, 0);
  assert.equal(contextWithPower('0x10').txPowerMw, 0);
});

test('переповнення в міліватах: скінченні вати не стають нескінченними мВт', () => {
  assert.equal(contextWithPower('1' + '0'.repeat(306)).txPowerMw, 0);
  assert.equal(contextWithPower('1' + '0'.repeat(305)).txPowerMw, 1e308);
});

import { parseAdif } from '../.test-build/src/lib/adif.js';

const profile = {
  callsign: 'UR5ABC', operator: 'UR5ABC', gridSquare: 'KO50', defaultBand: '20M',
  defaultMode: 'FT8', defaultPower: '0.5', language: 'uk'
};

test('довжина поля ADIF лише з цифр: «3abc» і «1e2» — хибні, не 3 і не 1', () => {
  assert.throws(() => parseAdif('<CALL:3abc>UR1<EOR>', profile), /Invalid length/);
  assert.throws(() => parseAdif('<CALL:1e2>UR1<EOR>', profile), /Invalid length/);
  assert.throws(() => parseAdif('<CALL:3x>UR1<EOR>', profile), /Invalid length/);
});

test('звичайна довжина ADIF читається як раніше', () => {
  const rows = parseAdif('<CALL:6>UR1AAA<EOR>', profile);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].call, 'UR1AAA');
});

import { exportAdif } from '../.test-build/src/lib/adif.js';
import { emptyQso } from '../.test-build/src/lib/qso.js';

test('експорт ADIF не падає на старому записі без extraFields', () => {
  const legacy = {
    id: 'x', call: 'UR1AAA', qsoDate: '20260305', timeOn: '1015', band: '20M', mode: 'CW',
    rstSent: '599', rstRcvd: '599', name: '', qth: '', gridSquare: '', comment: '',
    stationCallsign: '', operator: '', myGridSquare: '', txPower: '5', createdAt: '', updatedAt: ''
  };
  const text = exportAdif([legacy]);
  assert.match(text, /<CALL:6>UR1AAA/);
  assert.match(text, /<EOR>/);
});

test('невідомі поля з extraFields і далі пишуться в ADIF', () => {
  const row = {
    id: 'y', call: 'UR1AAA', qsoDate: '20260305', timeOn: '1015', band: '20M', mode: 'CW',
    rstSent: '599', rstRcvd: '599', name: '', qth: '', gridSquare: '', comment: '',
    stationCallsign: '', operator: '', myGridSquare: '', txPower: '5', createdAt: '', updatedAt: '',
    extraFields: { QSL_VIA: 'bureau' }
  };
  assert.match(exportAdif([row]), /<QSL_VIA:6>bureau/);
});

import { QsoRepository } from '../.test-build/src/lib/qso-store.js';

test('переповнене сховище: save() кидає помилку, яку ловить екран, а старий журнал не губиться', () => {
  const stored = new Map();
  const good = { getItem: (k) => (stored.has(k) ? stored.get(k) : null), setItem: (k, v) => { stored.set(k, String(v)); }, removeItem: (k) => { stored.delete(k); } };
  const previous = globalThis.localStorage;
  globalThis.localStorage = good;
  try {
    const repo = new QsoRepository();
    repo.save({ ...emptyQso(profile), id: 'keep', qsoDate: '20260305', timeOn: '1015' });
    globalThis.localStorage = {
      getItem: good.getItem,
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: good.removeItem
    };
    assert.throws(() => repo.save({ ...emptyQso(profile), id: 'new' }), /QuotaExceededError/);
    assert.deepEqual(repo.list().map((r) => r.id), ['keep']);
  } finally {
    globalThis.localStorage = previous;
  }
});
