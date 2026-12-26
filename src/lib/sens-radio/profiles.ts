import { decodeSensRadioFrame, encodeSensRadioFrame, type SensRadioFrame } from './frame.js';

export type SensRadioRegulatoryClass = 'lab' | 'srd-candidate' | 'amateur';
export type SensRadioEncryptionPolicy = 'allowed' | 'forbidden' | 'requires-legal-validation';
export type SensRadioCallsignPolicy = 'none' | 'required';

export interface SensRadioTxEvidence {
  readonly profileId: string;
  readonly jurisdiction: string;
  readonly radioService: string;
  readonly regulatoryClass: SensRadioRegulatoryClass;
  readonly authoritativeSource: string;
  readonly sourceRevision: string;
  readonly sourceDate: string;
  readonly sourceSha256: string;
  readonly frequencyRangeHz: {
    readonly minimum: number;
    readonly maximum: number;
  };
  readonly selectedCenterFrequencyHz: number;
  readonly allowedEmissions: readonly string[];
  readonly allowedModulations: readonly string[];
  readonly selectedBandwidthHz: number;
  readonly maximumBandwidthHz: number;
  readonly maximumConductedPowerMw: number;
  readonly maximumEirpMw: number;
  readonly maximumErpMw: number;
  readonly maximumDutyCyclePercent: number;
  readonly allowedChannelAccessRules: readonly string[];
  readonly encryptionPolicy: SensRadioEncryptionPolicy;
  readonly contentPolicy: string;
  readonly stationIdentificationPolicy: SensRadioCallsignPolicy;
  readonly operatorAuthorizationRequired: boolean;
  readonly operatorAuthorizationReference: string | null;
  readonly operatorAuthorizationValidUntil: string | null;
  readonly adapterId: string;
  readonly hardwareId: string;
  readonly hardwareAssumptions: string;
  readonly antennaId: string;
  readonly antennaAssumptions: string;
  readonly reviewedAt: string;
  readonly reviewValidUntil: string;
  readonly reviewStatus: 'human-reviewed' | 'pending' | 'rejected';
}

export interface SensRadioTxSelection {
  readonly centerFrequencyHz: number;
  readonly emission: string;
  readonly modulation: string;
  readonly bandwidthHz: number;
  readonly conductedPowerMw: number;
  readonly eirpMw: number;
  readonly erpMw: number;
  readonly dutyCyclePercent: number;
  readonly channelAccessRule: string;
  readonly stationIdentification: string | null;
  readonly operatorAuthorizationReference: string | null;
  readonly contentPolicy: string;
  readonly hardwareId: string;
  readonly antennaId: string;
}

export interface SensRadioAdapterTxOptIn {
  readonly adapterId: string;
  readonly profileId: string;
  readonly hardwareId: string;
  readonly antennaId: string;
  readonly explicitProfileOptIn: boolean;
  readonly optInReference: string;
  readonly optedInAt: string;
}

export interface SensRadioTxAuthorizationContext {
  readonly evidence: SensRadioTxEvidence;
  readonly selection: SensRadioTxSelection;
  readonly adapter: SensRadioAdapterTxOptIn;
}

export interface SensRadioProfile {
  readonly id: string;
  readonly regulatoryClass: SensRadioRegulatoryClass;
  /** null means no RF or a frequency selected/validated outside this module. */
  readonly centerFrequencyHz: number | null;
  readonly bandwidthHz: number | null;
  readonly modulation: string;
  /** False for every profile in the current no-RF foundation. */
  readonly txEnabled: boolean;
  readonly encryptionPolicy: SensRadioEncryptionPolicy;
  readonly callsignPolicy: SensRadioCallsignPolicy;
  readonly status: 'lab' | 'candidate' | 'operator-validated';
}

export interface SensRadioSendRequest {
  /** Canonical SENS bit payload. */
  readonly bits: string;
  /** True only when a higher layer already encrypted the payload. */
  readonly encrypted: boolean;
}

