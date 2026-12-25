import * as THREE from 'three';

type Ctx = CanvasRenderingContext2D;
const canvas = (w: number, h: number, draw: (c: Ctx) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); return c; };
/** 0,5 divise la mémoire des images par quatre. */
let scale = 1; export const setTextureScale = (k: number) => { scale = k; };
const shrink = (c: HTMLCanvasElement) => (scale === 1 ? c : canvas(c.width * scale, c.height * scale, (x) => x.drawImage(c, 0, 0, c.width * scale, c.height * scale)));
const tex = (src: HTMLCanvasElement) => { const c = shrink(src); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = scale === 1 ? 4 : 1; return t; };
const circle = (c: Ctx, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const ell = (c: Ctx, x: number, y: number, rx: number, ry: number, a: number, f: string) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); };
const poly = (c: Ctx, p: number[], f: string) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };

/** Tissus : 16 motifs originaux dans une seule image. Le n° 0 est uni. */
export const FAB = { plain: 0, waxSun: 1, waxLeaf: 2, waxDots: 3, waxZig: 4, stripes: 5, jersey: 6, flowers: 7, check: 8, denim: 9, waxBird: 10, waxFan: 11, splat: 12, shirt: 13, vest: 14, pal: 15 };
export function fabricAtlas() {
  const S = 256, rep = (c: Ctx, n: number, f: (x: number, y: number, s: number, odd: boolean) => void) => { const s = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f((i + 0.5) * s, (j + 0.5) * s, s, (i + j) % 2 > 0); };
  const T: ((c: Ctx) => void)[] = [
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); },
    (c) => { c.fillStyle = '#f7b718'; c.fillRect(0, 0, S, S); rep(c, 4, (x, y, s) => { for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; ell(c, x + Math.cos(a) * s * 0.33, y + Math.sin(a) * s * 0.33, s * 0.12, s * 0.05, a, '#1f8a4c'); } circle(c, x, y, s * 0.2, '#e2481f'); circle(c, x, y, s * 0.09, '#fff3cf'); }); },
    (c) => { c.fillStyle = '#ef7d1a'; c.fillRect(0, 0, S, S); rep(c, 4, (x, y, s, o) => { ell(c, x, y, s * 0.42, s * 0.17, o ? 0.8 : -0.8, '#fff1d6'); ell(c, x, y, s * 0.28, s * 0.07, o ? 0.8 : -0.8, '#a33a10'); }); },
    (c) => { c.fillStyle = '#14539a'; c.fillRect(0, 0, S, S); rep(c, 5, (x, y, s) => { circle(c, x, y, s * 0.36, '#ffd23f'); circle(c, x, y, s * 0.22, '#e0357b'); circle(c, x, y, s * 0.09, '#fff'); }); },
    (c) => { ['#7a1f5c', '#f26b3a', '#ffd166', '#118c7e'].forEach((f, k) => { for (let r = 0; r < 2; r++) { const y = (r * 4 + k) * 32; c.fillStyle = f; c.beginPath(); c.moveTo(0, y); for (let i = 0; i <= 8; i++) c.lineTo(i * 32, y + (i % 2) * 22); for (let i = 8; i >= 0; i--) c.lineTo(i * 32, y + 34 + (i % 2) * 22); c.fill(); } }); c.fillStyle = '#7a1f5c'; c.fillRect(0, 0, S, 8); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = '#b9bfca'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 32, S, 14); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = '#128a4e'; c.fillRect(0, 0, S, 20); c.fillRect(0, 226, S, 30); c.font = '900 118px sans-serif'; c.textAlign = 'center'; c.fillText('8', 64, 168); c.fillText('8', 192, 168); },
    (c) => { c.fillStyle = '#1b9a8b'; c.fillRect(0, 0, S, S); rep(c, 4, (x, y, s, o) => { for (let k = 0; k < 5; k++) { const a = k * 1.257; circle(c, x + Math.cos(a) * s * 0.2, y + Math.sin(a) * s * 0.2, s * 0.15, o ? '#ffe08a' : '#ff8fa3'); } circle(c, x, y, s * 0.12, '#fff'); }); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = 'rgba(40,40,70,.28)'; for (let i = 0; i < 8; i++) { c.fillRect(i * 32, 0, 14, S); c.fillRect(0, i * 32, S, 14); } },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = 'rgba(20,30,60,.12)'; for (let i = 0; i < 64; i += 2) c.fillRect(i * 4, 0, 4, S); },
    (c) => { c.fillStyle = '#d72f5a'; c.fillRect(0, 0, S, S); rep(c, 3, (x, y, s) => { ell(c, x, y, s * 0.3, s * 0.16, -0.4, '#ffe9c7'); poly(c, [x + s * 0.2, y - s * 0.2, x + s * 0.42, y - s * 0.26, x + s * 0.26, y - s * 0.06], '#ffb703'); poly(c, [x - s * 0.2, y, x - s * 0.44, y + s * 0.26, x - s * 0.1, y + s * 0.12], '#2a9d8f'); circle(c, x + s * 0.17, y - s * 0.12, s * 0.04, '#222'); }); },
    (c) => { c.fillStyle = '#0c7a5b'; c.fillRect(0, 0, S, S); rep(c, 4, (x, y, s) => { for (let k = 4; k > 0; k--) { c.fillStyle = ['', '#f4a261', '#fff3d6', '#e63946', '#ffc93c'][k]; c.beginPath(); c.arc(x, y + s * 0.4, s * 0.19 * k * 0.9, Math.PI, 0); c.fill(); } }); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); const p = ['#e63946', '#ffb703', '#219ebc', '#2a9d8f', '#8338ec']; for (let i = 0; i < 60; i++) circle(c, (i * 97) % S, (i * 61) % S, 4 + ((i * 7) % 13), p[i % 5]); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(62, 0, 4, S); for (let i = 1; i < 6; i++) circle(c, 64, i * 42, 6, 'rgba(0,0,0,.35)'); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(80, 60, 30, 32); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = '#fff27a'; c.fillRect(0, 90, S, 34); c.fillRect(0, 170, S, 34); c.fillStyle = '#d5d9df'; c.fillRect(0, 100, S, 14); c.fillRect(0, 180, S, 14); },
    (c) => { c.fillStyle = '#ffd9c0'; c.fillRect(0, 0, S, S); rep(c, 3, (x, y, s, o) => { for (let k = 0; k < 6; k++) { const a = -0.3 - k * 0.5; ell(c, x + Math.cos(a) * s * 0.2, y + Math.sin(a) * s * 0.2, s * 0.24, s * 0.05, a, o ? '#1a936f' : '#e4572e'); } }); },
  ];
  const a = canvas(1024, 1024, (c) => T.forEach((f, i) => { c.save(); c.translate((i % 4) * S, (i >> 2) * S); c.beginPath(); c.rect(0, 0, S, S); c.clip(); f(c); c.restore(); }));
  const t = tex(a); t.flipY = false; return t;
}

