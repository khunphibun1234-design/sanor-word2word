import { useState } from 'react';
import { useApp } from '../../app/store';
import { sceneObject } from '../../game3d/assets/manifest';
import { isExposed } from '../../learning/vocabulary/exposure';
import { WORDS, type WordId, word } from '../../missions/map01-canteen/content';
import { WordCardDialog } from './WordCardDialog';

/** Stage 2 Notice: the ten word cards. A card is "done" only after listening or reading (never on page load). */
export function NoticeScreen() {
  const data = useApp((s) => s.data);
  const openWordCard = useApp((s) => s.openWordCard);
  const wordAudioPlayed = useApp((s) => s.wordAudioPlayed);
  const exampleDwell = useApp((s) => s.exampleDwell);
  const [open, setOpen] = useState<WordId | null>(null);

  const status = (id: WordId) => {
    const p = data.vocabulary[id];
    if (isExposed(p)) return { key: 'done', text: '✓ Done' } as const;
    if (p?.meaningViewed) return { key: 'opened', text: 'Listen or read' } as const;
    return { key: 'new', text: 'New' } as const;
  };

  const openCard = (id: WordId) => {
    openWordCard(id);
    setOpen(id);
  };
  const nextUnfinished = (from: WordId): WordId | null => {
    const i = WORDS.findIndex((w) => w.id === from);
    const order = [...WORDS.slice(i + 1), ...WORDS.slice(0, i)];
    return order.find((w) => !isExposed(data.vocabulary[w.id]))?.id ?? null;
  };
  const next = open ? nextUnfinished(open) : null;

  return (
    <div className="notice" data-testid="notice-screen">
      <div className="notice-head">
        <h1 tabIndex={-1} data-autofocus>
          Word cards
        </h1>
        <p className="muted small">
          Open every card, then listen or read. <span lang="th">เปิดการ์ดทุกใบ แล้วฟังหรืออ่าน</span>
        </p>
      </div>
      <ul className="word-grid">
        {WORDS.map((w) => {
          const st = status(w.id);
          return (
            <li key={w.id}>
              <button
                type="button"
                className="word-tile"
                data-word={w.id}
                data-status={st.key}
                onClick={() => openCard(w.id)}
              >
                <span className="word-tile-icon" aria-hidden="true">
                  {sceneObject(w.sceneObjectId).icon}
                </span>
                <span className="word-tile-en">{w.en}</span>
                <span className="word-tile-status">
                  <span className="sr-only">, </span>
                  {st.text}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <WordCardDialog
        word={open ? word(open) : null}
        progress={open ? data.vocabulary[open] : undefined}
        clue={open ? data.encounter.clues[open] : undefined}
        muted={data.settings.audioMuted}
        onAudio={(clip, r, rate) => open && wordAudioPlayed(open, clip, r, rate)}
        onDwell={(ms) => open && exampleDwell(open, ms)}
        onNext={next ? () => openCard(next) : null}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
