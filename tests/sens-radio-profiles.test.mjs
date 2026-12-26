import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSensRadioRxEvidence,
  LAB_LOOPBACK_PROFILE,
  SensRadioLoopbackTransport,
  UA_AMATEUR_OPEN_PROFILE,
  UA_SRD_433_SIM_PROFILE,
  UA_SRD_868_SIM_PROFILE,
  assertSensRadioProfilePolicy
} from '../.test-build/src/lib/sens-radio/profiles.js';
import { decodeSensRadioFrame } from '../.test-build/src/lib/sens-radio/frame.js';

const payload = '001000101101';

function txAuthorizationFor(profile, overrides = {}) {
  const operatorAuthorizationRequired = overrides.evidence?.operatorAuthorizationRequired ?? true;
  const now = Date.now();
  const past = new Date(now - 60_000).toISOString();
  const future = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  const centerFrequencyHz = profile.centerFrequencyHz ?? 1_500_000;
  const bandwidthHz = profile.bandwidthHz ?? 3_000;
  const hardwareId = 'test-hardware';
  const antennaId = 'test-antenna';

  const evidence = {
    profileId: profile.id,
    jurisdiction: 'TEST-JURISDICTION',
    radioService: 'TEST-SERVICE',
    regulatoryClass: profile.regulatoryClass,
    authoritativeSource: 'TEST-AUTHORITATIVE-SOURCE',
    sourceRevision: 'TEST-REVISION-1',
    sourceDate: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
    sourceSha256: 'a'.repeat(64),
    frequencyRangeHz: {
      minimum: centerFrequencyHz - 1_000,
      maximum: centerFrequencyHz + 1_000
    },
    selectedCenterFrequencyHz: centerFrequencyHz,
    allowedEmissions: ['TEST-EMISSION'],
    allowedModulations: [profile.modulation],
    selectedBandwidthHz: bandwidthHz,
    maximumBandwidthHz: Math.max(50_000, bandwidthHz),
    maximumConductedPowerMw: 100,
    maximumEirpMw: 100,
    maximumErpMw: 100,
    maximumDutyCyclePercent: 1,
    allowedChannelAccessRules: ['TEST-DUTY-CYCLE'],
    encryptionPolicy: profile.encryptionPolicy,
    contentPolicy: 'TEST-CONTENT-POLICY',
    stationIdentificationPolicy: profile.callsignPolicy,
    operatorAuthorizationRequired,
    operatorAuthorizationReference: operatorAuthorizationRequired ? 'TEST-OPERATOR-AUTHORIZATION' : null,
    operatorAuthorizationValidUntil: operatorAuthorizationRequired ? future : null,
    adapterId: 'test-adapter',
    hardwareId,
    hardwareAssumptions: 'No RF hardware is connected in this test.',
    antennaId,
    antennaAssumptions: 'No antenna is connected in this test.',
    reviewedAt: past,
    reviewValidUntil: future,
    reviewStatus: 'human-reviewed'
  };
  const selection = {
    centerFrequencyHz,
    emission: 'TEST-EMISSION',
    modulation: profile.modulation,
    bandwidthHz,
    conductedPowerMw: 10,
    eirpMw: 10,
    erpMw: 10,
    dutyCyclePercent: 0.5,
    channelAccessRule: 'TEST-DUTY-CYCLE',
    stationIdentification: profile.callsignPolicy === 'required' ? 'TEST-CALLSIGN' : null,
    operatorAuthorizationReference: operatorAuthorizationRequired ? 'TEST-OPERATOR-AUTHORIZATION' : null,
    contentPolicy: 'TEST-CONTENT-POLICY',
    hardwareId,
    antennaId
  };
  const adapter = {
    adapterId: 'test-adapter',
    profileId: profile.id,
    hardwareId,
    antennaId,
    explicitProfileOptIn: true,
    optInReference: 'TEST-ADAPTER-OPT-IN',
    optedInAt: past
  };

  return {
    evidence: { ...evidence, ...overrides.evidence },
    selection: { ...selection, ...overrides.selection },
    adapter: { ...adapter, ...overrides.adapter }
  };
}

