import { useEffect, useRef } from 'react';
import { BRAND } from '../data/brand';
import { Shield } from './Brand';

/** Covers the learner screens while a touch device is held upright (landscape-only play). */
export function RotateNotice() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="rotate-notice" role="dialog" aria-modal="true" aria-labelledby="rotate-title" data-testid="rotate-notice">
      <div className="rotate-card">
        <Shield className="rotate-shield" height={64} />
        <div className="rotate-phone" aria-hidden="true">
          <span />
        </div>
        <h1 id="rotate-title" ref={heading} tabIndex={-1} data-autofocus>
          Turn your phone sideways
        </h1>
        <p lang="th" className="rotate-th">
          หมุนโทรศัพท์เป็นแนวนอน
        </p>
        <p>
          {BRAND.name} is played in landscape. Your progress is safe. <span lang="th">ความคืบหน้าของคุณยังอยู่ครบ</span>
        </p>
        <p className="small muted">
          If the screen does not turn, switch off rotation lock. <span lang="th">ถ้าจอไม่หมุน ให้ปิดการล็อกการหมุนหน้าจอ</span>
        </p>
      </div>
    </div>
  );
}