export interface SensRadioAcquisitionContext {
  readonly profileId: string;
  readonly centerFrequencyHz: number | null;
  readonly bandwidthHz: number | null;
  readonly modulation: string;
  readonly capturedAt: string;
  readonly acquisitionSource: string;
  readonly buildRevision: string;
}

export interface SensRadioRawObservation {
  readonly kind: 'raw-observation';
  readonly frame: Uint8Array;
  readonly acquisition: SensRadioAcquisitionContext;
}

export interface SensRadioInterpretation {
  readonly kind: 'inferred-event' | 'unresolved';
  readonly status: 'INFERRED' | 'UNRESOLVED';
  readonly decoded: SensRadioFrame | null;
  readonly sourceObservation: 'raw-observation';
  readonly reason?: string;
}

export interface SensRadioRxEvidence {
  readonly profileId: string;
  readonly centerFrequencyHz: number | null;
  readonly receivedAt: string;
  readonly encrypted: boolean;
  readonly rawFrame: Uint8Array;
  readonly decoded: SensRadioFrame | null;
  readonly observation: SensRadioRawObservation;
  readonly interpretation: SensRadioInterpretation;
}

export const LAB_LOOPBACK_PROFILE: SensRadioProfile = {
  id: 'lab-loopback',
  regulatoryClass: 'lab',
  centerFrequencyHz: null,
  bandwidthHz: null,
  modulation: 'loopback',
  txEnabled: false,
  encryptionPolicy: 'allowed',
  callsignPolicy: 'none',
  status: 'lab'
};

/**
 * Candidate mechanism descriptors only. They deliberately do not authorize TX.
 * Current spectrum/service conditions must be validated outside SENS semantics.
 */
export const UA_SRD_433_SIM_PROFILE: SensRadioProfile = {
  id: 'ua-srd-433-data-candidate',
  regulatoryClass: 'srd-candidate',
  centerFrequencyHz: 433_920_000,
  bandwidthHz: 25_000,
  modulation: 'external-modem',
  txEnabled: false,
  encryptionPolicy: 'requires-legal-validation',
  callsignPolicy: 'none',
  status: 'candidate'
};

export const UA_SRD_868_SIM_PROFILE: SensRadioProfile = {
  id: 'ua-srd-868-data-candidate',
  regulatoryClass: 'srd-candidate',
  centerFrequencyHz: 868_300_000,
  bandwidthHz: 25_000,
  modulation: 'external-modem',
  txEnabled: false,
  encryptionPolicy: 'requires-legal-validation',
  callsignPolicy: 'none',
  status: 'candidate'
};

export const UA_AMATEUR_OPEN_PROFILE: SensRadioProfile = {
  id: 'ua-amateur-open',
  regulatoryClass: 'amateur',
  centerFrequencyHz: null,
  bandwidthHz: null,
  modulation: 'operator-selected-open-data',
  txEnabled: false,
  encryptionPolicy: 'forbidden',
  callsignPolicy: 'required',
  status: 'candidate'
};

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function requirePastOrPresentDate(value: unknown, label: string, now: number): void {
  if (!hasText(value)) throw new Error(`TX evidence ${label} is required`);
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp > now) {
    throw new Error(`TX evidence ${label} must be a valid date no later than now`);
  }
}

function requireFutureDate(value: unknown, label: string, now: number): void {
  if (!hasText(value)) throw new Error(`TX evidence ${label} is required`);
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp <= now) {
    throw new Error(`TX evidence ${label} must be a valid future date`);
  }
}

/**
 * This is a structural, fail-closed gate, not a legal determination.
 * It checks that current human-reviewed evidence and an explicit adapter
 * opt-in match the exact profile and selected operating parameters.
 */
