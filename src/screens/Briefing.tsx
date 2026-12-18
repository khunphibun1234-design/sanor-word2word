import { BRAND, MAP01 } from '../data/brand';
import { LogoMain } from '../components/Brand';
import { STAGE_META, STAGES } from '../learning/cycle/wordLinkLife';

export function Briefing({ onEnter }: { onEnter(): void }) {
  return (
    <main className="page" id="main">
      <div className="page-inner">
        <LogoMain className="briefing-logo" />
        <section className="ticket card" style={{ display: 'grid', gap: 'var(--s4)' }}>
          <span className="eyebrow">
            {MAP01.label} · {MAP01.title}
          </span>
          <h1 tabIndex={-1} data-autofocus>
            {MAP01.mission}
          </h1>
          <p>{MAP01.story}</p>
          <p lang="th" className="muted">
            ถึงเวลาพักเที่ยง นักเรียนใหม่ยังไม่รู้วิธีซื้ออาหารในโรงอาหาร สำรวจโรงอาหารและค้นหาคำศัพท์ที่ต้องใช้
          </p>
          <div>
            <p className="eyebrow" style={{ marginBottom: 'var(--s2)' }}>
              Your goal
            </p>
            <p className="cando">{MAP01.canDo}</p>
          </div>
        </section>
        <section className="ticket card" style={{ display: 'grid', gap: 'var(--s4)' }} aria-labelledby="route-h">
          <h2 id="route-h">The {BRAND.cycleName} route</h2>
          <p className="muted">Seven stages inside the SANOR MODEL. Each stage opens when you finish the one before.</p>
          <ol className="route">
            {STAGES.map((s) => (
              <li key={s}>
                <span className="n" aria-hidden="true">
                  {STAGE_META[s].number}
                </span>
                <span>
                  <strong>{STAGE_META[s].label}</strong>
                  <span className="sanor"> · SANOR: {STAGE_META[s].sanor}</span>
                  <br />
                  <span className="muted">{STAGE_META[s].objective}</span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-primary btn-block" onClick={onEnter}>
            Enter the canteen
          </button>
        </section>
      </div>
    </main>
  );
}
