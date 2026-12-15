import { describe, expect, it } from 'vitest';
import { checkScores, CRITERION, meetsCriterion, RUBRIC, RUBRIC_DIMENSIONS, RUBRIC_MAX, totalOf, type RubricScores } from '../../src/assessment/rubric';
import * as S from '../../src/assessment/speakingEvidence';
import { initialRecorder, recorderStep, timerText, type RecorderState } from '../../src/assessment/recorderMachine';

const ids = (n: number) => ({ evidenceId: `00000000-0000-4000-8000-00000000000${n}`, learnerId: '6f1c2a54-3b0e-4f5e-9c8a-1d2e3f4a5b6c', sessionId: '0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b' });
const AT = '2026-12-15T03:00:00.000Z';
const sc = (p: number, v: number, i: number, t: number) => ({ pronunciation: p, vocabulary: v, interaction: i, taskAchievement: t }) as RubricScores;

describe('speaking rubric (spec §9.4)', () => {
  it('has four dimensions, each with four observable descriptors, total 16', () => {
    expect(RUBRIC.map((d) => d.id)).toEqual([...RUBRIC_DIMENSIONS]);
    expect(RUBRIC_DIMENSIONS).toEqual(['pronunciation', 'vocabulary', 'interaction', 'taskAchievement']);
    for (const d of RUBRIC) expect(d.levels.every((l) => l.length > 10)).toBe(true);
    expect(RUBRIC_MAX).toBe(16);
    expect(totalOf(sc(4, 4, 4, 4))).toBe(16);
    expect(totalOf(sc(1, 1, 1, 1))).toBe(4);
  });
  it('needs all four scores, each 1–4', () => {
    expect(checkScores({ pronunciation: 3, vocabulary: 3, interaction: 3 })).toEqual(['INCOMPLETE']);
    expect(checkScores({ pronunciation: 3, vocabulary: 5, interaction: 3, taskAchievement: 3 })).toEqual(['OUT_OF_RANGE']);
    expect(checkScores({ pronunciation: 0, vocabulary: 3, interaction: 3, taskAchievement: 3 })).toEqual(['OUT_OF_RANGE']);
    expect(checkScores({ pronunciation: 2.5, vocabulary: 3, interaction: 3, taskAchievement: 3 })).toEqual(['OUT_OF_RANGE']);
    expect(checkScores(sc(1, 2, 3, 4))).toEqual([]);
  });
  it('lesson criterion: ≥ 11/16 with Interaction and Task Achievement each ≥ 2', () => {
    expect(CRITERION).toEqual({ minTotal: 11, minInteraction: 2, minTaskAchievement: 2 });
    expect(meetsCriterion(sc(3, 3, 3, 2))).toBe(true); // 11
    expect(meetsCriterion(sc(3, 3, 2, 2))).toBe(false); // 10
    expect(meetsCriterion(sc(4, 4, 1, 4))).toBe(false); // 13, but Interaction 1
    expect(meetsCriterion(sc(4, 4, 4, 1))).toBe(false); // 13, but Task 1
  });
});