export function assertSensRadioTxAuthorization(
  profile: SensRadioProfile,
  encrypted: boolean,
  authorization: SensRadioTxAuthorizationContext
): void {
  const fail = (reason: string): never => {
    throw new Error(`profile ${profile.id} TX authorization rejected: ${reason}`);
  };
  const now = Date.now();
  const evidence = authorization?.evidence;
  const selection = authorization?.selection;
  const adapter = authorization?.adapter;

  if (!profile.txEnabled) fail('profile TX is disabled');
  if (profile.status !== 'operator-validated') fail('profile is not operator-validated');
  if (!evidence || !selection || !adapter) fail('evidence, selection and adapter opt-in are required');

  if (evidence.profileId !== profile.id) fail('evidence belongs to a different profile');
  if (evidence.regulatoryClass !== profile.regulatoryClass) fail('regulatory class does not match the profile');
  if (evidence.encryptionPolicy !== profile.encryptionPolicy) fail('encryption policy does not match the profile');
  if (evidence.stationIdentificationPolicy !== profile.callsignPolicy) {
    fail('station-identification policy does not match the profile');
  }

  for (const [value, label] of [
    [evidence.jurisdiction, 'jurisdiction'],
    [evidence.radioService, 'radio service'],
    [evidence.authoritativeSource, 'authoritative source'],
    [evidence.sourceRevision, 'source revision'],
    [evidence.contentPolicy, 'content policy'],
    [evidence.adapterId, 'adapter ID'],
    [evidence.hardwareId, 'hardware ID'],
    [evidence.hardwareAssumptions, 'hardware assumptions'],
    [evidence.antennaId, 'antenna ID'],
    [evidence.antennaAssumptions, 'antenna assumptions']
  ] as const) {
    if (!hasText(value)) fail(`${label} is missing`);
  }

  if (!/^[a-f0-9]{64}$/i.test(evidence.sourceSha256)) fail('source SHA-256 is missing or invalid');
  requirePastOrPresentDate(evidence.sourceDate, 'source date', now);
  requirePastOrPresentDate(evidence.reviewedAt, 'reviewedAt', now);
  requireFutureDate(evidence.reviewValidUntil, 'reviewValidUntil', now);
  if (evidence.reviewStatus !== 'human-reviewed') fail('evidence has not been human-reviewed');
  if (typeof evidence.operatorAuthorizationRequired !== 'boolean') {
    fail('operator-authorization requirement must be explicitly classified');
  }
  if (evidence.operatorAuthorizationRequired) {
    if (!hasText(evidence.operatorAuthorizationReference)) {
      fail('operator authorization reference is missing');
    }
    requireFutureDate(evidence.operatorAuthorizationValidUntil, 'operatorAuthorizationValidUntil', now);
  } else if (
    evidence.operatorAuthorizationReference !== null ||
    evidence.operatorAuthorizationValidUntil !== null
  ) {
    fail('personal operator authorization evidence must be null when not required');
  }

  if (
    !evidence.frequencyRangeHz ||
    !finiteNumber(evidence.frequencyRangeHz.minimum) ||
    !finiteNumber(evidence.frequencyRangeHz.maximum) ||
    evidence.frequencyRangeHz.minimum <= 0 ||
    evidence.frequencyRangeHz.maximum < evidence.frequencyRangeHz.minimum
  ) {
    fail('validated frequency range is missing or invalid');
  }
  if (
    !finiteNumber(evidence.selectedCenterFrequencyHz) ||
    evidence.selectedCenterFrequencyHz < evidence.frequencyRangeHz.minimum ||
    evidence.selectedCenterFrequencyHz > evidence.frequencyRangeHz.maximum
  ) {
    fail('selected center frequency is outside the validated range');
  }
  if (
    !finiteNumber(selection.centerFrequencyHz) ||
    selection.centerFrequencyHz !== evidence.selectedCenterFrequencyHz
  ) {
    fail('selected center frequency does not match the reviewed evidence');
  }
  if (
    profile.centerFrequencyHz !== null &&
    selection.centerFrequencyHz !== profile.centerFrequencyHz
  ) {
    fail('selected center frequency does not match the profile');
  }

  if (
    !Array.isArray(evidence.allowedEmissions) ||
    evidence.allowedEmissions.length === 0 ||
    !hasText(selection.emission) ||
    !evidence.allowedEmissions.includes(selection.emission)
  ) {
    fail('selected emission is not explicitly allowed');
  }
  if (
    !Array.isArray(evidence.allowedModulations) ||
    evidence.allowedModulations.length === 0 ||
    !hasText(selection.modulation) ||
    !evidence.allowedModulations.includes(selection.modulation) ||
    selection.modulation !== profile.modulation
  ) {
    fail('selected modulation is not explicitly allowed for this profile');
  }
  if (
    !finiteNumber(evidence.selectedBandwidthHz) ||
    !finiteNumber(evidence.maximumBandwidthHz) ||
    evidence.selectedBandwidthHz <= 0 ||
    evidence.maximumBandwidthHz <= 0 ||
    evidence.selectedBandwidthHz > evidence.maximumBandwidthHz ||
    !finiteNumber(selection.bandwidthHz) ||
    selection.bandwidthHz !== evidence.selectedBandwidthHz
  ) {
    fail('selected bandwidth is missing, mismatched or exceeds the validated maximum');
  }
  if (profile.bandwidthHz !== null && selection.bandwidthHz !== profile.bandwidthHz) {
    fail('selected bandwidth does not match the profile');
  }

  const powerLimits = [
    [selection.conductedPowerMw, evidence.maximumConductedPowerMw, 'conducted power'],
    [selection.eirpMw, evidence.maximumEirpMw, 'EIRP'],
    [selection.erpMw, evidence.maximumErpMw, 'ERP']
  ] as const;
  for (const [selected, maximum, label] of powerLimits) {
    if (!finiteNumber(maximum) || maximum <= 0 || !finiteNumber(selected) || selected <= 0 || selected > maximum) {
      fail(`${label} is missing, invalid or exceeds the reviewed limit`);
    }
  }

  if (
    !finiteNumber(evidence.maximumDutyCyclePercent) ||
    evidence.maximumDutyCyclePercent < 0 ||
    evidence.maximumDutyCyclePercent > 100 ||
    !finiteNumber(selection.dutyCyclePercent) ||
    selection.dutyCyclePercent < 0 ||
    selection.dutyCyclePercent > evidence.maximumDutyCyclePercent
  ) {
    fail('duty cycle is missing, invalid or exceeds the reviewed limit');
  }
  if (
    !Array.isArray(evidence.allowedChannelAccessRules) ||
    evidence.allowedChannelAccessRules.length === 0 ||
    !hasText(selection.channelAccessRule) ||
    !evidence.allowedChannelAccessRules.includes(selection.channelAccessRule)
  ) {
    fail('selected channel-access rule is not explicitly allowed');
  }

  if (selection.contentPolicy !== evidence.contentPolicy) {
    fail('selected content policy does not match the reviewed evidence');
  }
  if (encrypted && profile.encryptionPolicy === 'forbidden') {
    fail('encrypted payloads are forbidden by the profile');
  }
  if (evidence.operatorAuthorizationRequired) {
    if (
      !hasText(selection.operatorAuthorizationReference) ||
      selection.operatorAuthorizationReference !== evidence.operatorAuthorizationReference
    ) {
      fail('selected operator authorization does not match the reviewed evidence');
    }
  } else if (selection.operatorAuthorizationReference !== null) {
    fail('unexpected operator authorization reference for this profile');
  }

  if (
    adapter.explicitProfileOptIn !== true ||
    !hasText(adapter.adapterId) ||
    !hasText(adapter.optInReference) ||
    adapter.profileId !== profile.id ||
    adapter.adapterId !== evidence.adapterId ||
    adapter.hardwareId !== evidence.hardwareId ||
    adapter.antennaId !== evidence.antennaId ||
    selection.hardwareId !== evidence.hardwareId ||
    selection.antennaId !== evidence.antennaId
  ) {
    fail('hardware adapter has not explicitly opted into this exact profile and configuration');
  }
  requirePastOrPresentDate(adapter.optedInAt, 'adapter opt-in date', now);

  if (
    profile.callsignPolicy === 'required' &&
    !hasText(selection.stationIdentification)
  ) {
    fail('station identification is required by the profile');
  }
}

