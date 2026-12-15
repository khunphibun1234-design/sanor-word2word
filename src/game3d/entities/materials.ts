/**
 * Shared materials. Lambert shading is cheap on phones and suits the
 * stylised-realistic look; sharing instances keeps shader programs and
 * memory low.
 */
import { CanvasTexture, Color, DoubleSide, MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace } from 'three';

const lam = (hex: string, extra: Partial<ConstructorParameters<typeof MeshLambertMaterial>[0]> = {}) => new MeshLambertMaterial({ color: new Color(hex), ...extra });

export const M = {
  grass: lam('#86b25f'),
  floor: lam('#d9d2c3'),
  wallUpper: lam('#f3ead6'),
  wallTile: lam('#b9dcd3'),
  roof: lam('#1f6f62', { side: DoubleSide }),
  pillar: lam('#e9e2d0'),
  beam: lam('#0b5a4f'),
  counterFront: lam('#087466'),
  counterTrim: lam('#f4ba45'),
  steel: lam('#c4cdd0'),
  steelDark: lam('#8f9a9e'),
  rice: lam('#fbfaf4'),
  chicken: lam('#d98b2b'),
  curry: lam('#c4561f'),
  noodle: lam('#f1d27a'),
  broth: lam('#e7b46a'),
  bowl: lam('#ffffff', { side: DoubleSide }),
  chilli: lam('#d93a2b'),
  chilliStem: lam('#3f8a3a'),
  paper: lam('#fffdf5'),
  priceTag: lam('#f4ba45'),
  coinGold: lam('#e0b23c'),
  coinSilver: lam('#c9cfd2'),
  cashBox: lam('#2f3b3a'),
  fridgeBody: lam('#f5f7f7'),
  fridgeGlass: new MeshBasicMaterial({ color: new Color('#bfe6ef'), transparent: true, opacity: 0.28, depthWrite: false }),
  bottle: lam('#8fd3ea'),
  bottleCap: lam('#1f7fb8'),
  tableTop: lam('#f0f0ea'),
  tableLeg: lam('#9aa3a6'),
  bench: lam('#1d8a7a'),
  card: lam('#ee7b45'),
  skin: lam('#c98d62'),
  skinLight: lam('#d9a27a'),
  hair: lam('#1d1a19'),
  shirtWhite: lam('#f7f7f2'),
  navy: lam('#22324f'),
  apron: lam('#fbfbf8'),
  vendorShirt: lam('#ee7b45'),
  shoe: lam('#2a2a2a'),
  trunk: lam('#7b5a3f'),
  leaf: lam('#3f8f4f', { flatShading: true }),
  leafLight: lam('#5aa65a', { flatShading: true }),
  shadow: new MeshBasicMaterial({ color: new Color('#0c2622'), transparent: true, opacity: 0.18, depthWrite: false }),
  fallback: lam('#f4ba45'),
};

/** Menu board face: drawn once to a small canvas (no image download, no copyrighted art). */
export function makeMenuBoardTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 200;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#0e4a3f';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#f4ba45';
    g.lineWidth = 8;
    g.strokeRect(8, 8, c.width - 16, c.height - 16);
    g.fillStyle = '#f4ba45';
    g.font = '700 56px sans-serif';
    g.textAlign = 'center';
    g.fillText('MENU', c.width / 2, 72);
    g.fillStyle = 'rgba(255,250,240,0.85)';
    for (let i = 0; i < 3; i++) {
      g.fillRect(48, 100 + i * 28, 300, 10);
      g.fillRect(390, 100 + i * 28, 70, 10);
    }
    g.fillStyle = '#d93a2b';
    g.beginPath();
    g.arc(370, 133, 8, 0, Math.PI * 2);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
