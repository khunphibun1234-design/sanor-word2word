/**
 * School approval for recording on this device (Gate 08, option C).
 *
 * The teacher turns recording on in the Teacher Dashboard (behind the teacher
 * PIN) once the school's / guardians' procedure allows it. Only then does the
 * learner see the one-tap "Yes, I want to record". Without it, recording is
 * off and the other two ways to show speaking still work.
 *
 * Kept in its own small key so the learner's screen does not load the teacher
 * code. The learner's "Erase my data" does not touch it (it is a device
 * setting made by the teacher); the teacher's "Erase teacher data" removes it.
 */
export const RECORDING_APPROVAL_KEY = 'sanor-word2world:recording-approval';

export interface RecordingApproval {
  approvedAt: string;
  /** Random assessor id of the teacher who turned it on (T-XXXXXX). */
  assessorId: string;
}

interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const ASSESSOR_RE = /^T-[A-Z0-9]{6}$/;

export function readRecordingApproval(kv: KV | null): RecordingApproval | null {
  try {
    const text = kv?.getItem(RECORDING_APPROVAL_KEY);
    if (!text) return null;
    const v: unknown = JSON.parse(text);
    if (typeof v !== 'object' || v === null) return null;
    const { approvedAt, assessorId } = v as Record<string, unknown>;
    if (typeof approvedAt !== 'string' || Number.isNaN(Date.parse(approvedAt))) return null;
    if (typeof assessorId !== 'string' || !ASSESSOR_RE.test(assessorId)) return null;
    return { approvedAt, assessorId };
  } catch {
    return null;
  }
}

export function writeRecordingApproval(kv: KV | null, approval: RecordingApproval | null): void {
  try {
    if (approval) kv?.setItem(RECORDING_APPROVAL_KEY, JSON.stringify(approval));
    else kv?.removeItem(RECORDING_APPROVAL_KEY);
  } catch {
    /* storage unavailable: recording simply stays off */
  }
}
