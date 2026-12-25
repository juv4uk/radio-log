import assert from 'node:assert/strict';
import test from 'node:test';
import { QsoRepository, DEFAULT_PROFILE } from '../.test-build/src/lib/qso-store.js';
import { emptyQso } from '../.test-build/src/lib/qso.js';

const QSO_KEY = 'signal-radio-ide:qso:v1';
const PROFILE_KEY = 'signal-radio-ide:station-profile:v1';

const profile = {
  callsign: 'UR5ABC', operator: 'UR5ABC', gridSquare: 'KO50', defaultBand: '20M',
  defaultMode: 'FT8', defaultPower: '0.5', language: 'uk'
};

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    dump: (key) => map.get(key)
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

test('валідний JSON не тієї форми в ключі журналу падає в порожній список, а не валить екран', () => {
  for (const raw of ['{"unexpected":true}', 'null', '5', '"text"']) {
    withStorage({ [QSO_KEY]: raw }, () => {
      assert.deepEqual(new QsoRepository().list(), [], `форма ${raw}`);
    });
  }
});

test('сміття в масиві журналу ігнорується, справжні записи лишаються', () => {
  const good = { ...emptyQso(profile), id: 'ok', qsoDate: '20260305', timeOn: '1015' };
  withStorage({ [QSO_KEY]: JSON.stringify([null, 5, 'x', good]) }, () => {
    assert.deepEqual(new QsoRepository().list().map((row) => row.id), ['ok']);
  });
});

test('save() і list() тримають новіші записи першими й оновлюють запис за id', () => {
  withStorage({}, () => {
    const repo = new QsoRepository();
    const older = { ...emptyQso(profile), id: 'older', call: 'UR1AAA', qsoDate: '20260305', timeOn: '1015' };
    const newer = { ...emptyQso(profile), id: 'newer', call: 'UR2BBB', qsoDate: '20260306', timeOn: '0800' };
    repo.save(older);
    repo.save(newer);
    assert.deepEqual(repo.list().map((row) => row.id), ['newer', 'older']);
    repo.save({ ...older, call: 'UR9ZZZ' });
    const rows = repo.list();
    assert.equal(rows.length, 2);
    assert.equal(rows.find((row) => row.id === 'older').call, 'UR9ZZZ');
  });
});

test('remove() прибирає лише один запис, saveMany() зливає за id й береже невідомі поля', () => {
  withStorage({}, () => {
    const repo = new QsoRepository();
    repo.save({ ...emptyQso(profile), id: 'a' });
    repo.save({ ...emptyQso(profile), id: 'b' });
    repo.remove('a');
    assert.deepEqual(repo.list().map((row) => row.id), ['b']);
    repo.saveMany([
      { ...emptyQso(profile), id: 'b', extraFields: { MY_EXTRA: 'x' } },
      { ...emptyQso(profile), id: 'c', extraFields: { QSL_VIA: 'bureau' } }
    ]);
    const rows = repo.list();
    assert.equal(rows.length, 2);
    assert.equal(rows.find((row) => row.id === 'c').extraFields.QSL_VIA, 'bureau');
  });
});

test('loadProfile(): типові значення на порожньому й пошкодженому стані, масив у ключі профілю не валить', () => {
  withStorage({}, () => {
    assert.deepEqual(new QsoRepository().loadProfile(), DEFAULT_PROFILE);
  });
  withStorage({ [PROFILE_KEY]: 'not json' }, () => {
    assert.deepEqual(new QsoRepository().loadProfile(), DEFAULT_PROFILE);
  });
  withStorage({ [PROFILE_KEY]: '["an array"]' }, () => {
    assert.deepEqual(new QsoRepository().loadProfile(), DEFAULT_PROFILE);
  });
});

test('loadProfile(): міграція 100 Вт → 0.5 Вт і невідомі поля зберігаються', () => {
  withStorage({ [PROFILE_KEY]: JSON.stringify({ ...profile, defaultPower: '100', extraSetting: 'kept' }) }, () => {
    const loaded = new QsoRepository().loadProfile();
    assert.equal(loaded.defaultPower, DEFAULT_PROFILE.defaultPower);
    assert.equal(loaded.extraSetting, 'kept');
    assert.equal(loaded.callsign, 'UR5ABC');
  });
});

test('saveProfile() читається назад через loadProfile()', () => {
  withStorage({}, () => {
    const repo = new QsoRepository();
    repo.saveProfile({ ...profile, callsign: 'UR7CCC' });
    assert.equal(repo.loadProfile().callsign, 'UR7CCC');
  });
});

test('відкинуте не тієї форми не зникає після save(): лежить під ключем :corrupt', () => {
  for (const raw of ['{"unexpected":true}', '[5,"x"]']) {
    withStorage({ [QSO_KEY]: raw }, (storage) => {
      const repo = new QsoRepository();
      repo.save({ ...emptyQso(profile), id: 'new', qsoDate: '20260306', timeOn: '0800' });
      assert.equal(storage.dump(`${QSO_KEY}:corrupt`), raw, `форма ${raw}`);
      assert.deepEqual(repo.list().map((row) => row.id), ['new']);
    });
  }
  withStorage({ [PROFILE_KEY]: '[1]' }, (storage) => {
    new QsoRepository().loadProfile();
    assert.equal(storage.dump(`${PROFILE_KEY}:corrupt`), '[1]');
  });
});
