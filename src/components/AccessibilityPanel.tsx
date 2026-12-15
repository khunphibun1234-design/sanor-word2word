import type { Settings } from '../data/schemas';
import { Dialog } from './Dialog';

const MOTION: { value: Settings['reducedMotion']; label: string }[] = [
  { value: 'system', label: 'Follow my device' },
  { value: 'on', label: 'Reduce motion' },
  { value: 'off', label: 'Full motion' },
];

export function AccessibilityPanel({ open, settings, onChange, onClose }: { open: boolean; settings: Settings; onChange(p: Partial<Settings>): void; onClose(): void }) {
  return (
    <Dialog open={open} title="Accessibility" onClose={onClose} testId="a11y-dialog">
      <p className="muted">
        These settings never lower your score.{' '}
        <span lang="th">การตั้งค่าเหล่านี้ไม่ทำให้คะแนนลดลง</span>
      </p>
      <fieldset className="setting">
        <legend>Motion</legend>
        <div className="choice-row">
          {MOTION.map((m) => (
            <label key={m.value} className="choice">
              <input type="radio" name="motion" value={m.value} checked={settings.reducedMotion === m.value} onChange={() => onChange({ reducedMotion: m.value })} />
              <span>{m.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="setting switch-row">
        <label htmlFor="hc">High contrast</label>
        <input id="hc" className="switch" type="checkbox" role="switch" checked={settings.highContrast} onChange={(e) => onChange({ highContrast: e.target.checked })} />
      </div>
      <div className="setting switch-row">
        <label htmlFor="lt">Larger text</label>
        <input id="lt" className="switch" type="checkbox" role="switch" checked={settings.textSize === 'large'} onChange={(e) => onChange({ textSize: e.target.checked ? 'large' : 'normal' })} />
      </div>
    </Dialog>
  );
}
