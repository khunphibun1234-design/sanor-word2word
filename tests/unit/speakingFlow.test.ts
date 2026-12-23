import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../../src/app/store';
import { MemoryAudioStore } from '../../src/audio/audioStore';
import { STATE_KEY, loadState, migrate } from '../../src/storage/persist';
import { buildReport, parseReportFile } from '../../src/report/report';
import { createTeacherStore } from '../../src/teacher/teacherStore';
import { RECORDING_APPROVAL_KEY, readRecordingApproval, writeRecordingApproval } from '../../src/assessment/recordingApproval';
import { activeRecording } from '../../src/assessment/speakingEvidence';
import { MemoryStore, atPersonalise, atTransfer, events, finishTransfer, named } from './flowHelpers';

afterEach(() => vi.restoreAllMocks());

/** Rebuild the same learner with a memory audio store we can inspect. */
function withAudio(storage: MemoryStore, schoolApproved = true) {
  if (schoolApproved) writeRecordingApproval(storage, { approvedAt: '2026-12-15T08:00:00.000Z', assessorId: 'T-ABC123' });
  const audio = new MemoryAudioStore();
  const app = createAppStore(storage, audio);
  app.getState().start('');
  return { app, audio };
}
const blob = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });

describe('speaking evidence in the app (spec §9.2, scenario 9)', () => {
  it('opens after Interact; a learner who refuses recording still completes everything', async () => {
    const early = atPersonalise();
    expect(await early.app.getState().addSpeakingEvidence({ mode: 'teacher_observation' })).toEqual(['NOT_READY']);

    const { storage } = await atTransfer();
    const { app } = withAudio(storage);
    const s = app.getState();
    await s.setRecordingConsent('refused');
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 5 }, blob())).toEqual(['NO_CONSENT']);
    expect(await s.addSpeakingEvidence({ mode: 'peer_check', peerChecks: ['pc1', 'pc2', 'pc4'], selfConfirmed: true })).toEqual([]);
    finishTransfer(app);
    const d = app.getState().data;
    expect(d.cycle.mapCompleted).toBe(true);
    expect(d.speaking.recordingConsent).toBe('refused');
    expect(named(storage, 'recording_consent_changed')[0]!.payload).toEqual({ choice: 'refused', recordingsDeleted: 0 });
    expect(named(storage, 'speaking_evidence_added')[0]!.payload).toMatchObject({ mode: 'peer_check', peerChecks: 3, selfConfirmed: true, stored: 'none' });
  });

  it('recording: saved on this device only (no network), playback, re-record replaces, delete removes the audio', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no network in this test'));
    const { storage } = await atTransfer();
    const { app, audio } = withAudio(storage);
    const s = app.getState();
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 5 }, blob())).toEqual(['NO_CONSENT']);
    await s.setRecordingConsent('granted');
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 5 })).toEqual(['NO_RECORDING']);
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 12 }, blob())).toEqual([]);
    const first = activeRecording(app.getState().data.speaking)!;
    expect(audio.blobs.has(first.localOrRemoteReference!)).toBe(true);
    expect((await s.loadRecording(first.evidenceId))?.size).toBe(3);

    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 20 }, blob())).toEqual([]);
    const second = activeRecording(app.getState().data.speaking)!;
    expect(second.evidenceId).not.toBe(first.evidenceId);
    expect([...audio.blobs.keys()]).toEqual([second.localOrRemoteReference]);
    expect(named(storage, 'speaking_evidence_deleted')[0]!.payload).toMatchObject({ reason: 're-record' });

    await s.deleteSpeakingEvidence(second.evidenceId);
    expect(audio.blobs.size).toBe(0);
    expect(activeRecording(app.getState().data.speaking)).toBeNull();
    expect(await s.loadRecording(second.evidenceId)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    // Events carry ids, durations and codes; never audio.
    const raw = JSON.stringify(events(storage));
    expect(raw).not.toContain('blob');
    expect(raw).not.toContain('audio/webm');
  });

  it('recording is off until the teacher turns it on for this device (Gate 08, option C)', async () => {
    const { storage } = await atTransfer();
    const { app, audio } = withAudio(storage, false);
    const s = app.getState();
    expect(s.recordingApproved()).toBe(false);
    await s.setRecordingConsent('granted');
    expect(app.getState().data.speaking.recordingConsent).toBe('not-asked');
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 5 }, blob())).toContain('NOT_APPROVED');
    expect(audio.blobs.size).toBe(0);
    // The other two ways still work.
    expect(await s.addSpeakingEvidence({ mode: 'teacher_observation' })).toEqual([]);

    // The teacher (unlocked) turns it on: then one Yes from the learner is enough.
    const teacher = createTeacherStore(storage);
    teacher.getState().setRecordingApproval(true);
    expect(readRecordingApproval(storage)).toBeNull(); // locked: ignored
    await teacher.getState().setupPin('2468');
    teacher.getState().setRecordingApproval(true);
    expect(readRecordingApproval(storage)?.assessorId).toBe(teacher.getState().state.assessorId);
    expect(s.recordingApproved()).toBe(true);
    await s.setRecordingConsent('granted');
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 5 }, blob())).toEqual([]);

    // The learner's erase keeps the teacher's device setting; the teacher's erase removes it.
    app.getState().eraseAllData();
    expect(readRecordingApproval(storage)).not.toBeNull();
    teacher.getState().eraseTeacherData();
    expect(storage.getItem(RECORDING_APPROVAL_KEY)).toBeNull();
  });

  it('damaged approval data counts as off', () => {
    const kv = new MemoryStore();
    for (const bad of ['{', '"yes"', '{"approvedAt":"x","assessorId":"T-ABC123"}', '{"approvedAt":"2026-12-15T08:00:00Z","assessorId":"teacher"}']) {
      kv.setItem(RECORDING_APPROVAL_KEY, bad);
      expect(readRecordingApproval(kv)).toBeNull();
    }
  });

  it('withdrawing permission deletes the recording; erase my data clears the audio store', async () => {
    const { storage } = await atTransfer();
    const { app, audio } = withAudio(storage);
    const s = app.getState();
    await s.setRecordingConsent('granted');
    await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 8 }, blob());
    await s.setRecordingConsent('refused');
    expect(audio.blobs.size).toBe(0);
    expect(named(storage, 'speaking_evidence_deleted').at(-1)!.payload).toMatchObject({ reason: 'consent-refused', count: 1 });
    await s.setRecordingConsent('granted');
    await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 8 }, blob());
    s.eraseAllData();
    await Promise.resolve();
    expect(audio.blobs.size).toBe(0);
  });
});

