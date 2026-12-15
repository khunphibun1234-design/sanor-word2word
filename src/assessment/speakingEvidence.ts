/**
 * Speaking evidence (spec §9.2, §13 SpeakingEvidence). Pure TypeScript.
 *
 * Three modes:
 *  - teacher_observation: the teacher watches the pair mission (scored later in the dashboard)
 *  - peer_check: the partner ticks a checklist and the learner confirms
 *  - optional_audio: a short recording with permission, kept on this device only
 *
 * Evidence is a record that speaking happened and how. It is NOT a score:
 * only a teacher's rubric entry is a speaking assessment.
 */
export const EVIDENCE_MODES = ['teacher_observation', 'peer_check', 'optional_audio'] as const;
export type EvidenceMode = (typeof EVIDENCE_MODES)[number];

export const CONSENT_STATUSES = ['not-required', 'granted', 'withdrawn'] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

/** Maximum recording length (Gate 01 default). */
export const MAX_RECORDING_SECONDS = 60;
export const MAX_EVIDENCE = 10;

/** Peer checklist: what the partner saw and heard. Observations, not a score. */
export const PEER_CHECKS = [
  { id: 'pc1', en: 'My partner ordered food and a drink in English.', th: 'คู่ของฉันสั่งอาหารและเครื่องดื่มเป็นภาษาอังกฤษ' },
  { id: 'pc2', en: 'My partner asked or answered about the price.', th: 'คู่ของฉันถามหรือตอบเรื่องราคา' },
  { id: 'pc3', en: 'My partner dealt with the sold-out food.', th: 'คู่ของฉันรับมือกับอาหารที่หมดได้' },
  { id: 'pc4', en: 'I understood most of what my partner said.', th: 'ฉันเข้าใจสิ่งที่คู่พูดเกือบทั้งหมด' },
] as const;
export type PeerCheckId = (typeof PEER_CHECKS)[number]['id'];
export const PEER_CHECK_IDS = PEER_CHECKS.map((c) => c.id) as PeerCheckId[];

export interface SpeakingEvidence {
  evidenceId: string;
  learnerId: string;
  sessionId: string;
  mode: EvidenceMode;
  consentStatus: ConsentStatus;
  /** "local:<evidenceId>" for a recording on this device; null otherwise. Never a URL. */
  localOrRemoteReference: string | null;
  durationSeconds: number | null;
  /** peer_check only. */
  peerChecks: PeerCheckId[];
  selfConfirmed: boolean;
  submittedAt: string;
  deletedAt: string | null;
}

export interface SpeakingState {
  /** The learner's choice about recording. 'refused' still completes everything (spec §20.3 scenario 9). */
  recordingConsent: 'not-asked' | 'granted' | 'refused';
  consentAt: string | null;
  evidence: SpeakingEvidence[];
  /** The learner allows their nickname to be shown to a teacher (on this device and in their file). */
  showNameToTeacher: boolean;
}
export const emptySpeaking = (): SpeakingState => ({ recordingConsent: 'not-asked', consentAt: null, evidence: [], showNameToTeacher: false });

export type EvidenceError = 'NOT_READY' | 'NO_SELF_CONFIRM' | 'TOO_FEW_CHECKS' | 'NO_CONSENT' | 'NOT_APPROVED' | 'NO_RECORDING' | 'TOO_LONG' | 'UNKNOWN_CHECK';
export const MIN_PEER_CHECKS = 2;

export interface EvidenceInput {
  mode: EvidenceMode;
  peerChecks?: readonly string[];
  selfConfirmed?: boolean;
  durationSeconds?: number | null;
}

/**
 * Check a new piece of evidence. `interactDone`: speaking evidence is about the
 * Lunch Mission, so it opens when Stage 6 is complete.
 */