test('all shipped profiles remain TX-disabled and a candidate cannot opt itself into TX', () => {
  const shippedProfiles = [
    LAB_LOOPBACK_PROFILE,
    UA_SRD_433_SIM_PROFILE,
    UA_SRD_868_SIM_PROFILE,
    UA_AMATEUR_OPEN_PROFILE
  ];

  for (const profile of shippedProfiles) {
    assert.equal(profile.txEnabled, false, `shipped profile ${profile.id} must remain TX-disabled`);
  }

  const elevatedCandidate = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(elevatedCandidate, false, txAuthorizationFor(elevatedCandidate)),
    /is not operator-validated/
  );
});

test('different RF profile frequencies carry byte-identical SENS frames', () => {
  const evidence = [];
  const radio433 = new SensRadioLoopbackTransport(UA_SRD_433_SIM_PROFILE);
  const radio868 = new SensRadioLoopbackTransport(UA_SRD_868_SIM_PROFILE);
  radio433.subscribe((value) => evidence.push(value));
  radio868.subscribe((value) => evidence.push(value));

  const raw433 = radio433.send({ bits: payload, encrypted: false });
  const raw868 = radio868.send({ bits: payload, encrypted: false });

  assert.notEqual(UA_SRD_433_SIM_PROFILE.centerFrequencyHz, UA_SRD_868_SIM_PROFILE.centerFrequencyHz);
  assert.deepEqual(raw433, raw868);
  assert.equal(decodeSensRadioFrame(raw433).bits, payload);
  assert.equal(decodeSensRadioFrame(raw868).bits, payload);

  assert.deepEqual(
    evidence.map((item) => item.profileId),
    ['ua-srd-433-data-candidate', 'ua-srd-868-data-candidate']
  );
  assert.deepEqual(
    evidence.map((item) => item.centerFrequencyHz),
    [433_920_000, 868_300_000]
  );
  assert.deepEqual(evidence.map((item) => item.decoded.bits), [payload, payload]);
  assert.deepEqual(
    evidence.map((item) => item.observation.kind),
    ['raw-observation', 'raw-observation']
  );
  assert.deepEqual(
    evidence.map((item) => item.interpretation.status),
    ['INFERRED', 'INFERRED']
  );
  assert.equal(evidence[0].observation.acquisition.acquisitionSource, 'loopback');
  assert.equal(evidence[0].interpretation.sourceObservation, 'raw-observation');
});

test('invalid raw evidence remains preserved and explicitly unresolved', () => {
  const corrupted = Uint8Array.from([0x53, 0x45, 0x4e, 0x53, 0x01]);
  const evidence = createSensRadioRxEvidence(
    LAB_LOOPBACK_PROFILE,
    false,
    corrupted,
    '2026-10-04T00:00:00.000Z',
    'fixture-test',
    'test-build'
  );

  assert.deepEqual(evidence.rawFrame, corrupted);
  assert.deepEqual(evidence.observation.frame, corrupted);
  assert.equal(evidence.observation.acquisition.acquisitionSource, 'fixture-test');
  assert.equal(evidence.observation.acquisition.buildRevision, 'test-build');
  assert.equal(evidence.decoded, null);
  assert.equal(evidence.interpretation.kind, 'unresolved');
  assert.equal(evidence.interpretation.status, 'UNRESOLVED');
  assert.match(evidence.interpretation.reason, /truncated|length|CRC/i);
});

test('RF profile metadata does not enter decoded SENS identity', () => {
  const radio = new SensRadioLoopbackTransport(UA_SRD_433_SIM_PROFILE);
  const raw = radio.send({ bits: '000101', encrypted: false });
  const decoded = decodeSensRadioFrame(raw);

  assert.equal('profileId' in decoded, false);
  assert.equal('centerFrequencyHz' in decoded, false);
  assert.equal(decoded.bits, '000101');
});

test('amateur-open profile fails closed on encrypted payloads', () => {
  assert.throws(
    () => assertSensRadioProfilePolicy(UA_AMATEUR_OPEN_PROFILE, true),
    /forbids encrypted payloads/
  );
  assert.doesNotThrow(() => assertSensRadioProfilePolicy(UA_AMATEUR_OPEN_PROFILE, false));
});

test('candidate SRD profiles do not assume encrypted transport is lawful', () => {
  assert.throws(
    () => assertSensRadioProfilePolicy(UA_SRD_433_SIM_PROFILE, true),
    /requires legal validation/
  );

  const validated = {
    ...UA_SRD_433_SIM_PROFILE,
    status: 'operator-validated'
  };
  assert.doesNotThrow(() => assertSensRadioProfilePolicy(validated, true));
});