/** Les toiles du musée, toutes originales. */
export const ART_COLS = 5, ART_ROWS = 4;
export function artAtlas(set: string) {
  const W = 400, H = 320;
  const bg = (c: Ctx, a: string, b: string) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  const face = (c: Ctx, skin: string, hat: (c: Ctx) => void, cloth: string, extra?: (c: Ctx) => void) => { ell(c, 200, 330, 130, 90, 0, cloth); c.fillStyle = skin; c.fillRect(175, 205, 50, 60); ell(c, 200, 150, 66, 84, 0, skin); ell(c, 174, 140, 13, 10, 0, '#fff'); ell(c, 226, 140, 13, 10, 0, '#fff'); circle(c, 177, 141, 6, '#1a120c'); circle(c, 229, 141, 6, '#1a120c'); ell(c, 200, 168, 13, 9, 0, 'rgba(0,0,0,.22)'); c.strokeStyle = '#6b1f16'; c.lineWidth = 6; c.beginPath(); c.arc(200, 186, 22, 0.3, 2.8); c.stroke(); hat(c); extra?.(c); };
  const A: ((c: Ctx) => void)[] = [
    (c) => { bg(c, '#f6bd3b', '#d9622b'); face(c, '#6b3f25', (c) => { ell(c, 200, 82, 86, 44, 0, '#1b7f79'); circle(c, 262, 62, 26, '#ffd166'); }, '#1b7f79'); },
    (c) => { bg(c, '#ff9a4d', '#ffe0a0'); circle(c, 290, 120, 48, '#fff1c4'); c.fillStyle = '#5b2a1a'; c.fillRect(130, 120, 34, 150); for (let k = 0; k < 8; k++) ell(c, 147 + Math.cos(k * 0.8) * 60, 105 + Math.sin(k * 0.8) * 26, 38, 20, k, '#3d7a3a'); c.fillStyle = '#8a4a22'; c.fillRect(0, 262, W, 58); },
    (c) => { bg(c, '#3a7bd5', '#8fd3f4'); face(c, '#8a5a3a', (c) => { circle(c, 200, 84, 60, '#1c1410'); for (let k = 0; k < 9; k++) circle(c, 140 + k * 15, 78 - Math.sin(k * 0.39) * 34, 22, '#1c1410'); }, '#fff', (c) => { c.fillStyle = '#111'; c.fillRect(146, 126, 50, 30); c.fillRect(204, 126, 50, 30); c.fillRect(190, 134, 20, 6); }); },
    (c) => { bg(c, '#8ed1c6', '#2f8f83'); ell(c, 210, 200, 110, 62, 0, '#e8e2d6'); ell(c, 120, 130, 40, 48, 0.3, '#e8e2d6'); poly(c, [96, 98, 80, 46, 112, 88], '#8a6b4a'); poly(c, [128, 92, 142, 40, 146, 92], '#8a6b4a'); c.fillStyle = '#111'; c.fillRect(86, 116, 30, 18); c.fillRect(122, 116, 30, 18); c.fillStyle = '#c9c0ae'; for (const x of [140, 180, 240, 280]) c.fillRect(x, 240, 16, 70); },
    (c) => { bg(c, '#e4efff', '#ffd6a5'); c.fillStyle = '#1f6fa8'; c.fillRect(0, 210, W, 110); poly(c, [60, 212, 340, 212, 300, 250, 100, 250], '#7a3f1d'); poly(c, [196, 60, 196, 205, 300, 205], '#f25c3b'); c.fillStyle = '#5b2a1a'; c.fillRect(190, 50, 7, 164); for (let i = 0; i < 7; i++) ell(c, 30 + i * 60, 285, 22, 3, 0, '#8fd0ee'); },
    (c) => { bg(c, '#6a2c70', '#b83b5e'); face(c, '#4d2c1a', (c) => { poly(c, [130, 110, 140, 40, 200, 70, 262, 40, 270, 110], '#ffd166'); for (const x of [140, 200, 262]) circle(c, x, 44, 10, '#e63946'); }, '#ffd166'); },
    (c) => { bg(c, '#ffe8c2', '#f7b267'); ell(c, 200, 220, 140, 50, 0, '#fff'); ell(c, 200, 212, 112, 36, 0, '#eadfca'); for (let i = 0; i < 26; i++) ell(c, 120 + ((i * 53) % 160), 188 + ((i * 29) % 34), 18, 10, i, i % 3 ? '#e08a1e' : '#f3b13d'); circle(c, 272, 190, 18, '#d62828'); },
    (c) => { bg(c, '#14342b', '#60935d'); for (let k = 0; k < 5; k++) { const x = 50 + k * 75; ell(c, x, 160, 30, 74, 0, ['#e07a5f', '#f2cc8f', '#81b29a', '#e9c46a', '#d1495b'][k]); poly(c, [x - 18, 130, x - 4, 138, x - 18, 144], '#111'); poly(c, [x + 18, 130, x + 4, 138, x + 18, 144], '#111'); c.fillStyle = '#111'; c.fillRect(x - 10, 190, 20, 7); } },
    (c) => { bg(c, '#0b132b', '#3a506b'); for (let i = 0; i < 50; i++) circle(c, (i * 83) % W, (i * 47) % 190, (i % 3) + 1, '#fff'); circle(c, 310, 70, 34, '#ffe9a8'); for (let i = 0; i < 9; i++) { const h = 60 + ((i * 37) % 90); c.fillStyle = '#1c2541'; c.fillRect(i * 46, 320 - h, 42, h); for (let j = 0; j < 6; j++) if ((i * j + i) % 3) { c.fillStyle = '#ffd166'; c.fillRect(i * 46 + 6 + (j % 2) * 18, 330 - h + (j >> 1) * 20, 9, 9); } } },
    (c) => { c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, W, H); circle(c, 130, 150, 90, '#e63946'); c.fillStyle = '#1d3557'; c.fillRect(200, 40, 60, 240); circle(c, 300, 110, 46, '#ffb703'); c.strokeStyle = '#111'; c.lineWidth = 9; c.beginPath(); c.moveTo(30, 290); c.lineTo(370, 40); c.stroke(); },
    (c) => { c.fillStyle = '#ffb703'; c.fillRect(0, 0, W, H); circle(c, 200, 160, 14, '#111'); },
    (c) => { const p = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#073b4c', '#fff']; for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { c.fillStyle = p[(i * 2 + j * 3) % 6]; c.fillRect(i * 80, j * 80, 80, 80); circle(c, i * 80 + 40, j * 80 + 40, 26, p[(i + j + 1) % 6]); } },
    (c) => { c.fillStyle = '#efe9ff'; c.fillRect(0, 0, W, H); const p = ['#ff006e', '#3a86ff', '#fb5607', '#8338ec', '#ffbe0b']; for (let i = 0; i < 70; i++) ell(c, (i * 131) % W, (i * 71) % H, 8 + ((i * 13) % 34), 3 + (i % 8), i * 1.7, p[i % 5]); },
    (c) => { c.fillStyle = '#1a936f'; c.fillRect(0, 0, W, H); for (let k = 9; k > 0; k--) circle(c, 200, 330, k * 34, k % 2 ? '#f3e9d2' : '#114b5f'); circle(c, 200, 60, 30, '#ff7f11'); },
    (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); ell(c, 200, 180, 90, 60, 0, '#ffd23f'); circle(c, 280, 110, 38, '#ffd23f'); poly(c, [312, 104, 356, 116, 312, 124], '#f3722c'); circle(c, 288, 102, 6, '#111'); poly(c, [262, 78, 272, 40, 284, 70, 298, 44, 300, 82], '#e63946'); c.fillStyle = '#f3722c'; c.fillRect(176, 236, 8, 46); c.fillRect(216, 236, 8, 46); },
    (c) => { bg(c, '#ff7b54', '#ffb26b'); c.fillStyle = '#ffd56f'; c.fillRect(60, 120, 280, 120); c.fillStyle = '#f7f7f7'; c.fillRect(60, 120, 280, 24); c.fillStyle = '#2b4162'; for (const x of [80, 146, 212, 278]) c.fillRect(x, 154, 48, 36); circle(c, 120, 244, 26, '#222'); circle(c, 280, 244, 26, '#222'); circle(c, 120, 244, 11, '#ccc'); circle(c, 280, 244, 11, '#ccc'); },
    (c) => { bg(c, '#23395b', '#406e8e'); face(c, '#5b3622', (c) => { ell(c, 200, 84, 84, 32, 0, '#16243d'); circle(c, 200, 84, 11, '#ffd166'); }, '#16243d', (c) => { c.strokeStyle = '#1a120c'; c.lineWidth = 12; c.beginPath(); c.moveTo(170, 172); c.quadraticCurveTo(200, 160, 230, 172); c.stroke(); }); },
  ];
  const label = (c: Ctx, t: string, y: number, size: number, f: string) => { c.fillStyle = f; c.font = `${size}px "Lilita One", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 200, y, 370); };
  const promo = (a: string, b: string, t1: string, t2: string, draw: (c: Ctx) => void) => (c: Ctx) => { bg(c, a, a); c.fillStyle = b; c.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 150 : 185, k = (i / 24) * Math.PI * 2; c.lineTo(200 + Math.cos(k) * r, 165 + Math.sin(k) * r); } c.fill(); draw(c); label(c, t1, 52, 56, '#17171c'); label(c, t2, 280, 48, '#fff'); };
  const book = (a: string, t1: string, t2: string, draw: (c: Ctx) => void) => (c: Ctx) => { bg(c, a, '#17171c'); draw(c); label(c, t1, 48, 46, '#fff'); label(c, t2, 286, 30, '#ffe9b0'); };
  const couple = (a: string, b: string) => (c: Ctx) => { bg(c, a, b); for (const [x, d] of [[145, 0], [255, 1]]) { ell(c, x, 330, 70, 110, 0, d ? '#26263a' : '#fff'); ell(c, x, 165, 45, 56, 0, d ? '#855030' : '#a8693f'); ell(c, x, 118, 46, 24, 0, '#1c1410'); circle(c, x - 15, 160, 5, '#1a120c'); circle(c, x + 15, 160, 5, '#1a120c'); c.strokeStyle = '#6b1f16'; c.lineWidth = 5; c.beginPath(); c.arc(x, 178, 17, 0.3, 2.8); c.stroke(); } circle(c, 188, 60, 15, '#e63946'); circle(c, 212, 60, 15, '#e63946'); poly(c, [175, 67, 225, 67, 200, 96], '#e63946'); };
  const SETS: Record<string, typeof A> = {
    musee: A,
    biblio: [
      book('#7b2d26', 'LE MARGOUILLAT', 'Le roman qui remue la tête', (c) => { ell(c, 200, 180, 95, 24, -0.2, '#e07a3f'); ell(c, 298, 156, 34, 22, -0.3, '#e07a3f'); circle(c, 310, 150, 5, '#111'); for (const x of [150, 240]) { c.fillStyle = '#e07a3f'; c.fillRect(x, 190, 10, 40); } }),
      book('#14539a', 'SILENCE !', 'Lire, c’est voyager', (c) => { circle(c, 200, 165, 66, '#a8693f'); circle(c, 176, 152, 8, '#111'); circle(c, 224, 152, 8, '#111'); c.fillStyle = '#7d4a2b'; c.beginPath(); c.roundRect(190, 165, 20, 88, 10); c.fill(); }),
      book('#1b4d3e', 'LES PLANÈTES', 'Expo au rayon sciences', (c) => { circle(c, 120, 170, 44, '#ffb703'); circle(c, 215, 150, 24, '#e4572e'); circle(c, 300, 190, 36, '#8ecae6'); ell(c, 300, 190, 62, 10, -0.3, 'rgba(255,255,255,.55)'); }),
      book('#5a3e85', 'AVENTURE', 'Tome 12 : encore perdu', (c) => { poly(c, [40, 250, 150, 110, 220, 210, 290, 90, 370, 250], '#2a9d8f'); circle(c, 320, 80, 22, '#ffd23f'); }), A[1], A[4],
    ],
    marche: [promo('#6dbb4f', '#fff27a', 'BANANES', '−30 %', (c) => { for (let k = 0; k < 4; k++) { c.strokeStyle = k % 2 ? '#f4d03f' : '#e6b800'; c.lineWidth = 26; c.beginPath(); c.arc(200, 90 + k * 16, 80, 0.5, 2.6); c.stroke(); } }), promo('#e2483d', '#ffd23f', 'ON EMBAUCHE', 'Sourire exigé', (c) => { circle(c, 200, 165, 62, '#a8693f'); circle(c, 178, 152, 7, '#111'); circle(c, 222, 152, 7, '#111'); c.strokeStyle = '#6b1f16'; c.lineWidth = 9; c.beginPath(); c.arc(200, 172, 30, 0.2, 2.9); c.stroke(); })],
    mariage: [couple('#ffd6e0', '#e79bb1'), couple('#ffe8a3', '#f4a259'), couple('#c8e7ff', '#7fb0d8'), couple('#d9f2d0', '#7cc25a'), couple('#efe0ff', '#b48cf2')],
  };
  const L = SETS[set] ?? A;
  return tex(canvas(W * ART_COLS, H * ART_ROWS, (c) => { c.fillStyle = '#ddd'; c.fillRect(0, 0, 9999, 9999); (L.length < 20 ? Array.from({ length: Math.max(L.length, 17) }, (_, i) => L[i % L.length]) : L).forEach((f, i) => { c.save(); c.translate((i % ART_COLS) * W, Math.floor(i / ART_COLS) * H); c.beginPath(); c.rect(0, 0, W, H); c.clip(); f(c); c.restore(); }); }));
}

export function floorTexture(tile: string, a: string, b: string) {
  const t = tex(canvas(256, 256, (c) => {
    c.fillStyle = a; c.fillRect(0, 0, 256, 256);
    if (tile === 'check') { c.fillStyle = b; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128); c.strokeRect(128, 128, 128, 128); }
    else if (tile === 'wood') for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(i * 128 + (j % 2) * 64, j * 32, 128, 32); c.fillStyle = b; if (j % 2 && i) c.fillRect(0, j * 32, 64, 32); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, j * 32, 256, 2); c.fillRect(i * 128 + (j % 2) * 64, j * 32, 2, 32); }
    else if (tile === 'grass') for (let i = 0; i < 240; i++) { c.fillStyle = i % 3 ? b : '#8fd06a'; c.fillRect((i * 97) % 256, (i * 61) % 256, 5, 12); }
    else { c.fillStyle = b; c.fillRect(0, 0, 256, 3); c.fillRect(0, 0, 3, 256); }
  })); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/**
 * Panneaux des salles, noir sur jaune. Ils servent à se repérer : leur image garde toujours sa pleine
 * définition, même en Éco. Le texte prend toute la place, sur deux lignes si le nom est long.
 */
export const SIGN_W = 3.1, SIGN_H = 0.86;
export function signAtlas(names: string[]) {
  const W = 512, H = 142, F = (n: number) => `${n}px "Lilita One", sans-serif`;
  const t = new THREE.CanvasTexture(canvas(W, H * names.length, (c) => names.forEach((text, i) => {
    const y = i * H, fit = (l: string[], max: number) => { let n = max; for (c.font = F(n); n > 20 && l.some((x) => c.measureText(x).width > 456); c.font = F(--n)); return n; };
    c.fillStyle = '#17171c'; c.fillRect(0, y, W, H); c.fillStyle = '#ffc928'; c.beginPath(); c.roundRect(9, y + 9, W - 18, H - 18, 16); c.fill();
    c.fillStyle = '#17171c'; c.textAlign = 'center'; c.textBaseline = 'middle'; const words = text.split(' '); let lines = [text], n = fit(lines, 96);
    if (n < 86 && words.length > 1) for (let k = 1; k < words.length; k++) { const two = [words.slice(0, k).join(' '), words.slice(k).join(' ')], m = fit(two, 62); if (m > n || lines.length === 1 ? m >= 40 && m * 1.25 > n : false) { lines = two; n = m; } }
    c.font = F(n); lines.forEach((l, k) => c.fillText(l, W / 2, y + H / 2 + 3 + (lines.length > 1 ? (k - 0.5) * n * 0.95 : 0)));
  })));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