export function checkEvidence(s: SpeakingState, interactDone: boolean, e: EvidenceInput): EvidenceError[] {
  if (!interactDone) return ['NOT_READY'];
  const errors: EvidenceError[] = [];
  if (e.mode === 'peer_check') {
    const checks = e.peerChecks ?? [];
    if (checks.some((c) => !(PEER_CHECK_IDS as string[]).includes(c))) errors.push('UNKNOWN_CHECK');
    if (new Set(checks.filter((c) => (PEER_CHECK_IDS as string[]).includes(c))).size < MIN_PEER_CHECKS) errors.push('TOO_FEW_CHECKS');
    if (!e.selfConfirmed) errors.push('NO_SELF_CONFIRM');
  }
  if (e.mode === 'optional_audio') {
    if (s.recordingConsent !== 'granted') errors.push('NO_CONSENT');
    if (!e.durationSeconds || e.durationSeconds <= 0) errors.push('NO_RECORDING');
    else if (e.durationSeconds > MAX_RECORDING_SECONDS) errors.push('TOO_LONG');
  }
  return errors;
}

export function addEvidence(s: SpeakingState, ids: { evidenceId: string; learnerId: string; sessionId: string }, e: EvidenceInput, at: string): SpeakingState {
  const ev: SpeakingEvidence = {
    ...ids,
    mode: e.mode,
    consentStatus: e.mode === 'optional_audio' ? 'granted' : 'not-required',
    localOrRemoteReference: e.mode === 'optional_audio' ? `local:${ids.evidenceId}` : null,
    durationSeconds: e.mode === 'optional_audio' ? Math.round(e.durationSeconds ?? 0) : null,
    peerChecks: e.mode === 'peer_check' ? PEER_CHECK_IDS.filter((c) => e.peerChecks?.includes(c)) : [],
    selfConfirmed: e.mode === 'peer_check' ? !!e.selfConfirmed : false,
    submittedAt: at,
    deletedAt: null,
  };
  // A new recording replaces the previous one (re-record): the old one is marked deleted.
  const evidence = e.mode === 'optional_audio' ? s.evidence.map((x) => (x.mode === 'optional_audio' && !x.deletedAt ? markDeleted(x, at) : x)) : s.evidence;
  return { ...s, evidence: [...evidence, ev].slice(-MAX_EVIDENCE) };
}

const markDeleted = (x: SpeakingEvidence, at: string): SpeakingEvidence => ({ ...x, deletedAt: at, localOrRemoteReference: null, consentStatus: x.mode === 'optional_audio' ? 'withdrawn' : x.consentStatus });

/** Delete one piece of evidence. Returns the local audio reference to remove, if any. */
export function deleteEvidence(s: SpeakingState, evidenceId: string, at: string): { state: SpeakingState; audioRef: string | null } {
  const ev = s.evidence.find((x) => x.evidenceId === evidenceId && !x.deletedAt);
  if (!ev) return { state: s, audioRef: null };
  return { state: { ...s, evidence: s.evidence.map((x) => (x === ev ? markDeleted(x, at) : x)) }, audioRef: ev.localOrRemoteReference };
}

/** Change the recording choice. Refusing (or withdrawing) deletes every recording; returns their references. */
export function setConsent(s: SpeakingState, choice: 'granted' | 'refused', at: string): { state: SpeakingState; audioRefs: string[] } {
  if (choice === 'granted') return { state: { ...s, recordingConsent: 'granted', consentAt: at }, audioRefs: [] };
  const refs = s.evidence.filter((x) => x.mode === 'optional_audio' && !x.deletedAt && x.localOrRemoteReference).map((x) => x.localOrRemoteReference!);
  const evidence = s.evidence.map((x) => (x.mode === 'optional_audio' && !x.deletedAt ? markDeleted(x, at) : x));
  return { state: { ...s, recordingConsent: 'refused', consentAt: at, evidence }, audioRefs: refs };
}

export const activeEvidence = (s: SpeakingState) => s.evidence.filter((x) => !x.deletedAt);
export const activeRecording = (s: SpeakingState) => activeEvidence(s).find((x) => x.mode === 'optional_audio') ?? null;

export type RecordingStatus = 'none' | 'on-device' | 'deleted';
export function recordingStatus(s: SpeakingState): RecordingStatus {
  if (activeRecording(s)) return 'on-device';
  return s.evidence.some((x) => x.mode === 'optional_audio') ? 'deleted' : 'none';
}
