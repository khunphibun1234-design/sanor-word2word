import { meetsCriterion, RUBRIC, CRITERION } from '../../assessment/rubric';
import { LogoMain } from '../../components/Brand';
import { MAP01, BRAND } from '../../data/brand';
import { STAGE_META } from '../../learning/cycle/wordLinkLife';
import { DIMENSIONS } from '../../learning/vocabulary/exposure';
import { WORD_IDS } from '../../missions/map01-canteen/content';
import { CAN_DO, CAN_DO_LEVEL_TEXT, partner, type CanDoId } from '../../missions/map01-canteen/transfer';
import { supportOf, type LearnerReport } from '../../report/report';
import { SUPPORT_LABEL, unaidedText } from '../../learning/support/supportStatus';
import { scoresOf, type SpeakingAssessment, type TeacherLearner } from '../../teacher/dashboard';
import { DIM_LABEL } from '../summary/SummaryScreen';
import { MODE_TEXT } from '../speaking/SpeakingScreen';

const yes = (b: boolean) => (b ? '✓ Yes' : '— Not yet');
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * One learner's report (spec §6.1 screen 15, §12). Printable on one page.
 * Game progress, speaking evidence and the speaking assessment are separate
 * sections. Without a teacher's rubric entry, speaking says "not assessed".
 */
