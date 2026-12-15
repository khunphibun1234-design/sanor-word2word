import { useState } from 'react';
import { Dialog } from './Dialog';

/** First-run tutorial (spec §6.3): exactly five actions, skippable and replayable from the menu. */
export const TUTORIAL_STEPS = [
  { title: 'Look around', en: 'Drag or swipe on the canteen to look around.', th: 'ลากนิ้วบนภาพเพื่อหมุนมุมมอง' },
  { title: 'Zoom', en: 'Pinch with two fingers, or scroll, to move closer or further away.', th: 'ใช้สองนิ้วถ่างหรือหุบ หรือเลื่อนลูกกลิ้งเพื่อซูม' },
  { title: 'Tap a marker', en: 'Tap a round marker to look at that thing. A number means several things are close together.', th: 'แตะวงกลมเพื่อดูสิ่งของ ตัวเลขหมายถึงมีหลายอย่างอยู่ใกล้กัน' },
  { title: 'Mission panel', en: 'Use “Hide panel” and “Show panel” to see more of the canteen.', th: 'กด Hide panel หรือ Show panel เพื่อซ่อนหรือแสดงแผงภารกิจ' },
  { title: 'Listen', en: 'On a word card, tap the sound button to hear the word. You can listen again any time.', th: 'บนการ์ดคำศัพท์ แตะปุ่มเสียงเพื่อฟังคำ ฟังซ้ำได้เสมอ' },
] as const;

export function Tutorial({ open, onClose }: { open: boolean; onClose(): void }) {
  const [step, setStep] = useState(0);
  const s = TUTORIAL_STEPS[step]!;
  const last = step === TUTORIAL_STEPS.length - 1;
  const close = () => {
    setStep(0);
    onClose();
  };
  return (
    <Dialog open={open} title="How to play" onClose={close} testId="tutorial">
      <div className="tutorial">
        <p className="eyebrow">
          Step {step + 1} of {TUTORIAL_STEPS.length}
        </p>
        <h3>{s.title}</h3>
        <p>{s.en}</p>
        <p lang="th" className="muted">
          {s.th}
        </p>
        <div className="tutorial-dots" aria-hidden="true">
          {TUTORIAL_STEPS.map((_, i) => (
            <span key={i} className={i === step ? 'on' : ''} />
          ))}
        </div>
        <div className="tutorial-actions">
          <button type="button" className="btn btn-ghost" onClick={close}>
            {last ? 'Close' : 'Skip'}
          </button>
          {last ? (
            <button type="button" className="btn btn-primary" onClick={close}>
              Start exploring
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setStep((n) => n + 1)}>
              Next
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
