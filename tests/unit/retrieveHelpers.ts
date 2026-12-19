/** Shared synthetic-learner helpers for Retrieve (STEP 01.2 tests). Same steps as dataIntegrity.test.ts. */
import { createAppStore } from '../../src/app/store';
import * as R from '../../src/learning/retrieval/retrieval';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import { MemoryStore, type App } from './flowHelpers';

/** A learner who has finished Notice and is at the first Retrieve item. */
export function atRetrieve(storage = new MemoryStore()) {
  const app = createAppStore(storage);
  const s = app.getState();
  s.start('');
  s.createLearner({ languageLevel: 'A2' });
  s.acknowledgeBriefing();
  for (const id of ['W01', 'W02', 'W03'] as const) {
    s.viewClue(id);
    s.predictClue(id, 'unsure');
  }
  for (const id of WORD_IDS) {
    s.openWordCard(id);
    s.wordAudioPlayed(id, 'word', { mode: 'tts', voiceLang: 'en-GB' }, 'normal');
  }
  s.ensureRetrieve();
  return { app, storage };
}
export const currentItem = (app: App) => R.currentItem(app.getState().data.retrieve!)!;
export const answerRight = (app: App) => {
  const it = currentItem(app);
  app.getState().retrievalAnswer(it.type === 'typed-recall' ? word(it.wordId).en : it.wordId, 1500);
};
export const answerWrong = (app: App) => {
  const it = currentItem(app);
  app.getState().retrievalAnswer(it.type === 'typed-recall' ? 'zzz' : WORD_IDS.find((w) => w !== it.wordId && (it.options.length === 0 || it.options.includes(w)))!, 1500);
};
/** Move on from a closed item (if the flow needs an explicit next). */
export const isClosed = (app: App) => R.recordOf(app.getState().data.retrieve!, currentItem(app).id).closed;