export function ReportView({ report: r, teacher, label }: { report: LearnerReport; teacher: Pick<TeacherLearner, 'assessments' | 'note' | 'classCode'> | null; label: string }) {
  const dimCount = (d: (typeof DIMENSIONS)[number]) => WORD_IDS.filter((id) => r.words.dimensions[id]?.[d]).length;
  const assessed = teacher && (teacher.assessments.first || teacher.assessments.latest);
  return (
    <article className="report" data-testid="report-view" data-learner={r.learnerId}>
      <header className="report-head">
        <div className="report-brand-row">
          <LogoMain className="report-logo" />
          <p className="report-brand">
            <span className="sr-only">{BRAND.name} · </span>
            <span>{BRAND.subtitle}</span>
          </p>
        </div>
        <h2 className="report-title">Learning Report · {MAP01.label} {MAP01.title}</h2>
        <p className="small">
          <strong>{label}</strong>
          {teacher?.classCode ? <> · Class {teacher.classCode}</> : null} · Level {r.languageLevel} · {fmtDay(r.generatedAt)}
        </p>
        <p className="muted small">
          Learner ID {r.learnerId} · build {r.appVersion} · content {r.contentVersion}
        </p>
      </header>

      <section className="report-sec" data-testid="report-progress">
        <h3>Game progress</h3>
        <ul>
          <li>
            Stages completed: <strong>{r.progress.stagesCompleted.length} of 7</strong> · now at {STAGE_META[r.progress.currentStage].number}. {STAGE_META[r.progress.currentStage].label}
          </li>
          <li>Map 01 complete: {yes(r.progress.mapCompleted)}</li>
          <li>
            Lunch Mission: Customer role {yes(r.roles.customer)} · Vendor role {yes(r.roles.vendor)}
            {r.missions && r.missions.attempts.length > 0 ? (
              <span className="muted" data-testid="report-missions">
                {' '}· attempts: {r.missions.attempts.length} ({r.missions.attempts.filter((a) => a.status === 'completed').length} completed)
                {r.missions.coverage === 'earlier-attempts-unknown' ? ', earlier attempts before an update not recorded' : ''}
              </span>
            ) : null}
            {r.pair?.mode ? (
              <span className="muted" data-testid="report-pair">
                {' '}· {r.pair.mode === 'local' ? 'one device' : 'two devices'}, learner was Player {r.pair.learnerPlayer === 'p2' ? 2 : 1}
              </span>
            ) : null}
          </li>
          <li>
            Motivation: ★ {r.motivation.stars} · {r.motivation.xp} XP{r.motivation.badges ? ` · ${r.motivation.badges} badge` : ''} <span className="muted">(not a test score)</span>
          </li>
        </ul>
      </section>

      <section className="report-sec" data-testid="report-words">
        <h3>Words and sentences</h3>
        <ul>
          <li>Words viewed: {r.words.viewed} of 10</li>
          <li data-testid="report-retrieval">
            Remembering words: first try <strong>{r.retrieval.firstCorrect}/{r.retrieval.attempted}</strong>
            {r.retrieval.firstUnaided !== undefined ? (
              <>
                {' '}· first try without help <strong data-testid="report-retrieval-unaided">{r.retrieval.firstUnaided}/{r.retrieval.firstUnaidedKnown}</strong>
                {r.retrieval.firstUnaidedKnown! < r.retrieval.attempted ? <span className="muted"> (help unknown for {r.retrieval.attempted - r.retrieval.firstUnaidedKnown!} older answers)</span> : null}
              </>
            ) : (
              <span className="muted"> · without help: not recorded by this build</span>
            )}{' '}
            · latest <strong>{r.retrieval.latestCorrect}/{r.retrieval.attempted}</strong>
          </li>
          <li data-testid="report-support">
            Support status (words without help, provisional): <strong>{SUPPORT_LABEL[supportOf(r).status]}</strong> · {unaidedText(supportOf(r))}
            <span className="muted"> · for planning practice only; not a grade or a CEFR level</span>
          </li>
          <li data-testid="report-build">
            Building sentences: first try <strong>{r.build.firstCorrect}/{r.build.attempted}</strong>
            {r.build.firstUnaided !== undefined ? (
              <>
                {' '}· without help <strong data-testid="report-build-unaided">{r.build.firstUnaided}/{r.build.attempted}</strong> · after a hint {r.build.afterHint} · only after the model {r.build.afterModel}
              </>
            ) : (
              <span className="muted"> · without help: not recorded by this build</span>
            )}{' '}
            · latest <strong>{r.build.latestCorrect}/{r.build.attempted}</strong>
          </li>
          <li data-testid="report-hints">
            Hints used: {r.hints.total} (words {r.hints.retrieve}, sentences {r.hints.build}, mission {r.hints.interact}
            {r.hints.interactPartner !== undefined ? ' asked by the learner' : ''}, transfer {r.hints.transfer})
            {r.hints.interactPartner ? <span className="muted"> · partner’s mission hints, not counted: {r.hints.interactPartner}</span> : null}
          </li>
          <li>
            Review: {r.review.dueToday} due today{r.review.nextDue ? ` · next ${r.review.nextDue}` : ''} · remembered after a delay: {r.review.retainedWords} of 10
          </li>
        </ul>
        <p className="report-dims small">
          {DIMENSIONS.map((d) => (
            <span key={d}>
              {DIM_LABEL[d].short} {dimCount(d)}/10
            </span>
          ))}
        </p>
        <p className="muted small" data-testid="report-dims-note">
          Pair talk = the word was in a Lunch Mission line the learner said and the partner understood. New place = the word was in the learner’s own line of a Transfer step the pair said they did. Neither is checked speech.
        </p>
        {r.evidenceAudit ? (
          <p className="muted small" data-testid="report-evidence-audit">
            Some of this evidence comes from an older build and was re-checked on update: first try without help {r.evidenceAudit.firstUnaided}, pair talk {r.evidenceAudit.interactionUse}, new place {r.evidenceAudit.transferUse}.
          </p>
        ) : null}
      </section>

      <section className="report-sec" data-testid="report-transfer">
        <h3>Transfer and Can-do</h3>
        <p>
          Transfer: {yes(r.transfer.completed)}
          {r.transfer.partnerType ? ` · with ${partner(r.transfer.partnerType).label}` : ''}
          {r.transfer.completed ? ` · ${r.transfer.changedCount} details changed · ${r.transfer.functions} talk steps` : ''}
          {r.transfer.completed && r.transfer.talkCardUsed !== undefined ? (r.transfer.talkCardUsed ? ' · model lines (talk card) shown' : ' · without the model lines') : ''}
        </p>
        {r.reflection ? (
          <ul className="small">
            {CAN_DO.map((c) => (
              <li key={c.id}>
                {c.en} <strong>{CAN_DO_LEVEL_TEXT[r.reflection![c.id as CanDoId]].en}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">No Can-do reflection yet.</p>
        )}
        <p className="muted small">The Can-do answers are the learner’s own view.</p>
      </section>

      <section className="report-sec" data-testid="report-speaking-evidence">
        <h3>Speaking evidence</h3>
        <p>
          {r.speaking.evidenceModes.length ? r.speaking.evidenceModes.map((m) => MODE_TEXT[m].label).join(' · ') : 'None yet'}
          {r.speaking.evidenceModes.includes('peer_check') ? ` · partner ticked ${r.speaking.peerChecks} of 4` : ''}
          {' · '}Recording: {r.speaking.recording === 'on-device' ? 'kept on the learner’s device' : r.speaking.recording === 'deleted' ? 'deleted' : 'none'}
        </p>
      </section>

      <section className="report-sec report-speaking" data-testid="report-speaking" data-assessed={!!assessed}>
        <h3>Speaking assessment (teacher rubric)</h3>
        {assessed ? (
          <>
            <table className="rubric-table">
              <thead>
                <tr>
                  <th scope="col">Attempt</th>
                  {RUBRIC.map((d) => (
                    <th scope="col" key={d.id}>
                      {d.label}
                    </th>
                  ))}
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                <AssessmentRow a={teacher!.assessments.first} name="First" />
                <AssessmentRow a={teacher!.assessments.latest} name="Latest" />
              </tbody>
            </table>
            <p className="muted small">
              Lesson criterion: {CRITERION.minTotal}/16 with Interaction and Task achievement each ≥ {CRITERION.minInteraction}. A project specification, not a validated pass mark.
            </p>
          </>
        ) : (
          <p className="unassessed" data-testid="speaking-not-assessed">
            <strong>Speaking not assessed.</strong> Finishing the mission or earning XP is not a speaking score.
          </p>
        )}
        {teacher?.note ? (
          <p className="small" data-testid="report-note">
            Teacher note: {teacher.note}
          </p>
        ) : null}
      </section>
    </article>
  );
}

function AssessmentRow({ a, name }: { a: SpeakingAssessment | null; name: string }) {
  if (!a)
    return (
      <tr>
        <th scope="row">{name}</th>
        <td colSpan={5} className="muted">
          not assessed
        </td>
      </tr>
    );
  const s = scoresOf(a);
  return (
    <tr data-attempt={a.attemptType}>
      <th scope="row">
        {name} <span className="muted small">{fmtDay(a.assessedAt)}</span>
      </th>
      {RUBRIC.map((d) => (
        <td key={d.id}>{s[d.id]}/4</td>
      ))}
      <td>
        <strong>{a.totalScore}/16</strong> {meetsCriterion(s) ? '· meets criterion' : '· below criterion'}
      </td>
    </tr>
  );
}