describe('learning report (spec §20.1 report calculation)', () => {
  it('separates game completion from speaking: a finished mission is reported, speaking evidence is "none"', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const r = buildReport(app.getState().data)!;
    expect(r.progress).toMatchObject({ mapCompleted: true, currentStage: 'transfer' });
    expect(r.progress.stagesCompleted).toHaveLength(7);
    expect(r.roles).toEqual({ customer: true, vendor: true });
    expect(r.speaking).toEqual({ evidenceModes: [], recording: 'none', peerChecks: 0, selfConfirmed: false, lastEvidenceAt: null });
    expect(r.words.viewed).toBe(10);
    expect(r.retrieval).toEqual({ words: 10, attempted: 10, firstCorrect: 10, latestCorrect: 10, firstUnaided: 10, firstUnaidedKnown: 10, items: { total: 15, attempted: 15, unanswered: 0, firstCorrect: 15, firstUnaided: 15, latestCorrect: 15 } }); // STEP 01.2: item attempted/unanswered/latest
    expect(r.build).toMatchObject({ tasks: 6, attempted: 6, firstCorrect: 6, latestCorrect: 6 });
    expect(r.transfer).toMatchObject({ completed: true, partnerType: 'trusted-friend', changedCount: 3, functions: 5 });
    expect(r.reflection?.cd3).toBe('not-yet');
    expect(Object.keys(r)).not.toContain('rubric');
  });

  it('first and latest: a wrong first answer counts as first wrong, latest right', async () => {
    const { app } = await atTransfer();
    const v = app.getState().data.vocabulary;
    // atPersonalise answers everything right; mark one word as first-wrong, latest-right.
    const data = app.getState().data;
    app.setState({ data: { ...data, vocabulary: { ...v, W04: { ...v.W04!, firstRetrievalCorrect: false, firstRetrievalUnaided: false, latestRetrievalCorrect: true } } } });
    expect(buildReport(app.getState().data)!.retrieval).toEqual({ words: 10, attempted: 10, firstCorrect: 9, latestCorrect: 10, firstUnaided: 9, firstUnaidedKnown: 10, items: { total: 15, attempted: 15, unanswered: 0, firstCorrect: 15, firstUnaided: 15, latestCorrect: 15 } }); // STEP 01.2: item attempted/unanswered/latest
  });

  it('the export file has no free text, no audio and no nickname unless the learner allows it', async () => {
    const { storage } = await atTransfer();
    const { app } = withAudio(storage);
    finishTransfer(app);
    const s = app.getState();
    await s.setRecordingConsent('granted');
    await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 9 }, blob());
    const out = s.exportReport()!;
    expect(out.fileName).toMatch(/^word2word-[0-9a-f]{8}-\d{4}-\d{2}-\d{2}\.json$/);
    for (const secret of ['Ploy', 'No pork please', 'local:', 'webm']) expect(out.json).not.toContain(secret);
    expect(out.report.speaking).toMatchObject({ evidenceModes: ['optional_audio'], recording: 'on-device' });
    expect(named(storage, 'learning_report_exported')[0]!.payload).toEqual({ mapCompleted: true, nameIncluded: false });
    s.setShowNameToTeacher(true);
    expect(s.exportReport()!.report.displayName).toBe('Ploy');
    expect(parseReportFile(out.json).ok).toBe(true);
  });

  it('report distinguishes game completion and speaking assessment in the dashboard (spec §20.2)', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const teacher = createTeacherStore(new MemoryStore());
    expect(await teacher.getState().setupPin('1357')).toBe(true);
    const report = buildReport(app.getState().data)!;
    teacher.getState().syncThisDevice(report);
    const l = teacher.getState().state.learners[report.learnerId]!;
    expect(l.source).toBe('this-device');
    expect(l.report.progress.mapCompleted).toBe(true);
    expect(l.assessments).toEqual({ first: null, latest: null });
    const out = teacher.getState().importFiles([
      { name: 'a.json', text: JSON.stringify(report) },
      { name: 'b.json', text: '{}' },
    ]);
    expect(out).toEqual([
      { file: 'a.json', result: 'updated' },
      { file: 'b.json', result: 'NOT_A_REPORT' },
    ]);
  });
});

describe('schema v5 → v6', () => {
  it('a learner from Phase 07 keeps everything and starts with no speaking evidence', async () => {
    const { app, storage } = await atTransfer();
    finishTransfer(app);
    const v6 = JSON.parse(storage.getItem(STATE_KEY)!);
    const v5: Record<string, unknown> = { ...v6, schemaVersion: 5 };
    delete v5.speaking;
    expect(migrate(v5).schemaVersion).toBe(10); // STEP 01.2: current schema is 10
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify(v5));
    const r = loadState(store);
    expect(r.kind).toBe('loaded');
    expect(r.state.cycle).toEqual(app.getState().data.cycle);
    expect(r.state.reflections).toHaveLength(1);
    expect(r.state.speaking).toEqual({ recordingConsent: 'not-asked', consentAt: null, evidence: [], showNameToTeacher: false });
  });
});