/**
 * Policy check for the no-RF loopback path and future TX adapters.
 * A true txEnabled flag alone is never authorization to transmit.
 */
export function assertSensRadioProfilePolicy(
  profile: SensRadioProfile,
  encrypted: boolean,
  txAuthorization?: SensRadioTxAuthorizationContext
): void {
  if (encrypted && profile.encryptionPolicy === 'forbidden') {
    throw new Error(`profile ${profile.id} forbids encrypted payloads`);
  }
  if (
    encrypted &&
    profile.encryptionPolicy === 'requires-legal-validation' &&
    profile.status !== 'operator-validated'
  ) {
    throw new Error(`profile ${profile.id} requires legal validation before encrypted transport`);
  }
  if (profile.txEnabled) {
    if (!txAuthorization) {
      throw new Error(
        `profile ${profile.id} requires current TX evidence and explicit hardware adapter opt-in`
      );
    }
    assertSensRadioTxAuthorization(profile, encrypted, txAuthorization);
  } else if (txAuthorization) {
    throw new Error(`profile ${profile.id} has TX disabled; TX authorization cannot be attached`);
  }
}

export function createSensRadioRxEvidence(
  profile: SensRadioProfile,
  encrypted: boolean,
  rawFrame: Uint8Array,
  receivedAt = new Date().toISOString(),
  acquisitionSource = 'unknown',
  buildRevision = 'unknown'
): SensRadioRxEvidence {
  const capturedFrame = rawFrame.slice();
  const acquisition: SensRadioAcquisitionContext = {
    profileId: profile.id,
    centerFrequencyHz: profile.centerFrequencyHz,
    bandwidthHz: profile.bandwidthHz,
    modulation: profile.modulation,
    capturedAt: receivedAt,
    acquisitionSource,
    buildRevision
  };
  const observation: SensRadioRawObservation = {
    kind: 'raw-observation',
    frame: capturedFrame,
    acquisition
  };
  try {
    const decoded = decodeSensRadioFrame(capturedFrame);
    return {
      profileId: profile.id,
      centerFrequencyHz: profile.centerFrequencyHz,
      receivedAt,
      encrypted,
      rawFrame: capturedFrame,
      decoded,
      observation,
      interpretation: {
        kind: 'inferred-event',
        status: 'INFERRED',
        decoded,
        sourceObservation: 'raw-observation'
      }
    };
  } catch (error) {
    return {
      profileId: profile.id,
      centerFrequencyHz: profile.centerFrequencyHz,
      receivedAt,
      encrypted,
      rawFrame: capturedFrame,
      decoded: null,
      observation,
      interpretation: {
        kind: 'unresolved',
        status: 'UNRESOLVED',
        decoded: null,
        sourceObservation: 'raw-observation',
        reason: error instanceof Error ? error.message : String(error)
      }
    };
  }
}

export type SensRadioEvidenceHandler = (evidence: SensRadioRxEvidence) => void;

/**
 * Reference transport only: no RF. The profile affects policy/provenance, never
 * encoded SENS frame bytes.
 */
export class SensRadioLoopbackTransport {
  private readonly handlers = new Set<SensRadioEvidenceHandler>();

  constructor(readonly profile: SensRadioProfile) {}

  subscribe(handler: SensRadioEvidenceHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  send(request: SensRadioSendRequest): Uint8Array {
    assertSensRadioProfilePolicy(this.profile, request.encrypted);
    const rawFrame = encodeSensRadioFrame(request.bits);
    const evidence = createSensRadioRxEvidence(
      this.profile,
      request.encrypted,
      rawFrame,
      new Date().toISOString(),
      'loopback',
      'runtime'
    );
    for (const handler of this.handlers) handler(evidence);
    return rawFrame;
  }
}
