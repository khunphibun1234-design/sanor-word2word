import { useEffect, useState } from 'react';

/**
 * QR code for the join link (spec §8.5), drawn as SVG squares (no HTML
 * injection). The library is loaded only when a two-phone room is made.
 */
export function QrCode({ text, label }: { text: string; label: string }) {
  const [cells, setCells] = useState<boolean[][] | null>(null);
  useEffect(() => {
    let live = true;
    void import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount();
      const grid = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
      if (live) setCells(grid);
    });
    return () => {
      live = false;
    };
  }, [text]);
  if (!cells) return <div className="qr qr-loading" aria-hidden="true" />;
  const n = cells.length;
  const q = 4; // quiet zone
  return (
    <svg className="qr" viewBox={`0 0 ${n + q * 2} ${n + q * 2}`} role="img" aria-label={label} data-testid="join-qr" shapeRendering="crispEdges" {...(import.meta.env.VITE_PAIR_TEST_SERVER ? { 'data-join-link': text } : {})}>
      <rect width="100%" height="100%" fill="#fff" />
      {cells.flatMap((row, r) => row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c + q} y={r + q} width="1" height="1" fill="#000" /> : null)))}
    </svg>
  );
}
