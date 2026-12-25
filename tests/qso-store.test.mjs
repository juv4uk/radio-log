import assert from 'node:assert/strict';
import test from 'node:test';
import { QsoRepository } from '../.test-build/src/lib/qso-store.js';

const QSO_KEY = 'signal-radio-ide:qso:v1';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    dump: () => Object.fromEntries(map),
  };
}

function withStorage(initial, run) {
  const previous = globalThis.localStorage;
  globalThis.localStorage = fakeStorage(initial);
  try {
    return run(globalThis.localStorage);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
}

const qso = {
  id: 'q1', callsign: 'UR5ABC', qsoDate: '20261225', timeOn: '1200', band: '20M',
  mode: 'FT8', rstSent: '-10', rstReceived: '-12',
};

test('пошкоджений журнал не валить відкриття: list() дає порожній список', () => {
  withStorage({ [QSO_KEY]: '{ not json' }, (storage) => {
    const repo = new QsoRepository();
    assert.deepEqual(repo.list(), []);
    assert.equal(storage.getItem(`${QSO_KEY}:corrupt`), '{ not json');
  });
});

test('наступний save() не стирає пошкоджений журнал', () => {
  withStorage({ [QSO_KEY]: '{ not json' }, (storage) => {
    const repo = new QsoRepository();
    repo.save(qso);
    assert.equal(storage.getItem(`${QSO_KEY}:corrupt`), '{ not json');
    assert.deepEqual(JSON.parse(storage.getItem(QSO_KEY)).map((r) => r.id), ['q1']);
  });
});

test('цілий журнал читається як раніше, без копії :corrupt', () => {
  withStorage({ [QSO_KEY]: JSON.stringify([qso]) }, (storage) => {
    const repo = new QsoRepository();
    assert.deepEqual(repo.list().map((r) => r.id), ['q1']);
    assert.equal(storage.getItem(`${QSO_KEY}:corrupt`), null);
  });
});