test('txEnabled=true alone cannot authorize a profile', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false),
    /requires current TX evidence and explicit hardware adapter opt-in/
  );
});

test('TX requires current reviewed evidence and an explicit matching adapter opt-in', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.doesNotThrow(() => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile)));

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      adapter: { explicitProfileOptIn: false }
    })),
    /has not explicitly opted in/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      adapter: { profileId: 'another-profile' }
    })),
    /has not explicitly opted in/
  );
});

test('missing, stale or unreviewed TX evidence fails closed', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { sourceSha256: '' }
    })),
    /source SHA-256 is missing or invalid/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { reviewStatus: 'pending' }
    })),
    /has not been human-reviewed/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { reviewValidUntil: '2000-01-01T00:00:00.000Z' }
    })),
    /reviewValidUntil must be a valid future date/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { operatorAuthorizationValidUntil: '2000-01-01T00:00:00.000Z' }
    })),
    /operatorAuthorizationValidUntil must be a valid future date/
  );
});

test('TX evidence is bound to the exact selected frequency, emission and modulation', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { selectedCenterFrequencyHz: 999_000_000 }
    })),
    /outside the validated range/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { emission: 'UNLISTED-EMISSION' }
    })),
    /selected emission is not explicitly allowed/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { modulation: 'UNLISTED-MODULATION' }
    })),
    /selected modulation is not explicitly allowed/
  );
});

test('TX power, bandwidth, duty cycle and channel access cannot exceed reviewed limits', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { conductedPowerMw: 101 }
    })),
    /conducted power is missing, invalid or exceeds/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { selectedBandwidthHz: 60_000 },
      selection: { bandwidthHz: 60_000 }
    })),
    /bandwidth is missing, mismatched or exceeds/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { dutyCyclePercent: 1.1 }
    })),
    /duty cycle is missing, invalid or exceeds/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { channelAccessRule: 'UNREVIEWED-CHANNEL-ACCESS' }
    })),
    /channel-access rule is not explicitly allowed/
  );
});

test('amateur-open TX rejects encryption and requires station identification', () => {
  const profile = {
    ...UA_AMATEUR_OPEN_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, true, txAuthorizationFor(profile)),
    /forbids encrypted payloads/
  );
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { stationIdentification: null }
    })),
    /station identification is required/
  );
});

test('lab loopback may exercise encrypted higher-layer payloads without RF', () => {
  assert.doesNotThrow(() => assertSensRadioProfilePolicy(LAB_LOOPBACK_PROFILE, true));
  const radio = new SensRadioLoopbackTransport(LAB_LOOPBACK_PROFILE);
  const raw = radio.send({ bits: payload, encrypted: true });
  assert.equal(decodeSensRadioFrame(raw).bits, payload);
});

test('operator authorization is tied to the selected document only when required', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { operatorAuthorizationReference: 'OTHER-OPERATOR-DOCUMENT' }
    })),
    /selected operator authorization does not match/
  );

  assert.doesNotThrow(() => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
    evidence: { operatorAuthorizationRequired: false },
    selection: { operatorAuthorizationReference: null }
  })));

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: { operatorAuthorizationRequired: false },
      selection: { operatorAuthorizationReference: 'PERSONAL-DOCUMENT-NOT-REQUIRED' }
    })),
    /unexpected operator authorization reference/
  );

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: {
        operatorAuthorizationRequired: false,
        operatorAuthorizationReference: 'STALE-PERSONAL-DOCUMENT'
      },
      selection: { operatorAuthorizationReference: null }
    })),
    /personal operator authorization evidence must be null/
  );

  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      evidence: {
        operatorAuthorizationRequired: true,
        operatorAuthorizationReference: null,
        operatorAuthorizationValidUntil: null
      },
      selection: { operatorAuthorizationReference: null }
    })),
    /operator authorization reference is missing/
  );
});

test('selected content policy must match the reviewed content boundary', () => {
  const profile = {
    ...UA_SRD_433_SIM_PROFILE,
    txEnabled: true,
    status: 'operator-validated'
  };
  assert.throws(
    () => assertSensRadioProfilePolicy(profile, false, txAuthorizationFor(profile, {
      selection: { contentPolicy: 'UNREVIEWED-CONTENT' }
    })),
    /selected content policy does not match/
  );
});