describe('speaking evidence (spec §9.2)', () => {
  const s0 = S.emptySpeaking();
  it('opens only after the Lunch Mission (Interact)', () => {
    expect(S.checkEvidence(s0, false, { mode: 'teacher_observation' })).toEqual(['NOT_READY']);
    expect(S.checkEvidence(s0, true, { mode: 'teacher_observation' })).toEqual([]);
  });
  it('peer check: at least two known checklist items and the learner’s own confirmation', () => {
    expect(S.checkEvidence(s0, true, { mode: 'peer_check', peerChecks: ['pc1'], selfConfirmed: true })).toEqual(['TOO_FEW_CHECKS']);
    expect(S.checkEvidence(s0, true, { mode: 'peer_check', peerChecks: ['pc1', 'pc1'], selfConfirmed: true })).toEqual(['TOO_FEW_CHECKS']);
    expect(S.checkEvidence(s0, true, { mode: 'peer_check', peerChecks: ['pc1', 'pc2'], selfConfirmed: false })).toEqual(['NO_SELF_CONFIRM']);
    expect(S.checkEvidence(s0, true, { mode: 'peer_check', peerChecks: ['pc1', 'zz'], selfConfirmed: true })).toEqual(['UNKNOWN_CHECK', 'TOO_FEW_CHECKS']);
    expect(S.checkEvidence(s0, true, { mode: 'peer_check', peerChecks: ['pc1', 'pc3'], selfConfirmed: true })).toEqual([]);
  });
  it('recording needs the learner’s permission, a recording, and at most 60 seconds', () => {
    expect(S.checkEvidence(s0, true, { mode: 'optional_audio', durationSeconds: 10 })).toEqual(['NO_CONSENT']);
    const ok = S.setConsent(s0, 'granted', AT).state;
    expect(S.checkEvidence(ok, true, { mode: 'optional_audio', durationSeconds: 0 })).toEqual(['NO_RECORDING']);
    expect(S.checkEvidence(ok, true, { mode: 'optional_audio', durationSeconds: 61 })).toEqual(['TOO_LONG']);
    expect(S.checkEvidence(ok, true, { mode: 'optional_audio', durationSeconds: 60 })).toEqual([]);
    expect(S.MAX_RECORDING_SECONDS).toBe(60);
  });
  it('a recording is referenced on this device only; re-recording replaces the previous one', () => {
    let s = S.setConsent(s0, 'granted', AT).state;
    s = S.addEvidence(s, ids(1), { mode: 'optional_audio', durationSeconds: 12 }, AT);
    expect(s.evidence[0]).toMatchObject({ mode: 'optional_audio', consentStatus: 'granted', localOrRemoteReference: `local:${ids(1).evidenceId}`, durationSeconds: 12, deletedAt: null });
    s = S.addEvidence(s, ids(2), { mode: 'optional_audio', durationSeconds: 20 }, AT);
    expect(s.evidence[0]).toMatchObject({ deletedAt: AT, localOrRemoteReference: null, consentStatus: 'withdrawn' });
    expect(S.activeRecording(s)?.evidenceId).toBe(ids(2).evidenceId);
    expect(S.recordingStatus(s)).toBe('on-device');
  });
  it('delete returns the audio reference to remove; refusing permission deletes every recording', () => {
    let s = S.setConsent(s0, 'granted', AT).state;
    s = S.addEvidence(s, ids(1), { mode: 'optional_audio', durationSeconds: 12 }, AT);
    s = S.addEvidence(s, ids(2), { mode: 'teacher_observation' }, AT);
    const d = S.deleteEvidence(s, ids(1).evidenceId, AT);
    expect(d.audioRef).toBe(`local:${ids(1).evidenceId}`);
    expect(S.recordingStatus(d.state)).toBe('deleted');
    expect(S.deleteEvidence(d.state, ids(1).evidenceId, AT).state).toBe(d.state); // already deleted: no change

    s = S.addEvidence(S.setConsent(s0, 'granted', AT).state, ids(3), { mode: 'optional_audio', durationSeconds: 5 }, AT);
    const r = S.setConsent(s, 'refused', AT);
    expect(r.audioRefs).toEqual([`local:${ids(3).evidenceId}`]);
    expect(r.state.recordingConsent).toBe('refused');
    expect(S.activeRecording(r.state)).toBeNull();
    // The non-recording routes stay open after refusing (spec §20.3 scenario 9).
    expect(S.checkEvidence(r.state, true, { mode: 'teacher_observation' })).toEqual([]);
    expect(S.checkEvidence(r.state, true, { mode: 'peer_check', peerChecks: ['pc1', 'pc2'], selfConfirmed: true })).toEqual([]);
  });
});

describe('recording state machine', () => {
  const run = (events: Parameters<typeof recorderStep>[1][]) => events.reduce<RecorderState>(recorderStep, initialRecorder);
  it('starts only by user action, shows a timer, stops, plays back and saves', () => {
    expect(initialRecorder.kind).toBe('explain');
    expect(run([{ type: 'granted', at: 0 }]).kind).toBe('explain'); // no recording without "start"
    const rec = run([{ type: 'start' }, { type: 'granted', at: 1000 }, { type: 'tick', at: 8000 }]);
    expect(rec).toEqual({ kind: 'recording', startedAt: 1000, elapsed: 7000 });
    expect(timerText(7000)).toBe('0:07 / 1:00');
    const done = recorderStep(rec, { type: 'stop', at: 9400 });
    expect(done).toEqual({ kind: 'recorded', seconds: 8 });
    expect(recorderStep(done, { type: 'save' })).toEqual({ kind: 'saved', seconds: 8 });
    expect(recorderStep(done, { type: 'discard' })).toEqual({ kind: 'explain' });
    expect(recorderStep(done, { type: 'start' }).kind).toBe('requesting'); // re-record
    expect(recorderStep({ kind: 'saved', seconds: 8 }, { type: 'start' }).kind).toBe('requesting'); // record again after saving
    expect(recorderStep(rec, { type: 'start' })).toBe(rec); // no second start while recording
  });
  it('stops by itself at the maximum length', () => {
    expect(run([{ type: 'start' }, { type: 'granted', at: 0 }, { type: 'tick', at: 60_000 }])).toEqual({ kind: 'recorded', seconds: 60 });
    expect(timerText(75_000)).toBe('1:00 / 1:00');
  });
  it('a refused or missing microphone ends in a clear state, and can be tried again', () => {
    const d = run([{ type: 'start' }, { type: 'failed', reason: 'permission' }]);
    expect(d).toEqual({ kind: 'denied', reason: 'permission' });
    expect(recorderStep(d, { type: 'start' }).kind).toBe('requesting');
  });
});
