// Arquitetura da cidade. Cada prédio é uma função que pinta dentro de um losango.
// Tudo que recebe luz = true vira ponto aceso na versão noturna.

const LT = 64, AT = 32;                 // largura e altura de um losango
const SPR = { l: 88, a: 180, cx: 44, cy: 152, escala: 2 };
const ALTO_SPR = { l: 88, a: 292, cx: 44, cy: 264, escala: 2 }; // para os arranha-céus
const colarImagem = (g, img, x, y) => g.drawImage(img, x - img.d.cx, y - img.d.cy, img.d.l, img.d.a);
let lampadas = null;                    // tela auxiliar que guarda só o que acende à noite

// '#abc', '#aabbcc' ou 'rgb(1,2,3)' viram [vermelho, verde, azul]
function canais(cor) {
  if (cor[0] !== '#') return cor.match(/\d+/g).slice(0, 3).map(Number);
  if (cor.length === 4) cor = '#' + [...cor.slice(1)].map(q => q + q).join('');
  return [1, 3, 5].map(k => parseInt(cor.slice(k, k + 2), 16));
}
const tom = (cor, f) => `rgb(${canais(cor).map(v => Math.round(limitar(f > 1 ? v + (255 - v) * (f - 1) : v * f, 0, 255))).join(',')})`;
// Ponto no losango (x e y de 0 a 1, z em pixels), relativo ao centro do terreno
// Com o 3D ligado, 'gravando' anota cada peça pintada e a transforma em volume (veja modelos.js).
let gravando = null, girarP = false, giro = 0, cosG = 1, senG = 0;
const P = (x, y, z = 0) => {
  if (girarP) { const u = x - 0.5, v = y - 0.5; x = 0.5 + u * cosG - v * senG; y = 0.5 + u * senG + v * cosG; }
  const q = [(x - y) * LT / 2, (x + y) * AT / 2 - AT / 2 - z]; if (gravando) gravando.ponto(q, x, y, z); return q;
};

// ---------- Estações ----------
let estacao = 0; // 0 primavera, 1 verão, 2 outono, 3 inverno
const GRAMADOS = new Set(['#86ba62', '#8fbf6a', '#93c46c', '#7dbb5e', '#a7c47a', '#74ad55', '#3f8f49', '#4f9a4e', '#6fb75f']);
const COR_GRAMADO = ['#7cc24a', '#66b23f', '#c9a94a', '#e6eff4'];
function folha(cor) {
  const h = parseInt(cor.slice(3, 5), 16) % 4, verde = ['#3f9a3c', '#5bb043', '#2f8a41', '#7dbb3f'][h];
  return [[verde, '#f58fc0', verde, '#ffd23c'][h], ['#2f8f38', '#4aa63e', '#26803a', '#63ae3c'][h], ['#f0902a', '#e0552c', '#f5bd35', '#c46a2c'][h], '#86a89c'][estacao];
}
const comNeve = (cor, neve = '#edf3f6') => estacao === 3 ? neve : cor;

// ---------- Materiais ----------
// Realça um pouco as cores, para a cidade ficar viva e alegre
const naturais = new Map();
function natural(cor) {
  if (typeof cor !== 'string' || cor.startsWith('rgba') || cor.length === 9) return cor;
  let r = naturais.get(cor); if (r) return r;
  const v = canais(cor), l = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11;
  r = `rgb(${v.map((q, k) => Math.round(limitar((q + (q - l) * 0.2) * [1.03, 1.02, 1][k], 0, 255))).join(',')})`;
  if (naturais.size > 4000) naturais.clear();
  naturais.set(cor, r); return r;
}
const VIDROS = new Set(['#7fb3cc', '#8cc0d4', '#a9cbd8', '#8cc7d8', '#9cc7d6', '#a9cfdd', '#86b4c6', '#7fa9bd', '#cdeaf2', '#bfe0ea', '#bfe6ee', '#a8d4e2', '#a8d4e2', '#f4fbff', '#8fc0d4', '#6f97bf', '#c5b49e', '#cfe4f2', '#f3e6cf']);
const TIJOLOS = new Set(['#b8604a', '#a87258', '#8f4b42', '#c77b58', '#b9925f', '#8f5a50', '#cf4a38', '#8d6b5c', '#b5765c', '#7b2f3a', '#a5553f', '#c26548', '#a9674f']);
let sombras = null;   // quando é uma lista, os prédios só registram a sombra e não pintam nada
let sombraLote = null; // sombra que cai no próprio terreno, pintada antes do primeiro volume
const SOL = [0.5, 0.09]; // para onde a sombra anda na tela, a cada pixel de altura

function forma(g, tracar, cor, luz) {
  if (sombras) return;
  if (GRAMADOS.has(cor)) cor = COR_GRAMADO[estacao];
  g.beginPath(); tracar(g); g.fillStyle = natural(cor); g.fill();
  if (lampadas) {
    lampadas.globalCompositeOperation = luz ? 'source-over' : 'destination-out';
    lampadas.fillStyle = luz ? (luz === true ? '#ffd08a' : luz) : '#000';
    lampadas.beginPath(); tracar(lampadas); lampadas.fill();
  }
}
const poli = (g, pts, cor, luz) => gravando ? gravando.face(pts, cor, luz) : forma(g, q => { pts.forEach(([x, y], k) => k ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); }, cor, luz);
const elipse = (g, x, y, rx, ry, cor, luz) => gravando ? gravando.elipse(x, y, rx, ry, cor, luz) : forma(g, q => q.ellipse(x, y, rx, ry, 0, 0, 7), cor, luz);
const chao = (g, x0, y0, x1, y1, cor, z = 0, luz) => poli(g, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], cor, luz);
const entreP = (a, b, f) => { const q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; if (a.w && b.w) q.w = a.w.map((v, k) => v + (b.w[k] - v) * f); return q; };
const degrade = (g, a, b, c0, c1) => { const d = g.createLinearGradient(a[0], a[1], b[0], b[1]); d.addColorStop(0, c0); d.addColorStop(1, c1); return d; };
function traco(g, pts, cor, larg) { if (sombras) return; g.beginPath(); pts.forEach(([a, b]) => { g.moveTo(...a); g.lineTo(...b); }); g.strokeStyle = cor; g.lineWidth = larg; g.stroke(); }

// Uma parede: pts = [base esquerda, base direita, topo direito, topo esquerdo]; f = quanto de sol ela pega
function parede(g, pts, cor, f, luz) {
  if (sombras) return;
  const alt = pts[0][1] - pts[3][1];
  if (VIDROS.has(cor)) return vidraca(g, pts, f, luz);
  if (alt < 5 || luz || typeof cor !== 'string' || cor.startsWith('rgba')) return poli(g, pts, typeof cor === 'string' && !cor.startsWith('rgba') ? tom(cor, f) : cor, luz);
  poli(g, pts, degrade(g, pts[0], [pts[0][0], pts[3][1]], tom(natural(cor), f * 0.8), tom(natural(cor), f * 1.04)));
  if (TIJOLOS.has(cor) && alt > 8) { const l = []; for (let z = 1.6; z < alt; z += 1.6) l.push([entreP(pts[0], pts[3], z / alt), entreP(pts[1], pts[2], z / alt)]); traco(g, l, 'rgba(240,225,205,.2)', 0.35); }
}
// Vidro escuro, com o reflexo do céu e uma moldura fina
function vidraca(g, pts, f, luz) {
  const s = Math.abs(Math.round(pts[0][0] * 7 + pts[3][1] * 5)) % 5;
  poli(g, pts, degrade(g, pts[3], pts[0], tom(['#a9bfca', '#8ea6b3', '#b8c9d0', '#7f98a6', '#9bb1bc'][s], f), tom(['#3d4e59', '#364651', '#465862', '#33424c', '#3f505b'][s], f)), luz);
  const larg = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  if (larg > 4) { g.beginPath(); for (const p of [entreP(pts[3], pts[2], 0.15), entreP(pts[3], pts[2], 0.42), entreP(pts[0], pts[1], 0.24), pts[0]]) g.lineTo(...p); g.closePath(); g.fillStyle = 'rgba(255,255,255,.15)'; g.fill(); }
  traco(g, [[pts[0], pts[3]], [pts[3], pts[2]], [pts[2], pts[1]]], 'rgba(30,34,38,.55)', 0.5);
  traco(g, [[pts[0], pts[1]]], 'rgba(240,236,226,.6)', 0.6);
}
// Retângulo na parede da esquerda (S, com sol) e na da direita (E, na sombra)
const S = (g, y, a, b, z0, z1, cor, luz) => parede(g, [P(a, y, z0), P(b, y, z0), P(b, y, z1), P(a, y, z1)], cor, 1, luz, gravando && gravando.espelho('y', y, a, b, z0, z1, cor, luz));
const E = (g, x, a, b, z0, z1, cor, luz) => parede(g, [P(x, b, z0), P(x, a, z0), P(x, a, z1), P(x, b, z1)], cor, 0.66, luz, gravando && gravando.espelho('x', x, a, b, z0, z1, cor, luz));

const baixar = z => z < 90 ? z : 90 + (z - 90) * 0.35; // sombra de arranha-céu não cobre o bairro inteiro
function registrarSombra(pts, z0, z1) { z0 = baixar(z0); z1 = baixar(z1); sombras.push([...pts.map(([a, b]) => [a + SOL[0] * z0, b + SOL[1] * z0]), ...pts.map(([a, b]) => [a + SOL[0] * z1, b + SOL[1] * z1])]); }
function antesDoVolume(g) { if (sombraLote) { const s = sombraLote; sombraLote = null; s(g); } }

function bloco(g, x0, y0, x1, y1, z0, z1, cor, topo) {
  if (sombras) return registrarSombra([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], z0, z1);
  antesDoVolume(g);
  const lx = x1 - x0, ly = y1 - y0;
  parede(g, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], cor, 0.98);
  parede(g, [P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1)], cor, 0.6);
  const teto = z1 > 12 ? comNeve(topo || tom(cor, 1.16)) : topo || tom(cor, 1.16);
  chao(g, x0, y0, x1, y1, teto, z1);
  if (z1 - z0 > 5) { traco(g, [[P(x1, y1, z0), P(x1, y1, z1)]], 'rgba(255,250,235,.3)', 0.5); traco(g, [[P(x0, y1, z1), P(x1, y1, z1)], [P(x1, y1, z1), P(x1, y0, z1)]], 'rgba(255,250,235,.45)', 0.5); }
  if (z0 === 0 && z1 > 4) traco(g, [[P(x0, y1), P(x1, y1)], [P(x1, y1), P(x1, y0)]], 'rgba(18,22,26,.4)', 1);
  // Cobertura plana: platibanda, piso de cascalho e máquinas de ar-condicionado
  if (z1 > 19 && lx > 0.4 && ly > 0.4 && !GRAMADOS.has(topo)) {
    chao(g, x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, comNeve('#a3a29b', '#e6edf1'), z1 - 0.2);
    poli(g, [P(x0 + 0.04, y0 + 0.04, z1), P(x0 + 0.04, y1 - 0.04, z1), P(x0 + 0.1, y1 - 0.04, z1), P(x0 + 0.1, y0 + 0.04, z1)], 'rgba(20,24,30,.22)');
    if (z1 > 40) for (const [u, v] of [[0.2, 0.62], [0.62, 0.2], [0.68, 0.7]]) bloco(g, x0 + lx * u, y0 + ly * v, x0 + lx * u + 0.1, y0 + ly * v + 0.08, z1, z1 + 3.4, '#c4c7c6');
  }
}
// Janelas nas duas faces; perto de metade acende à noite
function janelas(g, x0, y0, x1, y1, z0, z1, cols, andares, cor, larg = 0.56) {
  if (sombras) return;
  const h = (z1 - z0) / andares, m = (1 - larg) / 2;
  for (let a = 0; a < andares; a++) {
    if (andares > 1 && a) traco(g, [[P(x0, y1, z0 + h * a), P(x1, y1, z0 + h * a)], [P(x1, y1, z0 + h * a), P(x1, y0, z0 + h * a)]], 'rgba(20,24,28,.16)', 0.5);
    for (let c = 0; c < cols; c++) {
      const u0 = (c + m) / cols, u1 = (c + 1 - m) / cols, b = z0 + h * (a + 0.24), t = z0 + h * (a + 0.8);
      const l1 = (a * 7 + c * 5 + a * c) % 11 < 4, l2 = (a * 5 + c * 7 + a * c + 3) % 11 < 3;
      S(g, y1, x0 + (x1 - x0) * u0, x0 + (x1 - x0) * u1, b, t, cor, l1 && ((a + c) % 3 ? '#ffcf86' : '#fff0cf'));
      E(g, x1, y0 + (y1 - y0) * u0, y0 + (y1 - y0) * u1, b, t, cor, l2 && '#e9b364');
    }
  }
}
// Fachada-cortina de vidro: reflexo do céu em cima, rua escura embaixo
function vidro(g, x0, y0, x1, y1, z0, z1, andares, cor) {
  bloco(g, x0, y0, x1, y1, z0, z1, cor, '#c9cfd1'); if (sombras) return;
  const h = (z1 - z0) / andares, base = misturar(cor.length === 7 ? cor : '#4f7f95', '#33424d', 0.5);
  for (const [face, f] of [[(u, z) => P(x0 + (x1 - x0) * u, y1, z), 1], [(u, z) => P(x1, y1 + (y0 - y1) * u, z), 0.62]]) {
    poli(g, [face(0, z0), face(1, z0), face(1, z1), face(0, z1)], degrade(g, face(0, z1), face(0, z0), tom(misturar(cor, '#dbe7ec', 0.62), f), tom(base, f * 0.85)));
    for (let a = 0; a < andares; a++) for (let k = 0; k < 4; k++) {
      const q = (a * 7 + k * 5 + a * k * 3) % 13, luz = (a * 5 + k * 4 + a * k) % 11 < 2 && (f === 1 ? '#ffe0a6' : '#dcae66');
      if (q < 5 || luz) poli(g, [face(k / 4 + 0.015, z0 + h * a + 0.8), face((k + 1) / 4 - 0.015, z0 + h * a + 0.8), face((k + 1) / 4 - 0.015, z0 + h * (a + 1) - 0.8), face(k / 4 + 0.015, z0 + h * (a + 1) - 0.8)], q < 3 ? 'rgba(255,255,255,.13)' : 'rgba(14,26,36,.13)', luz);
    }
    const l = []; for (let a = 1; a < andares; a++) l.push([face(0, z0 + h * a), face(1, z0 + h * a)]); traco(g, l, 'rgba(18,26,32,.45)', 0.7);
    traco(g, [1, 2, 3].map(k => [face(k / 4, z0), face(k / 4, z1)]), 'rgba(235,242,245,.22)', 0.4);
    g.beginPath(); for (const p of [face(0.1, z1), face(0.5, z1), face(0.86, z0), face(0.46, z0)]) g.lineTo(...p); g.closePath(); g.fillStyle = `rgba(255,255,255,${0.1 * f})`; g.fill();
  }
  traco(g, [[P(x1, y1, z0), P(x1, y1, z1)]], 'rgba(240,248,250,.5)', 0.6);
}
// Fileiras de telha entre o beiral (a, b) e a cumeeira (c, d)
function telhas(g, a, b, c, d) {
  if (estacao === 3 || sombras) return;
  const alt = Math.hypot(d[0] - a[0], d[1] - a[1]), n = Math.max(3, Math.round(alt / 2)), l = [], m = [];
  for (let k = 1; k < n; k++) l.push([entreP(a, d, k / n), entreP(b, c, k / n)]);
  for (let k = 1; k < 16; k++) m.push([entreP(a, b, k / 16), entreP(d, c, k / 16)]);
  traco(g, l, 'rgba(28,14,8,.28)', 0.5); traco(g, m, 'rgba(28,14,8,.11)', 0.4);
}
function agua(g, a, b, c, d, cor, f) {
  poli(g, [a, b, c, d], degrade(g, entreP(a, b, 0.5), entreP(c, d, 0.5), tom(natural(cor), f * 0.84), tom(natural(cor), f * 1.1))); telhas(g, a, b, c, d);
}
// Telhado de duas águas
function telhado(g, x0, y0, x1, y1, z0, z1, cor, corParede) {
  const m = (y0 + y1) / 2;
  if (sombras) return void sombras.push([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)].map(([a, b]) => [a + SOL[0] * z0, b + SOL[1] * z0]).concat([P(x0, m), P(x1, m)].map(([a, b]) => [a + SOL[0] * z1, b + SOL[1] * z1])));
  antesDoVolume(g); cor = comNeve(cor, '#e3ebf0');
  agua(g, P(x1, y0, z0), P(x0, y0, z0), P(x0, m, z1), P(x1, m, z1), cor, 0.7);
  poli(g, [P(x1, y0, z0), P(x1, y1, z0), P(x1, m, z1)], tom(corParede, 0.6));
  agua(g, P(x0, y1, z0), P(x1, y1, z0), P(x1, m, z1), P(x0, m, z1), cor, 1);
  traco(g, [[P(x0, y1, z0), P(x1, y1, z0)], [P(x1, y1, z0), P(x1, m, z1)], [P(x1, m, z1), P(x1, y0, z0)]], tom(cor, 0.5), 0.9);
  traco(g, [[P(x0, m, z1), P(x1, m, z1)]], tom(cor, 1.2), 0.9);
}
// Telhado de quatro águas
function telhado4(g, x0, y0, x1, y1, z0, z1, cor) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = (x1 - x0) * 0.16;
  if (sombras) return void sombras.push([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)].map(([a, b]) => [a + SOL[0] * z0, b + SOL[1] * z0]).concat([[P(mx, my)[0] + SOL[0] * z1, P(mx, my)[1] + SOL[1] * z1]]));
  antesDoVolume(g); cor = comNeve(cor, '#e3ebf0');
  agua(g, P(x1, y0, z0), P(x0, y0, z0), P(mx - r, my, z1), P(mx + r, my, z1), cor, 0.72);
  agua(g, P(x0, y1, z0), P(x1, y1, z0), P(mx + r, my, z1), P(mx - r, my, z1), cor, 1);
  agua(g, P(x1, y1, z0), P(x1, y0, z0), P(mx + r, my, z1), P(mx + r, my, z1), cor, 0.66);
  traco(g, [[P(x0, y1, z0), P(x1, y1, z0)], [P(x1, y1, z0), P(x1, y0, z0)]], tom(cor, 0.5), 0.8);
  traco(g, [[P(x1, y1, z0), P(mx + r, my, z1)], [P(mx - r, my, z1), P(mx + r, my, z1)]], tom(cor, 1.2), 0.7);
}
function cilindro(g, x, y, z0, z1, r, cor) {
  const [a, b] = P(x, y, z0), t = P(x, y, z1)[1];
  if (sombras) { const [p, q] = P(x, y), roda = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [p + Math.cos(k * 0.785) * r, q + Math.sin(k * 0.785) * r / 2]); return registrarSombra(roda, z0, z1); }
  antesDoVolume(g); cor = natural(cor);
  const grad = g.createLinearGradient(a - r, 0, a + r, 0);
  grad.addColorStop(0, tom(cor, 0.9)); grad.addColorStop(0.28, tom(cor, 1.12)); grad.addColorStop(0.6, tom(cor, 0.8)); grad.addColorStop(1, tom(cor, 0.48));
  forma(g, q => { q.ellipse(a, b, r, r / 2, 0, 0, Math.PI); q.lineTo(a - r, t); q.lineTo(a + r, t); q.closePath(); }, grad);
  elipse(g, a, t, r, r / 2, tom(cor, 1.12)); if (z1 > 12 && r < 9 && r > 3.5) elipse(g, a, t, r * 0.7, r * 0.35, tom(cor, 0.45));
}
// Sorteio que dá sempre o mesmo resultado para a mesma semente
function semente(s) { let v = Math.abs(Math.floor(s * 7919)) % 2147483646 + 1; return () => (v = v * 16807 % 2147483647) / 2147483647; }
// Copa feita de tufos de folhas, mais claros do lado do sol
function copa(g, a, b, rx, ry, cor, sorteio, n) {
  elipse(g, a, b, rx, ry, tom(cor, 0.58));
  const tufos = [];
  for (let k = 0; k < n; k++) { const an = sorteio() * 6.283, d = Math.sqrt(sorteio()) * 0.95; tufos.push([Math.cos(an) * d, Math.sin(an) * d, sorteio()]); }
  tufos.sort((p, q) => (q[1] - q[0] * -0.4) - (p[1] - p[0] * -0.4));
  for (const [u, v, s] of tufos) { const sol = limitar(0.5 - v * 0.42 - u * 0.36 + (s - 0.5) * 0.3, 0, 1), r = rx * (0.15 + s * 0.13); elipse(g, a + u * rx, b + v * ry, r * 1.15, r * 0.9, comNeveCopa(tom(cor, 0.72 + sol * 0.62), sol)); }
}
const comNeveCopa = (cor, sol) => estacao === 3 && sol > 0.62 ? '#eef4f7' : cor;
function arvore(g, x, y, s, cor) {
  const [a, b] = P(x, y);
  if (sombras) { const [p, q] = [a + SOL[0] * 11 * s, b + SOL[1] * 11 * s]; return void sombras.push([0, 1, 2, 3, 4, 5, 6, 7].map(k => [p + Math.cos(k * 0.785) * 7 * s, q + Math.sin(k * 0.785) * 3.4 * s])); }
  const r = semente(x * 3.1 + y * 5.7 + s + 1.3); cor = folha(cor);
  elipse(g, a + 3 * s, b + 0.6, 6.5 * s, 2.7 * s, 'rgba(16,28,18,.3)');
  poli(g, [[a - 1.1 * s, b], [a + 1.1 * s, b], [a + 0.6 * s, b - 8 * s], [a - 0.6 * s, b - 8 * s]], degrade(g, [a - s, b], [a + s, b], '#7a6350', '#43352a'));
  copa(g, a, b - 12 * s, 6 * s, 6.4 * s, cor, r, 34);
}
function coqueiro(g, x, y, s) {
  const [a, b] = P(x, y);
  if (sombras) return void sombras.push([0, 1, 2, 3, 4, 5, 6, 7].map(k => [a + SOL[0] * 20 * s + Math.cos(k * 0.785) * 8 * s, b + 1.8 * s + Math.sin(k * 0.785) * 3.6 * s]));
  elipse(g, a + 2, b + 0.5, 6 * s, 2.6 * s, 'rgba(24,52,34,.2)');
  poli(g, [[a - 1.2 * s, b], [a + 1.2 * s, b], [a + 2.4 * s, b - 20 * s], [a + 1.2 * s, b - 20 * s]], '#8a6a4a');
  for (let k = 0; k < 7; k++) {
    const an = k / 7 * 6.28, dx = Math.cos(an) * 9 * s, dy = Math.sin(an) * 3.6 * s;
    forma(g, q => { q.moveTo(a + 1.8 * s, b - 21 * s); q.quadraticCurveTo(a + dx * 0.6, b - 26 * s + dy * 0.5, a + 1.8 * s + dx, b - 17.5 * s + dy); q.quadraticCurveTo(a + dx * 0.6, b - 22 * s + dy * 0.6, a + 1.8 * s, b - 21 * s); }, k % 2 ? '#6b8f45' : '#46733f');
  }
}
const cerca = (g, y, a, b, cor) => { for (let x = a; x < b; x += 0.055) S(g, y, x, x + 0.03, 0, 3.6, cor); S(g, y, a, b, 1.6, 2.3, cor); };
const flores = (g, x, y, cor) => { if (estacao === 3) return; for (let k = 0; k < 4; k++) { const [a, b] = P(x + k * 0.05, y); elipse(g, a, b - 1, 1.7, 1.4, '#3f8f49'); elipse(g, a, b - 2, 0.9, 0.8, cor); } };
function toldo(g, x0, x1, y, z, c1, c2) {
  const n = 7, l = (x1 - x0) / n;
  for (let k = 0; k < n; k++) { const a = x0 + k * l; poli(g, [P(a, y, z), P(a + l, y, z), P(a + l, y + 0.13, z - 4.5), P(a, y + 0.13, z - 4.5)], k % 2 ? c2 : c1); }
}
function guardaSol(g, x, y, cor) {
  const [a, b] = P(x, y);
  elipse(g, a, b, 3.4, 1.7, '#8a5f3c'); poli(g, [[a - 0.4, b], [a + 0.4, b], [a + 0.4, b - 10], [a - 0.4, b - 10]], '#ddd');
  poli(g, [[a - 7, b - 9], [a, b - 13.5], [a + 7, b - 9], [a, b - 6.5]], cor); poli(g, [[a, b - 13.5], [a + 7, b - 9], [a, b - 6.5]], tom(cor, 0.82));
}
function bandeira(g, x, y, h, cor) {
  const [a, b] = P(x, y); poli(g, [[a - 0.7, b], [a + 0.7, b], [a + 0.7, b - h], [a - 0.7, b - h]], '#6a7278');
  poli(g, [[a + 0.7, b - h], [a + 12, b - h], [a + 12, b - h + 7], [a + 0.7, b - h + 7]], cor); elipse(g, a + 6, b - h + 3.5, 2.2, 2, '#ffd84a');
}
const cruz = (g, x, y, z, r, cor, luz) => { chao(g, x - r, y - r / 3, x + r, y + r / 3, cor, z, luz); chao(g, x - r / 3, y - r, x + r / 3, y + r, cor, z, luz); };

const COR_ZONA = { res: '#3d9b57', com: '#2f6fd0', ind: '#d99a1c' };
const PISO = '#cfccc2', JARDIM = '#86ba62', MADEIRA = '#8a5a3a', VIDRO = '#7fb3cc';

// ---------- Casas (12 modelos, cada um com 3 combinações de cores: k = 0, 1 ou 2) ----------
const CASAS = [
  function colonial(g, k) { const azul = ['#2f67b1', '#2f8f5a', '#c79a1e'][k]; // parede branca, barrado e janelas azuis
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.4, 0.74, 0.56, 1, '#dccfae');
    arvore(g, 0.16, 0.12, 0.7, '#4c9a4e');
    bloco(g, 0.14, 0.2, 0.84, 0.74, 0, 14, '#fbf6ea'); S(g, 0.74, 0.14, 0.84, 0, 3.4, azul); E(g, 0.84, 0.2, 0.74, 0, 3.4, azul);
    S(g, 0.74, 0.42, 0.55, 0, 10, azul);
    for (const x of [0.2, 0.64]) { S(g, 0.74, x, x + 0.14, 5, 11, azul); S(g, 0.74, x + 0.03, x + 0.11, 5.6, 10.4, VIDRO, true); }
    E(g, 0.84, 0.36, 0.56, 5, 11, azul); E(g, 0.84, 0.4, 0.52, 5.6, 10.4, VIDRO, true);
    telhado(g, 0.08, 0.13, 0.9, 0.81, 14, 25, '#c9633f', '#fbf6ea'); flores(g, 0.12, 0.88, '#e4568a'); flores(g, 0.68, 0.88, '#f4c430');
  },
  function sobrado(g, k) { const cp = ['#f0d3b0', '#bcd6c4', '#e6b3a4'][k], ct = ['#a9503a', '#5f6d78', '#8a4a3a'][k]; // dois andares com varanda
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.58, 0.72, 0.72, 1, '#d8d2c4');
    bloco(g, 0.18, 0.16, 0.82, 0.7, 0, 25, cp); S(g, 0.7, 0.18, 0.82, 12, 13, '#fff7e8'); E(g, 0.82, 0.16, 0.7, 12, 13, '#fff7e8');
    S(g, 0.7, 0.59, 0.71, 0, 9, MADEIRA); S(g, 0.7, 0.25, 0.48, 3, 9.5, VIDRO, true); E(g, 0.82, 0.28, 0.54, 3, 9.5, VIDRO, '#f3bd66');
    S(g, 0.7, 0.26, 0.44, 14.5, 22, VIDRO, true); S(g, 0.7, 0.54, 0.74, 14, 22, VIDRO); E(g, 0.82, 0.3, 0.52, 15, 22, VIDRO);
    bloco(g, 0.22, 0.7, 0.5, 0.82, 12, 13.5, '#fff7e8'); for (let x = 0.23; x < 0.5; x += 0.045) S(g, 0.82, x, x + 0.012, 13.5, 17, '#5b6470'); S(g, 0.82, 0.22, 0.5, 17, 17.8, '#5b6470');
    telhado(g, 0.12, 0.1, 0.88, 0.77, 25, 36, ct, cp); arvore(g, 0.9, 0.86, 0.6, '#5aa64f'); flores(g, 0.14, 0.92, '#fff');
  },
  function moderna(g, k) { const mad = ['#a8713f', '#4b5661', '#b5533c'][k], cb = ['#fdfcf8', '#e4dccb', '#d5dde0'][k]; // volumes brancos, madeira e piscina
    chao(g, 0.03, 0.03, 0.97, 0.97, '#93c46c'); chao(g, 0.1, 0.72, 0.52, 0.94, '#e9e5da'); chao(g, 0.14, 0.76, 0.48, 0.9, '#4fb7d8', 0, '#58c9e8');
    bloco(g, 0.16, 0.14, 0.88, 0.62, 0, 12, '#f3f2ee'); S(g, 0.62, 0.2, 0.56, 1, 10.5, '#8cc0d4', true); S(g, 0.62, 0.64, 0.82, 0, 10.5, mad); E(g, 0.88, 0.2, 0.42, 3, 10, '#8cc0d4', '#f3bd66');
    bloco(g, 0.36, 0.1, 0.94, 0.68, 12, 24, cb, '#d8d9d6'); S(g, 0.68, 0.42, 0.7, 14, 22, '#8cc0d4', true); S(g, 0.68, 0.74, 0.9, 13, 23, mad); E(g, 0.94, 0.18, 0.58, 14.5, 21.5, '#8cc0d4', '#f3bd66');
    coqueiro(g, 0.76, 0.88, 0.75);
  },
  function chale(g, k) { const ct = ['#5d6f63', '#7a3f35', '#3f5a78'][k], cp = ['#c89a68', '#e3c79b', '#a8764a'][k]; // telhado alto, madeira e chaminé
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); arvore(g, 0.14, 0.3, 0.85, '#3c8a4a');
    bloco(g, 0.24, 0.24, 0.8, 0.76, 0, 8, cp); telhado(g, 0.18, 0.14, 0.86, 0.86, 7, 34, ct, cp);
    E(g, 0.86, 0.4, 0.6, 1, 10, MADEIRA); E(g, 0.86, 0.42, 0.58, 14, 21, VIDRO, '#f3bd66'); poli(g, [P(0.4, 0.74, 16), P(0.56, 0.74, 16), P(0.56, 0.64, 23.5), P(0.4, 0.64, 23.5)], VIDRO, true);
    bloco(g, 0.34, 0.36, 0.42, 0.44, 24, 39, '#a5553f'); cerca(g, 0.95, 0.08, 0.92, '#f6f1e4'); flores(g, 0.3, 0.92, '#e4568a');
  },
  function comGaragem(g, k) { const cp = ['#cfe0dc', '#f0dcb8', '#d9c3cf'][k], ct = ['#46637d', '#a5533a', '#4f4a5c'][k], cc = ['#d8483c', '#2f6fd0', '#f2b632'][k]; // quatro águas, garagem e carro
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.6, 0.66, 0.9, 1, '#cbc7bc');
    bloco(g, 0.12, 0.18, 0.58, 0.72, 0, 14, cp); bloco(g, 0.58, 0.26, 0.92, 0.66, 0, 11, '#eceee9');
    S(g, 0.72, 0.18, 0.28, 0, 9.5, '#c2552d'); S(g, 0.72, 0.34, 0.52, 4, 10.5, '#fff'); S(g, 0.72, 0.36, 0.5, 4.8, 9.8, VIDRO, true);
    S(g, 0.66, 0.63, 0.88, 0, 8.5, '#f7f7f4'); for (const z of [2, 4.2, 6.4]) S(g, 0.66, 0.63, 0.88, z, z + 0.5, '#bfc4c2'); E(g, 0.92, 0.36, 0.54, 4, 8.5, VIDRO, '#f3bd66');
    telhado4(g, 0.54, 0.2, 0.97, 0.72, 11, 18, ct); telhado4(g, 0.06, 0.12, 0.64, 0.78, 14, 24, ct);
    bloco(g, 0.68, 0.76, 0.84, 0.96, 1, 4, cc); bloco(g, 0.7, 0.8, 0.82, 0.92, 4, 6.4, '#bcd8e4'); arvore(g, 0.14, 0.9, 0.62, '#e58fb0');
  },
  function geminadas(g, tom3) { const tres = [['#e98a8f', '#f2c14e', '#6db7b2'], ['#8fb8de', '#f0a868', '#b7d08a'], ['#f4d58a', '#c79ad0', '#e58a6a']][tom3]; // sobradinhos coloridos, como em centros históricos
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO);
    [[tres[0], '#fff', 0.1], [tres[1], '#fff', 0.37], [tres[2], '#fff', 0.64]].forEach(([c, b, x], k) => {
      const h = [23, 26, 22][k], y = 0.76; bloco(g, x, 0.2, x + 0.27, y, 0, h, c);
      telhado(g, x - 0.01, 0.16, x + 0.28, y + 0.04, h, h + 8, '#b5603f', c);
      S(g, y, x + 0.03, x + 0.12, 0, 9, b); S(g, y, x + 0.045, x + 0.105, 0, 8.2, ['#7c3f2c', '#2c6a50', '#7a4a86'][k]);
      S(g, y, x + 0.15, x + 0.24, 3.5, 9, b); S(g, y, x + 0.165, x + 0.225, 4, 8.4, VIDRO, k !== 1);
      for (const u of [0.04, 0.155]) { S(g, y, x + u, x + u + 0.085, 12.5, 19.5, b); S(g, y, x + u + 0.015, x + u + 0.07, 13, 18.8, VIDRO, (k + (u > 0.1)) % 2 === 0); }
    });
    E(g, 0.91, 0.36, 0.6, 12, 18, VIDRO, '#f3bd66'); flores(g, 0.2, 0.92, '#f4c430');
  },
  function deVila(g, k) { // alpendre com colunas e rede
    const cp = ['#f2b5a0', '#a9d3c8', '#f3dc9a'][k], ct = ['#b85f3f', '#a5533a', '#c06a42'][k];
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.14, 0.6, 0.86, 0.86, '#b9695a'); arvore(g, 0.92, 0.18, 0.75, '#58a84c');
    bloco(g, 0.16, 0.2, 0.84, 0.6, 0, 13, cp); S(g, 0.6, 0.44, 0.56, 0, 10, '#fff'); S(g, 0.6, 0.455, 0.545, 0, 9.4, MADEIRA); for (const x of [0.22, 0.64]) { S(g, 0.6, x, x + 0.14, 4, 10.4, '#fff'); S(g, 0.6, x + 0.02, x + 0.12, 4.6, 9.8, VIDRO, true); } E(g, 0.84, 0.3, 0.48, 4.6, 10, VIDRO, '#f3bd66');
    telhado(g, 0.12, 0.12, 0.88, 0.62, 13, 23, ct, cp);
    { const [a, b] = P(0.2, 0.8, 7), [q, r] = P(0.42, 0.8, 7); forma(g, w => { w.moveTo(a, b); w.quadraticCurveTo((a + q) / 2, (b + r) / 2 + 7, q, r); w.quadraticCurveTo((a + q) / 2, (b + r) / 2 + 3.4, a, b); }, ['#f0c04a', '#e4568a', '#4a86c8'][k]); }
    poli(g, [P(0.12, 0.6, 13.5), P(0.88, 0.6, 13.5), P(0.88, 0.88, 9.6), P(0.12, 0.88, 9.6)], comNeve(tom(ct, 1.08), '#e9f1f6'));
    for (const x of [0.15, 0.42, 0.6, 0.84]) S(g, 0.86, x, x + 0.022, 0, 9.8, '#fff'); flores(g, 0.62, 0.93, '#e4568a');
  },
  function casarao(g, k) { // torre lateral e telhado inclinado
    const cp = ['#d9c7e0', '#f4ead2', '#b9cfe0'][k], ct = ['#54486a', '#6d5140', '#3d5670'][k];
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.5, 0.74, 0.62, 1, '#dccfae');
    bloco(g, 0.12, 0.12, 0.36, 0.38, 0, 38, cp); janelas(g, 0.12, 0.12, 0.36, 0.38, 26, 37, 1, 1, VIDRO, 0.5); telhado4(g, 0.09, 0.09, 0.39, 0.41, 38, 53, ct);
    bloco(g, 0.18, 0.28, 0.88, 0.74, 0, 24, cp); S(g, 0.74, 0.18, 0.88, 12, 13, '#fff'); E(g, 0.88, 0.28, 0.74, 12, 13, '#fff');
    for (const x of [0.24, 0.7]) for (const z of [3.4, 14.6]) { S(g, 0.74, x, x + 0.12, z, z + 7.4, '#fff'); S(g, 0.74, x + 0.02, x + 0.1, z + 0.6, z + 6.8, VIDRO, (z < 9) === (x < 0.5)); } S(g, 0.74, 0.5, 0.62, 0, 9.6, '#fff'); S(g, 0.74, 0.515, 0.605, 0, 9, MADEIRA); S(g, 0.74, 0.49, 0.6, 14.6, 22, VIDRO, true); E(g, 0.88, 0.42, 0.6, 14.6, 21.6, VIDRO, '#f3bd66'); E(g, 0.88, 0.42, 0.6, 3.6, 10, VIDRO);
    telhado(g, 0.14, 0.22, 0.93, 0.8, 24, 37, ct, cp); cerca(g, 0.95, 0.06, 0.48, '#fff'); cerca(g, 0.95, 0.64, 0.94, '#fff'); arvore(g, 0.9, 0.9, 0.55, '#3f8f49');
  },
  function ecologica(g, k) { // telhado verde, placas solares e horta
    const cp = ['#e8e0cc', '#cfdcc8', '#e2c9a8'][k];
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); for (let y = 0.74; y < 0.94; y += 0.07) { chao(g, 0.08, y, 0.46, y + 0.04, '#8a6444'); if (estacao !== 3) for (let x = 0.12; x < 0.45; x += 0.08) { const [a, b] = P(x, y + 0.02); elipse(g, a, b - 1.4, 1.7, 1.6, '#4f9a4e'); if (k !== 1) elipse(g, a, b - 2, 0.7, 0.7, '#e0563c'); } }
    bloco(g, 0.14, 0.16, 0.86, 0.64, 0, 14, cp, '#8fbf6a'); S(g, 0.64, 0.2, 0.44, 2, 11.5, '#9cc7d6', true); S(g, 0.64, 0.52, 0.62, 0, 10.5, '#7a9a52'); S(g, 0.64, 0.68, 0.82, 4, 11, '#9cc7d6'); E(g, 0.86, 0.26, 0.54, 4, 11, '#9cc7d6', '#f3bd66');
    for (const x of [0.22, 0.5]) { poli(g, [P(x, 0.22, 22), P(x + 0.24, 0.22, 22), P(x + 0.24, 0.48, 15), P(x, 0.48, 15)], '#dfe7ee'); for (let q = 0; q < 3; q++) poli(g, [P(x + 0.012 + q * 0.078, 0.23, 21.6), P(x + 0.078 + q * 0.078, 0.23, 21.6), P(x + 0.078 + q * 0.078, 0.47, 15.4), P(x + 0.012 + q * 0.078, 0.47, 15.4)], '#2b4f9b'); }
    arvore(g, 0.86, 0.86, 0.8, '#6aa84a');
  },
  function bangalo(g, k) { // teto de palha e deque
    const cp = ['#f6e7c8', '#a8dcd6', '#f7c9a9'][k];
    chao(g, 0.03, 0.03, 0.97, 0.97, estacao === 3 ? '#eaf1f4' : '#ead9a8'); coqueiro(g, 0.12, 0.22, 0.95); bloco(g, 0.12, 0.2, 0.9, 0.9, 0, 3, '#b98a5c'); for (let y = 0.7; y < 0.9; y += 0.05) chao(g, 0.12, y, 0.9, y + 0.008, '#96693f', 3.1);
    bloco(g, 0.2, 0.26, 0.82, 0.66, 3, 15, cp); S(g, 0.66, 0.26, 0.42, 7, 13, VIDRO, true); S(g, 0.66, 0.5, 0.64, 3, 13, '#2f8f8b'); E(g, 0.82, 0.36, 0.56, 7, 13, VIDRO, '#f3bd66');
    telhado4(g, 0.1, 0.14, 0.92, 0.8, 14, 32, '#c9a252'); if (estacao !== 3) for (const z of [18, 22, 26]) { const f = (z - 14) / 18, x0 = 0.1 + 0.28 * f, x1 = 0.92 - 0.28 * f, y = 0.8 - 0.33 * f; poli(g, [P(x0, y, z), P(x1, y, z), P(x1, y, z + 0.8), P(x0, y, z + 0.8)], '#a9833c'); }
    guardaSol(g, 0.78, 0.8, ['#e0563c', '#f2b632', '#2d6f9e'][k]);
  },
  function conteiner(g, k) { // dois contêineres cruzados
    const [c1, c2] = [['#d9603a', '#2f6f8f'], ['#f0b62e', '#4a5560'], ['#4f9f86', '#c9483d']][k];
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.08, 0.72, 0.6, 0.94, '#b98a5c');
    bloco(g, 0.1, 0.34, 0.92, 0.7, 0, 13, c1); for (let x = 0.12; x < 0.92; x += 0.045) S(g, 0.7, x, x + 0.012, 1, 12, tom(c1, 0.8)); S(g, 0.7, 0.18, 0.46, 1, 11, '#9cc7d6', true); S(g, 0.7, 0.56, 0.66, 0, 10.4, '#f4f1e8'); E(g, 0.92, 0.42, 0.62, 4, 10.6, '#9cc7d6', '#f3bd66');
    bloco(g, 0.44, 0.1, 0.8, 0.8, 13, 26, c2, tom(c2, 1.3)); for (let y = 0.12; y < 0.8; y += 0.045) E(g, 0.8, y, y + 0.012, 14, 25, tom(c2, 0.82)); S(g, 0.8, 0.48, 0.76, 15, 24, '#9cc7d6', true); E(g, 0.8, 0.3, 0.52, 16, 23, '#9cc7d6', '#f3bd66');
    const [a, b] = P(0.24, 0.5, 13); if (estacao !== 3) { elipse(g, a, b - 2.6, 4, 3.2, '#4f9a4e'); elipse(g, a + 1, b - 4, 2, 1.6, '#6fb75f'); } arvore(g, 0.84, 0.9, 0.62, '#4c9a4e');
  },
  function tijolinho(g, k) { // tijolo à vista e janelas em arco
    const cp = ['#b8604a', '#a87258', '#8f4b42'][k], ct = ['#5a5550', '#7a5a46', '#465058'][k];
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.44, 0.74, 0.58, 1, '#cbbfa8');
    bloco(g, 0.62, 0.16, 0.7, 0.26, 0, 38, tom(cp, 0.9)); bloco(g, 0.16, 0.18, 0.84, 0.74, 0, 17, cp);
    for (let z = 2; z < 17; z += 2.5) { S(g, 0.74, 0.16, 0.84, z, z + 0.4, '#d39a84'); E(g, 0.84, 0.18, 0.74, z, z + 0.4, '#c98f7a'); }
    const arco = (x, z, l, h, cor, luz) => { S(g, 0.74, x - 0.015, x + l + 0.015, z - 0.6, z + h, '#f2e6d2'); S(g, 0.74, x, x + l, z, z + h, cor, luz); const [a, b] = P(x, 0.74, z + h), [q, r] = P(x + l, 0.74, z + h); forma(g, w => { w.moveTo(a, b); w.quadraticCurveTo((a + q) / 2, (b + r) / 2 - 6, q, r); w.closePath(); }, cor, luz); };
    arco(0.22, 5, 0.13, 5.6, VIDRO, true); arco(0.45, 0, 0.12, 8.6, ['#2d6a4f', '#28507a', '#c98f2f'][k]); arco(0.66, 5, 0.13, 5.6, VIDRO, k === 1); E(g, 0.84, 0.36, 0.56, 5, 12, VIDRO, '#f3bd66');
    telhado(g, 0.11, 0.12, 0.89, 0.8, 17, 30, ct, cp); arvore(g, 0.18, 0.9, 0.7, '#e2a23b'); if (estacao < 2) for (const [x, y] of [[-3, -12], [2, -10], [0, -15]]) { const [a, b] = P(0.18, 0.9); elipse(g, a + x, b + y, 1.1, 1.1, '#f08a24'); }
  },
];

// ---------- Prédios residenciais ----------
const varandas = (g, y, a, b, z, cor) => { S(g, y + 0.05, a, b, z, z + 3.4, cor); chao(g, a, y, b, y + 0.05, tom(cor, 0.9), z + 0.4); };
const APTOS = [
  (g, q) => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); chao(g, 0.05, 0.84, 0.95, 0.95, JARDIM);
    bloco(g, 0.12, 0.12, 0.86, 0.8, 0, 45, ['#c77b58', '#b9925f', '#8f5a50'][q]); janelas(g, 0.12, 0.12, 0.86, 0.8, 9, 44, 4, 4, '#a9cfdd', 0.6);
    S(g, 0.8, 0.12, 0.86, 0, 8, '#efe3d0'); E(g, 0.86, 0.12, 0.8, 0, 8, '#efe3d0'); S(g, 0.8, 0.42, 0.56, 0, 7, '#4a5a63', true);
    for (let k = 0; k < 4; k++) varandas(g, 0.8, 0.14, 0.3, 9 + k * 8.75, '#fbf5e8');
    bloco(g, 0.09, 0.09, 0.89, 0.83, 45, 47.5, '#efe3d0'); cilindro(g, 0.36, 0.34, 47.5, 56, 5.5, '#6f9ab5'); arvore(g, 0.16, 0.92, 0.55, '#4c9a4e'); arvore(g, 0.84, 0.92, 0.55, '#4c9a4e'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.44, 0.8, 0.58, 1, PISO);
    bloco(g, 0.12, 0.12, 0.88, 0.8, 0, 50, '#f4f3ee', '#8fbf6a');
    for (let k = 0; k < 5; k++) { const z = 2 + k * 9.6; S(g, 0.8, 0.16, 0.5, z + 1, z + 7.5, '#9cc7d6', k % 2 === 0); S(g, 0.8, 0.56, 0.84, z + 1, z + 7.5, '#9cc7d6', k % 3 === 1); E(g, 0.88, 0.2, 0.44, z + 1.5, z + 7, '#9cc7d6', k % 3 === 0 && '#f3bd66'); E(g, 0.88, 0.52, 0.74, z + 1.5, z + 7, '#9cc7d6', k % 2 && '#f3bd66');
      varandas(g, 0.8, 0.16, 0.5, z, '#b98a5c'); if (k % 2) { const [a, b] = P(0.3, 0.85, z + 4); elipse(g, a, b, 5, 1.8, '#4f9a4e'); } }
    for (const [x, y] of [[0.26, 0.26], [0.66, 0.3], [0.4, 0.62]]) { const [a, b] = P(x, y, 50); elipse(g, a, b - 3, 4.5, 4, '#4f9a4e'); elipse(g, a - 1, b - 4.5, 2.6, 2.2, '#6fb75f'); } },
  (g, q) => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO);
    bloco(g, 0.1, 0.1, 0.9, 0.82, 0, 11, '#f7efe0'); S(g, 0.82, 0.15, 0.46, 1.5, 8, '#a8d4e2', true); S(g, 0.82, 0.54, 0.84, 1.5, 8, '#a8d4e2', '#ffe9b8'); toldo(g, 0.12, 0.48, 0.82, 11, '#2f7d6b', '#fff'); toldo(g, 0.52, 0.88, 0.82, 11, '#c9483d', '#fff');
    bloco(g, 0.14, 0.14, 0.86, 0.78, 11, 47, ['#9fc3cf', '#e5b7a0', '#c5cf9f'][q]); janelas(g, 0.14, 0.14, 0.86, 0.78, 12, 46, 4, 4, '#f4fbff', 0.62); bloco(g, 0.11, 0.11, 0.89, 0.81, 47, 49, '#fff'); bloco(g, 0.24, 0.24, 0.46, 0.46, 49, 56, '#e7ebea'); },
];
const TORRES = [
  (g, q) => { const cv = ['#c9714d', '#4f8a93', '#c79a3c'][q]; chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.08, 0.08, 0.92, 0.9, 0, 10, '#8d6e5c'); S(g, 0.9, 0.36, 0.64, 0, 8, '#bfe0ea', true); flores(g, 0.1, 0.95, '#f4c430');
    bloco(g, 0.18, 0.18, 0.82, 0.8, 10, 104, '#efe2cf'); janelas(g, 0.18, 0.18, 0.82, 0.8, 11, 103, 4, 11, '#86b4c6', 0.6);
    for (let k = 0; k < 11; k++) varandas(g, 0.8, 0.36, 0.64, 11 + k * 8.36, cv); bloco(g, 0.15, 0.15, 0.85, 0.83, 104, 107, cv); cilindro(g, 0.42, 0.42, 107, 116, 6, '#7aa3ba'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.08, 0.08, 0.92, 0.92, 0, 30, '#e9ecea'); janelas(g, 0.08, 0.08, 0.92, 0.92, 2, 29, 5, 3, '#7fa9bd', 0.7); chao(g, 0.1, 0.74, 0.9, 0.9, '#8fbf6a', 30.3);
    bloco(g, 0.16, 0.14, 0.84, 0.72, 30, 78, '#dfe5e6'); janelas(g, 0.16, 0.14, 0.84, 0.72, 31, 77, 4, 6, '#7fa9bd', 0.7); chao(g, 0.6, 0.16, 0.82, 0.7, '#8fbf6a', 78.3);
    bloco(g, 0.18, 0.18, 0.6, 0.66, 78, 112, '#eef1f0'); janelas(g, 0.18, 0.18, 0.6, 0.66, 79, 111, 3, 4, '#7fa9bd', 0.7); },
  (g, q) => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); coqueiro(g, 0.1, 0.94, 0.7); vidro(g, 0.16, 0.16, 0.84, 0.82, 0, 98, 11, ['#4f8a93', '#5b7fb0', '#7d8a72'][q]);
    for (let k = 1; k < 11; k += 2) { S(g, 0.82, 0.16, 0.84, k * 8.9, k * 8.9 + 1.6, '#f5f3ec'); E(g, 0.84, 0.16, 0.82, k * 8.9, k * 8.9 + 1.6, '#f5f3ec'); }
    bloco(g, 0.13, 0.13, 0.87, 0.85, 98, 101, '#f5f3ec'); chao(g, 0.3, 0.4, 0.74, 0.7, '#4fb7d8', 101.3, '#58c9e8'); bloco(g, 0.2, 0.18, 0.44, 0.34, 101, 108, '#e0ddd2'); coqueiro(g, 0.94, 0.94, 0.7); },
];

// ---------- Lojas (12 modelos) ----------
function loja(g, { parede, c1, c2 = '#ffffff', h = 17, fundo = 0.76 }) {
  chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.1, 0.14, 0.88, fundo, 0, h, parede);
  S(g, fundo, 0.15, 0.56, 2, 11, '#cdeaf2', '#ffe9b8'); S(g, fundo, 0.355, 0.365, 2, 11, tom(parede, 0.7)); S(g, fundo, 0.64, 0.8, 0, 11, '#4a4038'); S(g, fundo, 0.66, 0.78, 0.6, 10.4, '#bfe0ea', '#ffdf9c');
  E(g, 0.88, 0.26, 0.62, 4, 11, '#cdeaf2', '#f3bd66'); toldo(g, 0.1, 0.88, fundo, 15.5, c1, c2);
  for (const [a, b] of [[0.1, 0.88]]) S(g, fundo, a, b, h - 1, h + 2.5, c1);
  bloco(g, 0.24, 0.24, 0.4, 0.38, h, h + 4, '#c3c8ca');
}
const placaAlta = (g, z, cor) => { S(g, 0.7, 0.3, 0.66, z, z + 13, tom(cor, 0.8)); S(g, 0.71, 0.32, 0.64, z + 1, z + 12, '#fffaf0', '#fff4d6'); return P(0.48, 0.71, z + 6.5); };
const LOJAS = [
  g => { loja(g, { parede: '#f3dfbd', c1: '#b9692f' }); const [a, b] = placaAlta(g, 19, '#b9692f'); elipse(g, a, b, 5.6, 3.2, '#c98336', '#d9903a'); for (const k of [-2.6, 0, 2.6]) poli(g, [[a + k - 0.5, b - 1.8], [a + k + 0.5, b - 2], [a + k + 0.9, b + 1.4], [a + k, b + 1.6]], '#f6deb0', '#fff0cc'); },
  g => { loja(g, { parede: '#eef0ea', c1: '#2f8f4e', h: 19, fundo: 0.82 }); const [a, b] = placaAlta(g, 21, '#2f8f4e'); elipse(g, a, b + 0.6, 4, 3.8, '#d8412f', '#e8503c'); poli(g, [[a, b - 3], [a + 3.6, b - 5.4], [a + 1.4, b - 2.4]], '#2f8f4e', '#4fb56a');
    for (const x of [0.16, 0.3]) { bloco(g, x, 0.88, x + 0.1, 0.96, 0, 3.4, '#b88954', x < 0.2 ? '#e8503c' : '#f4b942'); } },
  g => { loja(g, { parede: '#ffffff', c1: '#1f9d8b' }); const [a, b] = placaAlta(g, 19, '#1f9d8b'); poli(g, [[a - 1.6, b - 5], [a + 1.6, b - 4.2], [a + 1.6, b + 5], [a - 1.6, b + 4.2]], '#d8412f', '#ff5a48'); poli(g, [[a - 5, b - 3], [a + 5, b + 1], [a + 5, b + 3.4], [a - 5, b - 0.4]], '#d8412f', '#ff5a48'); },
  g => { loja(g, { parede: '#5a4336', c1: '#e8dcc4', c2: '#8a5f3c', fundo: 0.62 }); guardaSol(g, 0.24, 0.86, '#d8603c'); guardaSol(g, 0.54, 0.88, '#f1e7d2'); guardaSol(g, 0.84, 0.86, '#d8603c');
    const [a, b] = P(0.48, 0.5, 26); elipse(g, a, b, 8, 7.4, '#f7efe0', '#fff0cc'); poli(g, [[a - 4, b - 2], [a + 3, b - 2], [a + 2, b + 3.6], [a - 3, b + 3.6]], '#6b4630', '#7a4c30'); elipse(g, a + 3.6, b + 0.4, 1.7, 1.5, '#6b4630', '#7a4c30'); },
  g => { loja(g, { parede: '#35507c', c1: '#f0c04a', c2: '#35507c' }); const [a, b] = placaAlta(g, 19, '#f0c04a'); poli(g, [[a - 6, b - 4.4], [a, b - 1.2], [a, b + 4.6], [a - 6, b + 1.4]], '#c2452f', '#e0563c'); poli(g, [[a, b - 1.2], [a + 6, b - 1.4], [a + 6, b + 4.2], [a, b + 4.6]], '#2d6f9e', '#4a97cc'); },
  g => { loja(g, { parede: '#f9d5de', c1: '#ef7fa0' }); const [a, b] = P(0.5, 0.5, 20); poli(g, [[a - 5, b - 8], [a + 5, b - 8], [a, b + 5]], '#d79a55', '#e8b070'); elipse(g, a - 2.8, b - 10, 4.2, 4, '#fff3dc', '#fff6e6'); elipse(g, a + 2.8, b - 10, 4.2, 4, '#f59ab4', '#ffb3c8'); elipse(g, a, b - 14, 4.2, 4, '#8a5a44', '#b07a5c'); elipse(g, a, b - 18.6, 1.4, 1.4, '#d8412f', '#ff5a48'); },
  g => { loja(g, { parede: '#a9674f', c1: '#7a2f26', c2: '#f0e6d2', fundo: 0.66 }); const [a, b] = placaAlta(g, 19, '#7a2f26'); elipse(g, a, b, 4.6, 3.6, '#e9e6dd', '#fff6e0'); elipse(g, a, b, 3, 2.3, '#c9b48a', '#ffd98a'); traco(g, [[[a - 6.4, b - 4], [a - 6.4, b + 4]], [[a + 6.4, b - 4], [a + 6.4, b + 4]]], '#5b6470', 0.9); guardaSol(g, 0.26, 0.86, '#7a2f26'); guardaSol(g, 0.62, 0.88, '#7a2f26'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.12, 0.14, 0.88, 0.72, 0, 25, '#d9d2c0'); S(g, 0.72, 0.42, 0.58, 0, 13, '#bfe0ea', true); for (const x of [0.18, 0.68]) S(g, 0.72, x, x + 0.14, 5, 18, VIDRO, x > 0.5); E(g, 0.88, 0.28, 0.6, 5, 18, VIDRO, '#e9b364'); for (const x of [0.17, 0.36, 0.64, 0.83]) cilindro(g, x, 0.77, 0, 23, 2, '#efe9da'); bloco(g, 0.1, 0.12, 0.9, 0.82, 23, 28, '#c9c0aa'); const [a, b] = P(0.5, 0.82, 25.5); elipse(g, a, b, 2.2, 2.2, '#c9983c', '#ffd35c'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, '#7d7f80'); bloco(g, 0.08, 0.08, 0.56, 0.34, 0, 13, '#e9e7df'); S(g, 0.34, 0.12, 0.52, 1, 9, '#cdeaf2', true); S(g, 0.34, 0.08, 0.56, 11, 13, '#c43a30', '#ff7a5c'); for (const x of [0.34, 0.66]) { bloco(g, x - 0.03, 0.6, x + 0.03, 0.7, 0, 7, '#d9d6cc'); S(g, 0.7, x - 0.02, x + 0.02, 3.6, 6, '#c43a30', '#ffb06b'); } for (const [x, y] of [[0.2, 0.65], [0.8, 0.65]]) { const [a, b] = P(x, y); poli(g, [[a - 1, b], [a + 1, b], [a + 1, b - 20], [a - 1, b - 20]], '#b5bac0'); } bloco(g, 0.12, 0.46, 0.88, 0.86, 20, 24, '#c43a30', '#e6e4de'); S(g, 0.86, 0.12, 0.88, 21.2, 22.6, '#f3eee0', '#fff3d6'); bloco(g, 0.46, 0.78, 0.6, 0.84, 1, 4, '#2f5f8f'); },
  g => { loja(g, { parede: '#4a5058', c1: '#c96a2a', c2: '#3a3f46', h: 22 }); S(g, 0.76, 0.15, 0.82, 12.5, 20, '#cdeaf2', '#ffe9b8'); const [a, b] = placaAlta(g, 23, '#c96a2a'); poli(g, [[a - 5, b - 0.8], [a + 5, b - 0.8], [a + 5, b + 0.8], [a - 5, b + 0.8]], '#2b2e33', '#c96a2a'); for (const s of [-4.6, 4.6]) poli(g, [[a + s - 1, b - 3.4], [a + s + 1, b - 3.4], [a + s + 1, b + 3.4], [a + s - 1, b + 3.4]], '#2b2e33', '#c96a2a'); },
  g => { loja(g, { parede: '#dfe6d2', c1: '#5a8a4a', c2: '#f3eee0' }); const [a, b] = placaAlta(g, 19, '#5a8a4a'); elipse(g, a, b + 1.4, 3, 2.3, '#6b4630', '#c98a5c'); for (const [x, y] of [[-3.4, -0.8], [-1.2, -2.8], [1.4, -2.8], [3.6, -0.8]]) elipse(g, a + x, b + y, 1.1, 1.4, '#6b4630', '#c98a5c'); },
  g => { loja(g, { parede: '#e6d9cf', c1: '#8a4a6a', c2: '#f3eee0', fundo: 0.66 }); [['#c9476a', 0.12], ['#e0b13c', 0.28], ['#e9e6f0', 0.44], ['#b06ac0', 0.6], ['#d9603a', 0.76]].forEach(([c, x], q) => { bloco(g, x, 0.78 + q % 2 * 0.06, x + 0.09, 0.86 + q % 2 * 0.06, 0, 3, '#8a5a3a'); const [a, b] = P(x + 0.045, 0.82 + q % 2 * 0.06, 4); if (estacao !== 3 || q % 2) copa(g, a, b, 3.6, 2.8, c, semente(x), 12); }); const [a, b] = placaAlta(g, 19, '#8a4a6a'); for (let k = 0; k < 6; k++) elipse(g, a + Math.cos(k * 1.047) * 2.8, b + Math.sin(k * 1.047) * 2.8, 1.7, 1.7, '#c9476a', '#ff8fb0'); elipse(g, a, b, 1.6, 1.6, '#e0b13c', '#ffe08a'); },
];
const GALERIAS = [
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.1, 0.1, 0.9, 0.78, 0, 38, '#7b2f3a'); S(g, 0.78, 0.18, 0.82, 1, 11, '#cdeaf2', '#ffe3a1'); // cinema
    bloco(g, 0.12, 0.78, 0.88, 0.92, 12, 17, '#f4c542'); for (let x = 0.15; x < 0.88; x += 0.08) { const [a, b] = P(x, 0.92, 14.5); elipse(g, a, b, 1.1, 1.1, '#fff', '#fff6d6'); }
    S(g, 0.78, 0.18, 0.44, 20, 34, '#3d7fb0', '#6fb4e8'); S(g, 0.78, 0.5, 0.82, 20, 34, '#e09040', '#ffb765'); janelas(g, 0.5, 0.1, 0.9, 0.78, 20, 34, 1, 1, '#7b2f3a', 0.1);
    bloco(g, 0.44, 0.7, 0.54, 0.8, 38, 62, '#f4c542'); for (let z = 41; z < 60; z += 5) S(g, 0.8, 0.46, 0.52, z, z + 3.4, '#7b2f3a', '#ff7b6b'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.12, 0.12, 0.88, 0.8, 0, 54, '#f1e6d2'); janelas(g, 0.12, 0.12, 0.88, 0.8, 11, 53, 5, 5, '#7fa9bd', 0.5); // hotel
    S(g, 0.8, 0.12, 0.88, 0, 10, '#7d4a3a'); S(g, 0.8, 0.4, 0.6, 0, 8.6, '#ffe3a1', true); bloco(g, 0.34, 0.8, 0.66, 0.94, 9, 11, '#c9a24a'); bloco(g, 0.09, 0.09, 0.91, 0.83, 54, 57, '#7d4a3a');
    for (let k = 0; k < 4; k++) S(g, 0.76, 0.24 + k * 0.14, 0.33 + k * 0.14, 59, 67, '#c9a24a', '#ffd35c'); coqueiro(g, 0.12, 0.95, 0.75); coqueiro(g, 0.88, 0.95, 0.75); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.08, 0.1, 0.92, 0.84, 0, 14, '#e9ecea'); // galeria
    for (let k = 0; k < 3; k++) { S(g, 0.84, 0.12 + k * 0.27, 0.34 + k * 0.27, 1, 9, '#bfe0ea', ['#ffe3a1', '#ffd0dc', '#cfeeff'][k]); toldo(g, 0.11 + k * 0.27, 0.35 + k * 0.27, 0.84, 13, ['#c9483d', '#2d6f9e', '#2f8f4e'][k], '#fff'); }
    vidro(g, 0.12, 0.14, 0.88, 0.78, 14, 44, 4, '#5a9ab0'); bloco(g, 0.09, 0.11, 0.91, 0.81, 44, 47, '#fafaf7', '#8fbf6a'); arvore(g, 0.92, 0.94, 0.5, '#4c9a4e'); },
];
const ESCRITORIOS = [
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.08, 0.08, 0.92, 0.92, 0, 10, '#e9ecea'); S(g, 0.92, 0.3, 0.7, 0, 8, '#bfe0ea', true); vidro(g, 0.16, 0.16, 0.84, 0.84, 10, 92, 10, '#2f79b5'); vidro(g, 0.26, 0.26, 0.74, 0.74, 92, 116, 3, '#3f8cc7');
    const [a, b] = P(0.5, 0.5, 116); poli(g, [[a - 0.8, b], [a + 0.8, b], [a + 0.3, b - 16], [a - 0.3, b - 16]], '#5b6470'); elipse(g, a, b - 16, 1.5, 1.5, '#d8412f', '#ff5a48'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.1, 0.1, 0.9, 0.88, 0, 100, '#5c6873'); // brises verticais
    for (let k = 0; k < 6; k++) { const x = 0.13 + k * 0.128; for (let a = 0; a < 9; a++) { S(g, 0.88, x, x + 0.09, 12 + a * 9.6, 19 + a * 9.6, '#a9cbd8', (a * 5 + k * 3 + a * k) % 11 < 4); E(g, 0.9, x, x + 0.09, 12 + a * 9.6, 19 + a * 9.6, '#a9cbd8', (a * 7 + k * 5 + a * k) % 11 < 3 && '#f3bd66'); } }
    S(g, 0.88, 0.1, 0.9, 0, 9, '#d9a441'); S(g, 0.88, 0.38, 0.62, 0, 7.6, '#fff', true); bloco(g, 0.07, 0.07, 0.93, 0.91, 100, 103, '#d9a441'); },
  g => { chao(g, 0.03, 0.03, 0.97, 0.97, PISO); vidro(g, 0.12, 0.12, 0.88, 0.88, 0, 52, 6, '#2f8f8b'); chao(g, 0.14, 0.62, 0.86, 0.86, '#8fbf6a', 52.4); vidro(g, 0.12, 0.12, 0.88, 0.6, 52, 106, 6, '#3aa39c');
    poli(g, [P(0.12, 0.6, 106), P(0.88, 0.6, 106), P(0.88, 0.12, 118), P(0.12, 0.12, 118)], '#dcebea'); poli(g, [P(0.88, 0.6, 106), P(0.88, 0.12, 106), P(0.88, 0.12, 118)], '#26746f'); S(g, 0.6, 0.3, 0.7, 98, 103, '#fff', '#c9fff5'); },
];

const PINTURA = {
  res: (g, n, v) => (n === 1 ? CASAS[v % 12] : n === 2 ? APTOS[v % 3] : TORRES[v % 3])(g, Math.floor(v / 12) % 3),
  com: (g, n, v) => (n === 1 ? LOJAS[v % 12] : n === 2 ? GALERIAS[v % 3] : ESCRITORIOS[v % 3])(g),
  ind(g, n, v) {
    const c = ['#d2ab72', '#b5765c', '#9fb0a8'][v % 3];
    chao(g, 0.03, 0.03, 0.97, 0.97, '#b5b1a6');
    if (n === 1 && v % 3) {
      bloco(g, 0.08, 0.1, 0.9, 0.56, 0, 18, c); S(g, 0.56, 0.14, 0.4, 0, 12, '#4d565c'); S(g, 0.56, 0.5, 0.76, 0, 12, '#4d565c', '#ffcf86'); telhado(g, 0.05, 0.07, 0.93, 0.6, 18, 25, '#7f8d97', c);
      if (v % 3 === 1) [['#b5483a', 0.1, 0], ['#3b638c', 0.5, 0], ['#c9983c', 0.3, 7]].forEach(([q, x, z]) => { bloco(g, x, 0.7, x + 0.36, 0.86, z, z + 7, q); for (let u = x + 0.02; u < x + 0.35; u += 0.04) S(g, 0.86, u, u + 0.01, z + 0.8, z + 6.4, tom(q, 0.75)); });
      else for (const [y, z] of [[0.7, 0], [0.8, 0], [0.9, 0], [0.75, 3.6], [0.85, 3.6]]) { bloco(g, 0.12, y - 0.045, 0.7, y + 0.045, z, z + 3.6, '#8a6444'); elipse(g, ...P(0.7, y, z + 1.8), 1.6, 1.9, '#d8b98a'); }
    } else if (n === 1) {
      bloco(g, 0.1, 0.14, 0.88, 0.8, 0, 16, c); S(g, 0.8, 0.16, 0.44, 0, 12, '#59636b'); for (const z of [3, 6, 9]) S(g, 0.8, 0.16, 0.44, z, z + 0.7, '#7c878f'); S(g, 0.8, 0.54, 0.8, 6, 12, VIDRO, true); E(g, 0.88, 0.3, 0.64, 6, 12, VIDRO, '#f3bd66');
      telhado(g, 0.07, 0.1, 0.91, 0.85, 16, 23, '#7f8d97', c); bloco(g, 0.6, 0.86, 0.72, 0.95, 0, 5, '#b88954'); bloco(g, 0.75, 0.87, 0.84, 0.95, 0, 4, '#c99a63');
    } else {
      if (n === 3) { cilindro(g, 0.18, 0.18, 0, 70, 5, '#e4ddd2'); elipse(g, ...P(0.18, 0.18, 71), 1.3, 1.3, '#d8412f', '#ff5a48'); }
      cilindro(g, 0.42, 0.16, 0, 56, 4.5, '#c26548');
      bloco(g, 0.08, 0.3, 0.92, 0.9, 0, 23, c); janelas(g, 0.08, 0.3, 0.92, 0.9, 9, 21, 5, 1, '#a9cbd8', 0.7); S(g, 0.9, 0.14, 0.32, 0, 8, '#59636b'); S(g, 0.9, 0.4, 0.58, 0, 8, '#59636b', '#ffcf6b');
      if (n === 2 && v % 3 === 1) for (const x of [0.62, 0.78, 0.94]) cilindro(g, x, 0.18, 0, 30, 5.4, '#b87a4a');
      for (let k = 0; k < 3; k++) telhado(g, 0.08, 0.3 + k * 0.2, 0.92, 0.5 + k * 0.2, 23, 31, '#7f8d97', c);
      if (n === 3) { cilindro(g, 0.86, 0.18, 0, 28, 8.5, '#eceeea'); bloco(g, 0.26, 0.42, 0.6, 0.7, 28, 45, '#d99a3c'); S(g, 0.7, 0.32, 0.54, 33, 40, VIDRO, true); }
    }
  },
  eolica(g) {
    chao(g, 0.05, 0.05, 0.95, 0.95, JARDIM); chao(g, 0.36, 0.36, 0.64, 0.64, PISO); const [a, b] = P(0.5, 0.5);
    poli(g, [[a - 2.6, b], [a + 2.6, b], [a + 1.3, b - 78], [a - 1.3, b - 78]], '#f4f6f6'); poli(g, [[a + 0.4, b], [a + 2.6, b], [a + 1.3, b - 78], [a + 0.2, b - 78]], '#c7cfd3'); flores(g, 0.1, 0.84, '#fff');
  },
  carvao(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#96928a'); cilindro(g, 0.2, 0.22, 0, 80, 6, '#d8d1c7'); cilindro(g, 0.5, 0.16, 0, 80, 6, '#d8d1c7');
    bloco(g, 0.08, 0.38, 0.7, 0.92, 0, 34, '#8d6b5c'); janelas(g, 0.08, 0.38, 0.7, 0.92, 6, 32, 4, 2, '#c5b49e'); bloco(g, 0.06, 0.36, 0.72, 0.94, 34, 36, '#6d5348'); cilindro(g, 0.83, 0.75, 0, 8, 9, '#3b3835');
  },
  solar(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#a7c47a');
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) {
      const y = 0.1 + k * 0.29, x = 0.08 + j * 0.45; poli(g, [P(x, y, 13), P(x + 0.4, y, 13), P(x + 0.4, y + 0.22, 3), P(x, y + 0.22, 3)], '#e4ebf2');
      for (let q = 0; q < 4; q++) poli(g, [P(x + q * 0.1 + 0.008, y + 0.01, 12.5), P(x + q * 0.1 + 0.092, y + 0.01, 12.5), P(x + q * 0.1 + 0.092, y + 0.21, 3.5), P(x + q * 0.1 + 0.008, y + 0.21, 3.5)], q % 2 ? '#274a94' : '#2f58a8');
    }
  },
  caixa(g) {
    chao(g, 0.05, 0.05, 0.95, 0.95, JARDIM); for (const [x, y] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) { const [a, b] = P(x, y); poli(g, [[a - 1.2, b], [a + 1.2, b], [a + 1.2, b - 36], [a - 1.2, b - 36]], '#8b959b'); }
    cilindro(g, 0.5, 0.5, 32, 56, 17, '#eef1f0'); const [a, b] = P(0.5, 0.5, 56), m = P(0.5, 0.5, 42)[1];
    forma(g, q => { q.ellipse(a, m, 17, 8.5, 0, 0, Math.PI); q.lineTo(a - 17, m - 6); q.ellipse(a, m - 6, 17, 8.5, 0, Math.PI, 0, true); }, '#2f79b5');
    poli(g, [[a - 17, b], [a, b + 8], [a + 17, b], [a, b - 12]], '#4a86a8'); poli(g, [[a, b + 8], [a + 17, b], [a, b - 12]], '#376a88');
  },
  tratamento(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.08, 0.08, 0.5, 0.42, 0, 20, '#f1f1ea'); janelas(g, 0.08, 0.08, 0.5, 0.42, 5, 17, 2, 1, VIDRO); telhado4(g, 0.05, 0.05, 0.53, 0.45, 20, 27, '#3c7ea8');
    for (const [x, y] of [[0.74, 0.28], [0.28, 0.74], [0.72, 0.74]]) { cilindro(g, x, y, 0, 6, 11.5, '#dcdfd9'); const [a, b] = P(x, y, 6); elipse(g, a, b, 9.5, 4.7, '#3f9cc9', '#4fb7e0'); elipse(g, a - 2, b - 1, 3.4, 1, '#8fd0e8'); }
  },
  metro(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); chao(g, 0.2, 0.36, 0.74, 0.7, '#2d3238'); for (let k = 0; k < 6; k++) chao(g, 0.24 + k * 0.075, 0.38, 0.29 + k * 0.075, 0.68, tom('#8f939a', 1 - k * 0.12), 0, k > 3 && '#ffe0a6');
    bloco(g, 0.18, 0.3, 0.22, 0.74, 0, 7, '#9aa1a6'); bloco(g, 0.18, 0.3, 0.76, 0.34, 0, 7, '#9aa1a6'); bloco(g, 0.18, 0.7, 0.76, 0.74, 0, 7, '#8cc0d4');
    for (const y of [0.32, 0.72]) for (const x of [0.2, 0.74]) { const [a, b] = P(x, y); poli(g, [[a - 0.7, b], [a + 0.7, b], [a + 0.7, b - 20], [a - 0.7, b - 20]], '#5b6470'); }
    bloco(g, 0.14, 0.26, 0.8, 0.78, 20, 22, '#d5dadc'); const [a, b] = P(0.88, 0.88); poli(g, [[a - 0.8, b], [a + 0.8, b], [a + 0.8, b - 30], [a - 0.8, b - 30]], '#5b6470'); poli(g, [[a - 5.5, b - 40], [a + 5.5, b - 40], [a + 5.5, b - 29], [a - 5.5, b - 29]], '#1f4fa8', '#4f7fe0'); poli(g, [[a - 3.6, b - 31], [a - 3.6, b - 38], [a - 2, b - 38], [a, b - 34.6], [a + 2, b - 38], [a + 3.6, b - 38], [a + 3.6, b - 31], [a + 2.1, b - 31], [a + 2.1, b - 35], [a, b - 32], [a - 2.1, b - 35], [a - 2.1, b - 31]], '#fff', '#fff'); arvore(g, 0.12, 0.88, 0.6, '#4c9a4e');
  },
  hidreletrica(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#9b9a92'); chao(g, 0.06, 0.06, 0.94, 0.3, '#4a7f95'); bloco(g, 0.05, 0.3, 0.95, 0.46, 0, 30, '#c9c7be');
    for (let k = 0; k < 4; k++) { const x = 0.12 + k * 0.21; poli(g, [P(x, 0.46, 24), P(x + 0.12, 0.46, 24), P(x + 0.12, 0.62, 0), P(x, 0.62, 0)], '#dfe9ed'); poli(g, [P(x + 0.03, 0.47, 23), P(x + 0.06, 0.47, 23), P(x + 0.06, 0.62, 0), P(x + 0.03, 0.62, 0)], '#a9c6d2'); bloco(g, x - 0.05, 0.42, x - 0.01, 0.6, 0, 32, '#b5b3aa'); }
    chao(g, 0.06, 0.62, 0.94, 0.94, '#5a8fa3'); for (let k = 0; k < 5; k++) elipse(g, ...P(0.14 + k * 0.18, 0.66), 5, 1.8, '#e6eff2'); bloco(g, 0.58, 0.72, 0.92, 0.92, 0, 14, '#d9d6cc'); janelas(g, 0.58, 0.72, 0.92, 0.92, 4, 12, 3, 1, VIDRO);
    for (const x of [0.2, 0.42]) { const [a, b] = P(x, 0.84); traco(g, [[[a - 3, b], [a, b - 24]], [[a + 3, b], [a, b - 24]], [[a - 5, b - 19], [a + 5, b - 19]], [[a - 2, b - 9], [a + 2, b - 9]]], '#5d666c', 0.8); }
  },
  reciclagem(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#aaa79c'); bloco(g, 0.08, 0.08, 0.82, 0.5, 0, 22, '#7f9a86'); S(g, 0.5, 0.14, 0.4, 0, 15, '#39434a'); S(g, 0.5, 0.5, 0.76, 0, 15, '#39434a', '#ffcf86'); telhado(g, 0.05, 0.05, 0.85, 0.53, 22, 29, '#8b979c', '#7f9a86');
    ['#2f6fb0', '#c43a30', '#3c8f4c', '#d8a92c'].forEach((c, k) => bloco(g, 0.1 + k * 0.2, 0.6, 0.24 + k * 0.2, 0.7, 0, 7, c)); for (const [x, y, c] of [[0.2, 0.86, '#8f8a7c'], [0.42, 0.88, '#6f8796'], [0.62, 0.86, '#a08a62']]) copa(g, P(x, y)[0], P(x, y)[1] - 2.5, 7, 4, c, semente(x), 16);
    bloco(g, 0.78, 0.78, 0.92, 0.94, 1, 8, '#3c8f4c');
  },
  posto(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); chao(g, 0.06, 0.78, 0.94, 0.94, JARDIM); bloco(g, 0.12, 0.16, 0.88, 0.7, 0, 16, '#f1f1ec'); S(g, 0.7, 0.12, 0.88, 12.5, 14.5, '#3f8f86'); E(g, 0.88, 0.16, 0.7, 12.5, 14.5, '#3f8f86');
    S(g, 0.7, 0.42, 0.58, 0, 10, '#bfe0ea', true); for (const x of [0.18, 0.66]) S(g, 0.7, x, x + 0.16, 4, 10, VIDRO, x < 0.5); E(g, 0.88, 0.28, 0.56, 4, 10, VIDRO, '#e9b364'); bloco(g, 0.38, 0.7, 0.62, 0.82, 11, 12.4, '#3f8f86');
    bloco(g, 0.4, 0.5, 0.6, 0.54, 16, 27, '#ffffff'); S(g, 0.54, 0.47, 0.53, 18, 25.5, '#c9362c', '#ff6a5c'); S(g, 0.54, 0.43, 0.57, 20.6, 22.9, '#c9362c', '#ff6a5c'); arvore(g, 0.14, 0.86, 0.6, '#4c9a4e'); arvore(g, 0.86, 0.88, 0.5, '#58a84c');
  },
  biblioteca(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.1, 0.1, 0.9, 0.7, 0, 24, '#a9674f'); janelas(g, 0.1, 0.1, 0.9, 0.7, 2, 22, 5, 2, VIDRO, 0.5); S(g, 0.7, 0.4, 0.6, 0, 11, '#e8e2d2'); S(g, 0.7, 0.44, 0.56, 0, 9.4, '#4a3a2c', true); bloco(g, 0.08, 0.08, 0.92, 0.72, 24, 26, '#e8e2d2');
    for (let k = 0; k < 3; k++) bloco(g, 0.36, 0.72, 0.64, 0.86 - k * 0.04, k, k + 1, '#cfc9ba'); [['#a8463a', 0.2], ['#3b638c', 0.27], ['#c9983c', 0.34]].forEach(([c, x]) => bloco(g, x, 0.78, x + 0.05, 0.9, 0, 9, c)); arvore(g, 0.84, 0.88, 0.75, '#4c9a4e');
  },
  prefeitura(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); chao(g, 0.06, 0.8, 0.4, 0.95, JARDIM); chao(g, 0.6, 0.8, 0.94, 0.95, JARDIM); bloco(g, 0.08, 0.12, 0.92, 0.68, 0, 28, '#ece4d0'); janelas(g, 0.08, 0.12, 0.92, 0.68, 3, 27, 7, 2, VIDRO, 0.46); bloco(g, 0.06, 0.1, 0.94, 0.7, 28, 30, '#d8cfb8');
    for (let k = 0; k < 4; k++) bloco(g, 0.32, 0.7, 0.68, 0.86 - k * 0.03, k, k + 1, '#cfc9ba'); for (let k = 0; k < 5; k++) cilindro(g, 0.35 + k * 0.075, 0.76, 4, 25, 1.4, '#f3eedf'); telhado(g, 0.3, 0.6, 0.7, 0.8, 25, 34, '#d8cfb8', '#ece4d0');
    bloco(g, 0.4, 0.3, 0.6, 0.5, 30, 50, '#ece4d0'); S(g, 0.5, 0.45, 0.55, 40, 47, '#fbfaf4', '#fff0cf'); cilindro(g, 0.5, 0.4, 50, 54, 6, '#d8cfb8'); const [a, b] = P(0.5, 0.4, 54); forma(g, q => { q.ellipse(a, b, 6.4, 7.5, 0, Math.PI, 0); q.ellipse(a, b, 6.4, 3, 0, 0, Math.PI); }, degrade(g, [a - 6, b], [a + 6, b], '#8fae9f', '#46655a')); bandeira(g, 0.86, 0.9, 34, '#2f8f4e'); arvore(g, 0.14, 0.88, 0.6, '#3f8f49');
  },
  universidade(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.46, 0.4, 0.54, 1, '#d8cfb8'); bloco(g, 0.06, 0.06, 0.94, 0.36, 0, 34, '#b8604a'); janelas(g, 0.06, 0.06, 0.94, 0.36, 3, 33, 8, 3, VIDRO, 0.5); telhado(g, 0.04, 0.04, 0.96, 0.39, 34, 44, '#5a5550', '#b8604a');
    bloco(g, 0.06, 0.36, 0.3, 0.86, 0, 24, '#b8604a'); janelas(g, 0.06, 0.36, 0.3, 0.86, 3, 23, 3, 2, VIDRO, 0.5); telhado4(g, 0.03, 0.34, 0.33, 0.89, 24, 33, '#5a5550'); bloco(g, 0.42, 0.28, 0.58, 0.44, 0, 62, '#ece4d0'); S(g, 0.44, 0.45, 0.55, 46, 55, '#fbfaf4', '#fff0cf'); S(g, 0.44, 0.45, 0.55, 0, 12, '#4a3a2c', true); telhado4(g, 0.4, 0.26, 0.6, 0.46, 62, 76, '#5a5550');
    vidro(g, 0.66, 0.5, 0.94, 0.84, 0, 26, 3, '#5a8aa0'); arvore(g, 0.4, 0.66, 0.7, '#4c9a4e'); arvore(g, 0.42, 0.9, 0.6, '#58a84c'); arvore(g, 0.6, 0.92, 0.6, '#e2a23b');
  },
  quadra(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, JARDIM); chao(g, 0.08, 0.1, 0.92, 0.62, '#4f7f5c'); chao(g, 0.12, 0.14, 0.88, 0.58, '#b0644a'); const linha = (...p) => traco(g, p, 'rgba(250,248,240,.85)', 0.7);
    linha([P(0.14, 0.16), P(0.86, 0.16)], [P(0.86, 0.16), P(0.86, 0.56)], [P(0.86, 0.56), P(0.14, 0.56)], [P(0.14, 0.56), P(0.14, 0.16)], [P(0.5, 0.16), P(0.5, 0.56)]); if (!sombras) { g.beginPath(); g.ellipse(...P(0.5, 0.36), 5, 2.5, 0, 0, 7); g.stroke(); }
    for (const x of [0.14, 0.86]) { const [a, b] = P(x, 0.36); poli(g, [[a - 0.6, b], [a + 0.6, b], [a + 0.6, b - 15], [a - 0.6, b - 15]], '#5b6470'); E(g, x, 0.29, 0.43, 13, 20, '#f4f4f0'); }
    for (const [x, y] of [[0.08, 0.1], [0.92, 0.1], [0.08, 0.62], [0.92, 0.62]]) { const [a, b] = P(x, y); traco(g, [[[a, b], [a, b - 28]]], '#5b6470', 1); poli(g, [[a - 3, b - 30], [a + 3, b - 30], [a + 3, b - 27], [a - 3, b - 27]], '#e9ecea', '#fff6dc'); }
    chao(g, 0.12, 0.7, 0.6, 0.92, '#b9b7af'); poli(g, [P(0.12, 0.7, 8), P(0.12, 0.92, 8), P(0.26, 0.92, 0), P(0.26, 0.7, 0)], '#d0cec6'); poli(g, [P(0.6, 0.7, 7), P(0.6, 0.92, 7), P(0.48, 0.92, 0), P(0.48, 0.7, 0)], '#a5a39b'); arvore(g, 0.8, 0.82, 0.9, '#4c9a4e');
  },
  parque(g) {
    chao(g, 0.01, 0.01, 0.99, 0.99, '#7dbb5e'); const [a, b] = P(0.56, 0.54); if (!sombras) { g.beginPath(); g.ellipse(a, b, 24, 11.5, -0.08, 0, 7); g.strokeStyle = natural('#d8c9a2'); g.lineWidth = 2.6; g.stroke(); }
    elipse(g, a, b, 16.5, 7.6, '#8f8a68'); forma(g, q => q.ellipse(a, b, 15, 6.6, 0, 0, 7), degrade(g, [a, b - 7], [a, b + 7], estacao === 3 ? '#c9d8df' : '#8fb0ba', estacao === 3 ? '#a9c0ca' : '#3f6b78')); traco(g, [[[a - 8, b - 1], [a - 2, b - 1.4]], [[a + 1, b + 2.4], [a + 8, b + 2]]], 'rgba(255,255,255,.5)', 0.6);
    for (const [x, y, s, c] of [[0.12, 0.12, 1.2, '#3f8f49'], [0.4, 0.08, 1, '#58a84c'], [0.72, 0.1, 1.15, '#4c9a4e'], [0.1, 0.42, 1.1, '#e58fb0'], [0.92, 0.3, 0.9, '#3f8f49'], [0.12, 0.74, 1.2, '#58a84c'], [0.3, 0.92, 0.95, '#e2a23b'], [0.92, 0.74, 1, '#4c9a4e'], [0.7, 0.94, 0.9, '#3f8f49']]) arvore(g, x, y, s, c);
    bloco(g, 0.46, 0.84, 0.58, 0.88, 1.5, 2.6, '#8a5a3a');
  },
  igreja(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.2, 0.2, 0.86, 0.66, 0, 28, '#f1ead8'); for (const x of [0.46, 0.6, 0.74]) S(g, 0.66, x, x + 0.06, 9, 21, VIDRO, '#ffb765'); telhado(g, 0.18, 0.16, 0.89, 0.7, 28, 44, '#a5553f', '#f1ead8');
    E(g, 0.86, 0.36, 0.5, 0, 13, '#5c3f2a'); E(g, 0.86, 0.38, 0.48, 18, 27, VIDRO, '#ffb765'); for (let k = 0; k < 3; k++) bloco(g, 0.88, 0.32, 0.98 - k * 0.03, 0.54, k, k + 1, '#cfc9ba');
    bloco(g, 0.16, 0.5, 0.4, 0.74, 0, 54, '#f1ead8'); S(g, 0.74, 0.23, 0.33, 0, 12, '#5c3f2a'); S(g, 0.74, 0.24, 0.32, 38, 49, '#3a332c'); E(g, 0.4, 0.58, 0.66, 38, 49, '#3a332c'); S(g, 0.74, 0.24, 0.32, 22, 29, '#fbfaf4', '#fff0cf'); bloco(g, 0.14, 0.48, 0.42, 0.76, 54, 56, '#d9c9a2'); telhado4(g, 0.15, 0.49, 0.41, 0.75, 56, 82, '#6f7f86');
    const [a, b] = P(0.28, 0.62, 82); traco(g, [[[a, b + 2], [a, b - 8]], [[a - 2.6, b - 5], [a + 2.6, b - 5]]], '#c9a24a', 1); arvore(g, 0.62, 0.9, 0.7, '#4c9a4e'); flores(g, 0.44, 0.92, '#e4568a');
  },
  mercado(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.08, 0.12, 0.92, 0.72, 0, 24, '#d8b476'); for (let k = 0; k < 5; k++) { const x = 0.12 + k * 0.16; S(g, 0.72, x, x + 0.11, 0, 12, '#3b2f26', k % 2 ? true : '#ffe0a6'); S(g, 0.72, x, x + 0.11, 14, 20, VIDRO, k % 2 === 0); } E(g, 0.92, 0.3, 0.54, 0, 15, '#3b2f26', '#e9b364');
    telhado(g, 0.05, 0.08, 0.95, 0.76, 24, 38, '#6b7f78', '#d8b476'); bloco(g, 0.3, 0.36, 0.7, 0.48, 35, 42, '#cdeaf2'); telhado(g, 0.27, 0.33, 0.73, 0.51, 42, 48, '#6b7f78', '#d8b476'); [['#b5483a', 0.1], ['#3f7a4e', 0.34], ['#c9983c', 0.58]].forEach(([c, x]) => { toldo(g, x, x + 0.2, 0.8, 9, c, '#f3eee0'); bloco(g, x + 0.02, 0.84, x + 0.18, 0.92, 0, 3.6, '#8a5a3a', c); });
  },
  museu(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); chao(g, 0.08, 0.76, 0.92, 0.94, '#5a8fa3', 0, 'rgba(90,170,210,.5)'); bloco(g, 0.1, 0.14, 0.9, 0.68, 0, 8, '#5d6266'); S(g, 0.68, 0.14, 0.86, 0.6, 7.6, '#cdeaf2', true); E(g, 0.9, 0.18, 0.64, 0.6, 7.6, '#cdeaf2', '#e9b364');
    bloco(g, 0.05, 0.08, 0.95, 0.74, 8, 27, '#e6e4de'); for (const x of [0.12, 0.88]) S(g, 0.745, x - 0.025, x + 0.025, 0, 29, '#a5372c'); traco(g, [0.3, 0.5, 0.7].map(x => [P(x, 0.74, 8), P(x, 0.74, 27)]), 'rgba(30,34,38,.2)', 0.5); const [a, b] = P(0.5, 0.86); elipse(g, a, b, 3, 1.5, '#8f8a7c'); poli(g, [[a - 1.6, b], [a - 3, b - 9], [a + 1, b - 14], [a + 2.8, b - 6], [a + 1.4, b]], '#a5372c');
  },
  teatro(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.12, 0.08, 0.88, 0.5, 0, 46, '#d8c39a'); janelas(g, 0.12, 0.08, 0.88, 0.5, 28, 44, 5, 1, VIDRO, 0.4); bloco(g, 0.1, 0.3, 0.9, 0.76, 0, 28, '#e8dcbe'); for (let k = 0; k < 5; k++) { S(g, 0.76, 0.15 + k * 0.146, 0.25 + k * 0.146, 0, 11, '#5c3f2a', '#ffcf86'); S(g, 0.76, 0.16 + k * 0.146, 0.24 + k * 0.146, 14, 23, VIDRO, k % 2 === 0); } for (let k = 0; k < 6; k++) cilindro(g, 0.125 + k * 0.15, 0.79, 12, 25, 1.2, '#f3eedf');
    bloco(g, 0.08, 0.28, 0.92, 0.82, 25, 28, '#f3eedf'); const [a, b] = P(0.5, 0.5, 28); forma(g, q => { q.ellipse(a, b, 13, 15, 0, Math.PI, 0); q.ellipse(a, b, 13, 6, 0, 0, Math.PI); }, degrade(g, [a - 13, b], [a + 13, b], '#a9c4b4', '#3f5f52')); traco(g, [[[a, b - 15], [a, b - 21]]], '#c9a24a', 1.2); bloco(g, 0.3, 0.84, 0.7, 0.92, 0, 1.6, '#cfc9ba');
  },
  roda(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); bloco(g, 0.1, 0.72, 0.32, 0.9, 0, 9, '#c9a24a'); toldo(g, 0.08, 0.34, 0.9, 12, '#b5483a', '#f3eee0'); const [a, b] = P(0.5, 0.5); traco(g, [[[a - 14, b + 3], [a, b - 46]], [[a + 14, b + 3], [a, b - 46]], [[a - 8, b - 6], [a, b - 46]], [[a + 8, b - 6], [a, b - 46]]], '#dfe3e5', 1.8);
    if (sombras) sombras.push([0, 1, 2, 3, 4, 5, 6, 7].map(k => [a + 24 + Math.cos(k * 0.785) * 18, b + 4 + Math.sin(k * 0.785) * 9])); bloco(g, 0.4, 0.44, 0.6, 0.56, 0, 3, '#8f9699'); arvore(g, 0.88, 0.8, 0.7, '#4c9a4e'); arvore(g, 0.14, 0.2, 0.8, '#3f8f49');
  },
  aeroporto(g) {
    chao(g, 0.01, 0.01, 0.99, 0.99, '#8f8f88'); chao(g, 0.01, 0.66, 0.99, 0.95, '#43474c'); for (let k = 0; k < 6; k++) chao(g, 0.08 + k * 0.155, 0.795, 0.16 + k * 0.155, 0.815, '#e9e6da', 0, 'rgba(255,240,200,.7)'); for (let k = 0; k < 4; k++) chao(g, 0.03, 0.69 + k * 0.065, 0.06, 0.72 + k * 0.065, '#e9e6da');
    vidro(g, 0.06, 0.08, 0.66, 0.32, 0, 17, 2, '#5a8aa0'); bloco(g, 0.04, 0.06, 0.68, 0.36, 17, 20, '#e9ecea'); cilindro(g, 0.84, 0.2, 0, 46, 3.6, '#d9dcda'); cilindro(g, 0.84, 0.2, 44, 52, 7, '#4a5a63'); cilindro(g, 0.84, 0.2, 52, 54, 7.6, '#e9ecea');
    g.save(); g.translate(...P(0.44, 0.52)); aviao(g, 1, 0); g.restore();
  },
  ponto(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); for (const x of [0.22, 0.78]) { const [a, b] = P(x, 0.35); poli(g, [[a - 1, b], [a + 1, b], [a + 1, b - 20], [a - 1, b - 20]], '#5b6470'); }
    S(g, 0.35, 0.22, 0.78, 4, 18, '#b5dbe6', '#dff2ff'); bloco(g, 0.3, 0.42, 0.7, 0.54, 4, 6, '#9a6b43'); bloco(g, 0.14, 0.26, 0.86, 0.68, 20, 23, '#f2b632');
    const [a, b] = P(0.88, 0.82); poli(g, [[a - 0.8, b], [a + 0.8, b], [a + 0.8, b - 28], [a - 0.8, b - 28]], '#5b6470'); poli(g, [[a - 6, b - 37], [a + 6, b - 37], [a + 6, b - 26], [a - 6, b - 26]], '#1c45a0', '#3f74e0'); poli(g, [[a - 3.5, b - 34.5], [a + 3.5, b - 34.5], [a + 3.5, b - 29.5], [a - 3.5, b - 29.5]], '#fff', '#fff'); arvore(g, 0.12, 0.88, 0.5, '#4c9a4e');
  },
  praca(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#7dbb5e'); chao(g, 0.42, 0.03, 0.58, 0.97, '#e8dcbd'); chao(g, 0.03, 0.42, 0.97, 0.58, '#e8dcbd'); elipse(g, ...P(0.5, 0.5), 15, 7.5, '#e8dcbd');
    arvore(g, 0.2, 0.2, 1.05, '#3f9a4d'); cilindro(g, 0.5, 0.5, 0, 3.4, 10, '#dcd9cf'); const [a, b] = P(0.5, 0.5, 3.4); elipse(g, a, b, 8, 4, '#5db8dd', '#6fd3f5'); poli(g, [[a - 0.8, b], [a + 0.8, b], [a + 0.5, b - 9], [a - 0.5, b - 9]], '#c9eaf5', '#dff6ff'); elipse(g, a, b - 9, 3, 1.5, '#dff4fb', '#dff6ff');
    arvore(g, 0.8, 0.22, 0.95, '#58a84c'); for (const [x, y] of [[0.3, 0.62], [0.62, 0.3]]) bloco(g, x - 0.07, y, x + 0.07, y + 0.05, 1.5, 3, '#9a6b43'); arvore(g, 0.2, 0.8, 0.9, '#e58fb0'); arvore(g, 0.8, 0.8, 1, '#e2a23b'); flores(g, 0.62, 0.66, '#e4568a'); flores(g, 0.2, 0.62, '#f4c430');
  },
  escola(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#ddceaa'); bloco(g, 0.08, 0.08, 0.92, 0.46, 0, 25, '#f5cf7a'); janelas(g, 0.08, 0.08, 0.92, 0.46, 2, 24, 5, 2, '#8fc0d4'); S(g, 0.46, 0.44, 0.56, 0, 10, '#2d6f9e');
    telhado(g, 0.05, 0.05, 0.95, 0.5, 25, 35, '#bf5139', '#f5cf7a'); chao(g, 0.12, 0.58, 0.7, 0.92, '#4f9f86'); chao(g, 0.405, 0.58, 0.415, 0.92, '#fff'); const [a, b] = P(0.41, 0.75); elipse(g, a, b, 5, 2.5, '#fff'); elipse(g, a, b, 4.2, 2, '#4f9f86'); bandeira(g, 0.84, 0.74, 32, '#2f9e55');
  },
  policia(g) { // delegacia: prédio azul e branco, pátio de viaturas e torre de rádio
    chao(g, 0.02, 0.02, 0.98, 0.98, '#8f959b'); chao(g, 0.04, 0.72, 0.96, 0.96, '#5b6168'); for (const x of [0.08, 0.3, 0.52, 0.74]) chao(g, x, 0.74, x + 0.012, 0.95, '#ffffff');
    bloco(g, 0.08, 0.08, 0.92, 0.66, 0, 30, '#f4f7fc', '#cfd8e4'); janelas(g, 0.08, 0.08, 0.92, 0.66, 13, 29, 5, 1, '#7fb3cc', 0.66); bloco(g, 0.06, 0.06, 0.94, 0.68, 9.5, 12, '#1f56c4'); bloco(g, 0.06, 0.06, 0.94, 0.68, 30, 33, '#1f56c4');
    bloco(g, 0.12, 0.12, 0.5, 0.52, 33, 46, '#f4f7fc', '#1f56c4'); janelas(g, 0.12, 0.12, 0.5, 0.52, 35, 45, 3, 1, '#7fb3cc', 0.7);
    bloco(g, 0.36, 0.66, 0.64, 0.74, 10, 12, '#1f56c4'); S(g, 0.66, 0.42, 0.58, 0, 9, '#7fb3cc', true); for (const x of [0.38, 0.61]) bloco(g, x, 0.71, x + 0.02, 0.73, 0, 10, '#ffffff');
    S(g, 0.675, 0.4, 0.6, 14, 27, '#ffd23c', '#ffe27a'); S(g, 0.68, 0.43, 0.57, 16, 25, '#1f56c4', '#4a86ff');
    bloco(g, 0.56, 0.24, 0.66, 0.34, 33, 38, '#e8322a'); bloco(g, 0.66, 0.24, 0.76, 0.34, 33, 38, '#2f7bff'); cilindro(g, 0.84, 0.16, 33, 66, 1.1, '#c9d0d6'); bloco(g, 0.82, 0.14, 0.86, 0.18, 66, 69, '#e8322a');
    for (const x of [0.12, 0.34]) { bloco(g, x, 0.77, x + 0.14, 0.93, 1, 4.4, '#ffffff'); bloco(g, x + 0.02, 0.8, x + 0.12, 0.88, 4.4, 7.2, '#1f56c4', '#ffffff'); bloco(g, x + 0.03, 0.83, x + 0.11, 0.85, 7.2, 8.4, '#e8322a'); } bandeira(g, 0.92, 0.9, 30, '#2f9e55');
  },
  bombeiros(g) { // quartel: três portões, torre de treino e caminhões na frente
    chao(g, 0.02, 0.02, 0.98, 0.98, '#8f959b'); chao(g, 0.06, 0.68, 0.94, 0.97, '#5b6168');
    bloco(g, 0.06, 0.22, 0.94, 0.66, 0, 22, '#e23a2c', '#b9bfc4'); S(g, 0.66, 0.06, 0.94, 17.5, 20.5, '#fff5e2'); for (const x of [0.1, 0.38, 0.66]) { S(g, 0.66, x, x + 0.24, 0, 15.5, '#fff5e2'); S(g, 0.66, x + 0.025, x + 0.215, 0, 14, '#dfe5e8'); for (const z of [3, 6]) S(g, 0.66, x + 0.025, x + 0.215, z, z + 0.7, '#a9b1b6'); S(g, 0.66, x + 0.04, x + 0.2, 9, 12.6, '#7fb3cc', true); }
    bloco(g, 0.04, 0.2, 0.96, 0.68, 22, 24.5, '#fff5e2'); bloco(g, 0.32, 0.24, 0.9, 0.56, 24.5, 38, '#e23a2c', '#b9bfc4'); janelas(g, 0.32, 0.24, 0.9, 0.56, 26, 37, 4, 1, '#7fb3cc', 0.6);
    bloco(g, 0.06, 0.04, 0.3, 0.3, 0, 66, '#c9281d'); janelas(g, 0.06, 0.04, 0.3, 0.3, 30, 60, 1, 3, '#7fb3cc', 0.5); bloco(g, 0.04, 0.02, 0.32, 0.32, 60, 62, '#fff5e2'); telhado4(g, 0.03, 0.01, 0.33, 0.33, 66, 76, '#7a1f18');
    for (const x of [0.14, 0.7]) { bloco(g, x, 0.72, x + 0.16, 0.94, 1.4, 8, '#e8322a'); bloco(g, x + 0.01, 0.88, x + 0.15, 0.95, 1.4, 9.6, '#c9281d'); S(g, 0.952, x + 0.02, x + 0.14, 5.6, 8.8, '#7fb3cc'); bloco(g, x + 0.05, 0.7, x + 0.11, 0.9, 9.8, 11, '#f0f3f5'); bloco(g, x + 0.02, 0.9, x + 0.14, 0.93, 9.6, 11, '#2f7bff'); }
  },
  hospital(g) { // hospital: pronto-socorro na frente, torre de vidro e heliponto
    chao(g, 0.02, 0.02, 0.98, 0.98, '#cfd6da'); chao(g, 0.04, 0.78, 0.96, 0.96, '#5b6168'); chao(g, 0.04, 0.72, 0.3, 0.78, '#7dbb5e');
    bloco(g, 0.06, 0.3, 0.94, 0.72, 0, 22, '#ffffff', '#d5dde2'); janelas(g, 0.06, 0.3, 0.94, 0.72, 10, 21, 6, 1, '#7fb3cc', 0.74); bloco(g, 0.05, 0.29, 0.95, 0.73, 22, 24, '#19a7a0');
    bloco(g, 0.3, 0.72, 0.7, 0.88, 11, 13.5, '#e8322a'); for (const x of [0.32, 0.65]) bloco(g, x, 0.84, x + 0.025, 0.865, 0, 11, '#ffffff'); S(g, 0.72, 0.36, 0.64, 0, 9.4, '#7fb3cc', true);
    bloco(g, 0.12, 0.08, 0.72, 0.6, 24, 76, '#ffffff', '#c3ccd2'); janelas(g, 0.12, 0.08, 0.72, 0.6, 26, 74, 5, 5, '#7fb3cc', 0.76); bloco(g, 0.11, 0.07, 0.73, 0.61, 74, 77, '#19a7a0');
    S(g, 0.61, 0.33, 0.51, 57, 73, '#ffffff', '#ffffff'); S(g, 0.612, 0.395, 0.445, 59, 71, '#e8322a', '#ff4a3a'); S(g, 0.612, 0.35, 0.49, 63, 67, '#e8322a', '#ff4a3a');
    cilindro(g, 0.42, 0.34, 77, 79, 14, '#4d565d'); chao(g, 0.34, 0.24, 0.37, 0.44, '#ffffff', 79.4, '#ffffff'); chao(g, 0.47, 0.24, 0.5, 0.44, '#ffffff', 79.4, '#ffffff'); chao(g, 0.37, 0.325, 0.47, 0.355, '#ffffff', 79.4, '#ffffff');
    bloco(g, 0.38, 0.79, 0.54, 0.9, 1.4, 8.4, '#ffffff'); S(g, 0.9, 0.38, 0.54, 3.4, 5, '#e8322a'); bloco(g, 0.54, 0.79, 0.6, 0.9, 1.4, 6.4, '#ffffff'); bloco(g, 0.52, 0.81, 0.55, 0.88, 8.4, 9.8, '#e8322a'); arvore(g, 0.86, 0.18, 0.9, '#4c9a4e'); arvore(g, 0.84, 0.86, 0.6, '#4c9a4e');
  },
  estadio(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, PISO); const [a, b] = P(0.5, 0.5); cilindro(g, 0.5, 0.5, 0, 20, 30, '#eef0f2');
    for (let k = -4; k <= 4; k++) { const x = k * 6.4, y = b + Math.sqrt(1 - (x / 30) ** 2) * 15; poli(g, [[a + x - 1.6, y - 4], [a + x + 1.6, y - 4], [a + x + 1.6, y - 14], [a + x - 1.6, y - 14]], '#7fa9bd', '#ffe3a1'); }
    elipse(g, a, b - 20, 27, 13.5, '#e8b530'); elipse(g, a, b - 18, 23, 11, '#2c5cc5'); elipse(g, a, b - 16, 17.5, 7.8, '#55b159', '#8fe08a'); elipse(g, a, b - 16, 5, 2.3, '#ffffff', '#fff'); elipse(g, a, b - 16, 4.2, 1.8, '#55b159', '#8fe08a');
    for (const s of [-1, 1]) { poli(g, [[a + s * 27 - 0.7, b - 12], [a + s * 27 + 0.7, b - 12], [a + s * 27 + 0.7, b - 44], [a + s * 27 - 0.7, b - 44]], '#8b959b'); poli(g, [[a + s * 27 - 4, b - 48], [a + s * 27 + 4, b - 48], [a + s * 27 + 4, b - 43], [a + s * 27 - 4, b - 43]], '#e9ecea', '#ffffff'); }
  },
};
// Altura aproximada, para avisos e para acertar o clique em prédios altos
const ALTURA = { metro: 42, hidreletrica: 34, reciclagem: 32, posto: 30, biblioteca: 28, prefeitura: 64, universidade: 78, quadra: 32, parque: 18, igreja: 92, mercado: 50, museu: 30, teatro: 50, roda: 74, aeroporto: 56, eolica: 80, carvao: 80, caixa: 62, bombeiros: 74, hospital: 82, estadio: 34, escola: 34, policia: 66, tratamento: 26, solar: 14, praca: 14, ponto: 30 };
const alturaDe = p => TIPOS[p.t].zona ? alturaNivel(p.t, p.n) : ALTURA[p.t] || 0;

// ---------- Ruas ----------
function pintarRua(g, mascara, ponte, tipo) {
  const avenida = tipo === 'avenida', expressa = tipo === 'expressa';
  const calcada = '#b3afa5', asf = expressa ? '#3d4045' : avenida ? '#43464a' : '#4c4f53', a = expressa ? 0.06 : avenida ? 0.12 : 0.18, b = 1 - a, neve = estacao === 3;
  if (ponte) { bloco(g, 0, 0, 1, 1, -5, 0, '#aaa69b', calcada); } else chao(g, -0.005, -0.005, 1.005, 1.005, neve ? '#c9cfd2' : calcada);
  const l = []; for (let k = 0; k <= 12; k++) l.push([P(k / 12, 0), P(k / 12, 1)], [P(0, k / 12), P(1, k / 12)]); traco(g, l, 'rgba(60,56,48,.17)', 0.35); // placas da calçada
  // guia e asfalto; bits na ordem de LADOS: +x, +y, -x, -y
  for (const [cor, f] of [['#6f6c65', 0.026], ['#d2cec3', 0.018], [asf, 0]]) {
    const p = a - f, q = b + f;
    chao(g, p, p, q, q, cor);
    if (mascara & 1) chao(g, q - 0.02, p, 1.005, q, cor); if (mascara & 2) chao(g, p, q - 0.02, q, 1.005, cor);
    if (mascara & 4) chao(g, -0.005, p, p + 0.02, q, cor); if (mascara & 8) chao(g, p, -0.005, q, p + 0.02, cor);
  }
  const ligacoes = [1, 2, 4, 8].filter(k => mascara & k).length, tinta = '#d9d6cb';
  if (ligacoes >= 3) { // faixas de pedestre nos cruzamentos
    for (let u = a + 0.03; u < b - 0.03; u += 0.085) {
      if (mascara & 1) chao(g, b + 0.02, u, 0.985, u + 0.045, tinta); if (mascara & 4) chao(g, 0.015, u, a - 0.02, u + 0.045, tinta);
      if (mascara & 2) chao(g, u, b + 0.02, u + 0.045, 0.985, tinta); if (mascara & 8) chao(g, u, 0.015, u + 0.045, a - 0.02, tinta);
    }
    elipse(g, ...P(0.42, 0.56), 2.4, 1.2, '#3a3d40'); return;
  }
  const emX = [5, 1, 4].includes(mascara), emY = [10, 2, 8].includes(mascara);
  if (!emX && !emY) return;
  const faixa = (u0, v0, u1, v1, cor) => emX ? chao(g, u0, v0, u1, v1, cor) : chao(g, v0, u0, v1, u1, cor);
  if (expressa) { // seis pistas com mureta no meio
    for (const v of [0.1, 0.17, 0.235, 0.305, 0.37, 0.43, 0.545, 0.61, 0.68, 0.745, 0.815, 0.88]) faixa(0, v, 1, v + 0.03, 'rgba(18,19,21,.18)');
    for (const v of [0.19, 0.325, 0.665, 0.8]) for (const u of [0.08, 0.41, 0.74]) faixa(u, v, u + 0.19, v + 0.014, tinta);
    faixa(0, a + 0.012, 1, a + 0.024, tinta); faixa(0, b - 0.024, 1, b - 0.012, tinta); faixa(0, 0.455, 1, 0.467, '#d0a43a'); faixa(0, 0.533, 1, 0.545, '#d0a43a');
    if (emX) bloco(g, 0, 0.485, 1, 0.515, 0, 3, '#c9c6bd'); else bloco(g, 0.485, 0, 0.515, 1, 0, 3, '#c9c6bd'); return;
  }
  // marcas de pneu e um remendo
  for (const v of avenida ? [0.18, 0.31, 0.65, 0.78] : [0.26, 0.4, 0.58, 0.72]) faixa(0, v, 1, v + 0.045, 'rgba(18,19,21,.2)');
  if (!avenida) faixa(0.62, 0.22, 0.84, 0.34, 'rgba(24,25,28,.26)');
  if (avenida) {
    faixa(0, 0.44, 1, 0.56, '#c4c0b4'); faixa(0, 0.455, 1, 0.545, '#7dbb5e');
    for (const v of [0.275, 0.705]) { faixa(0.12, v, 0.38, v + 0.016, tinta); faixa(0.62, v, 0.88, v + 0.016, tinta); } faixa(0, a + 0.012, 1, a + 0.022, tinta); faixa(0, b - 0.022, 1, b - 0.012, tinta);
  } else { faixa(0.1, 0.49, 0.4, 0.51, '#d0a43a'); faixa(0.6, 0.49, 0.9, 0.51, '#d0a43a'); }
}
function pintarPoste(g, emX) {
  const [a, b] = emX ? P(0.5, 0.07) : P(0.07, 0.5), s = emX ? -1 : 1;
  poli(g, [[a - 0.7, b], [a + 0.7, b], [a + 0.5, b - 25], [a - 0.5, b - 25]], '#4b555e');
  poli(g, [[a, b - 25.6], [a + s * 7, b - 27], [a + s * 7, b - 26], [a, b - 24.6]], '#4b555e');
  poli(g, [[a + s * 5, b - 27], [a + s * 9.5, b - 27], [a + s * 9.5, b - 25], [a + s * 5, b - 25]], '#e9ecea', '#fff3c9');
}

// ---------- Imagens guardadas ----------
const cache = new Map();
// Joga fora as imagens que não aparecem há um tempo, para não encher a memória
let quadros = 0, pesoCache = 0;
function faxina() {
  if (++quadros % 120 || pesoCache < (toque ? 24e6 : 60e6)) return;
  for (const [k, img] of cache) if (img.uso !== undefined && quadros - img.uso > 240) { pesoCache -= img.width * img.height; img.width = 0; cache.delete(k); }
}
const novaTela = (d = SPR) => { const t = document.createElement('canvas'); t.width = d.l * d.escala; t.height = d.a * d.escala; return t; };
const preparar = (t, d = SPR) => { const g = t.getContext('2d'); g.scale(d.escala, d.escala); g.translate(d.cx, d.cy); return g; };
// Grão fino por cima de tudo: tira o aspecto liso de desenho
const grao = (() => { const t = document.createElement('canvas'); t.width = t.height = 192; const g = t.getContext('2d'), r = semente(4.2); for (let k = 0; k < 15000; k++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.02 + r() * 0.05})` : `rgba(255,250,235,${0.02 + r() * 0.04})`; const q = r() < 0.8 ? 1 : 2; g.fillRect(Math.floor(r() * 192), Math.floor(r() * 192), q, q); } return t; })();
function imagem(chave, pintar, noite, d = SPR) {
  const k = noite ? chave + (noite === 'apagada' ? '!' : '*') : chave;
  let img = cache.get(k);
  if (img) { img.uso = quadros; return img; }
  img = novaTela(d); img.uso = quadros; pesoCache += img.width * img.height;
  const g = preparar(img, d), granular = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; if (d === SPR || d === ALTO_SPR) { g.fillStyle = g.createPattern(grao, 'repeat'); g.fillRect(0, 0, img.width, img.height); } };
  if (noite) {
    const luz = novaTela(d); lampadas = preparar(luz, d);
    pintar(g); lampadas = null; granular();
    g.fillStyle = 'rgba(10,15,36,.7)'; g.fillRect(0, 0, img.width, img.height);
    if (noite === 'apagada') { img.d = d; cache.set(k, img); return img; }
    g.globalCompositeOperation = 'source-over'; g.shadowColor = '#ffb95c'; g.shadowBlur = 7; g.drawImage(luz, 0, 0);
  } else { pintar(g); granular(); }
  img.d = d; cache.set(k, img);
  return img;
}
// Sombra que um prédio joga no chão: o contorno de cada volume, empurrado para longe do sol
const SOMBRA = { l: 170, a: 80, cx: 52, cy: 46, escala: 1 };
function contornoConvexo(pts) {
  pts = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const meia = l => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return meia(pts).concat(meia(pts.reverse()));
}
const rascunho = document.createElement('canvas').getContext('2d');
function listarSombras(pintar) {
  const antes = lampadas, l = sombras = []; lampadas = null;
  rascunho.save(); try { pintar(rascunho); } finally { rascunho.restore(); sombras = null; lampadas = antes; }
  return l;
}
function preencherSombras(g, l) { g.beginPath(); for (const pts of l) { contornoConvexo(pts).forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } g.fill('nonzero'); }
function imagemSombra(chave, pintar) {
  let img = cache.get('sombra' + chave); if (img) return img;
  img = novaTela(SOMBRA); const g = preparar(img, SOMBRA); g.fillStyle = '#10161c'; preencherSombras(g, listarSombras(pintar));
  cache.set('sombra' + chave, img); return img;
}
// Pinta um prédio com a própria sombra caindo no terreno
const comSombra = pintar => g => {
  const l = listarSombras(pintar);
  sombraLote = q => { q.save(); q.beginPath(); [P(0.03, 0.03), P(0.97, 0.03), P(0.97, 0.97), P(0.03, 0.97)].forEach(([x, y], k) => k ? q.lineTo(x, y) : q.moveTo(x, y)); q.clip(); q.fillStyle = 'rgba(16,22,28,.36)'; preencherSombras(q, l); q.restore(); };
  try { pintar(g); } finally { sombraLote = null; }
};
function pintarTerreno(g, tipo) { // lote de terra batida, com estacas e a cor da zona
  chao(g, 0.04, 0.04, 0.96, 0.96, comNeve('#a48f6d', '#d9e0e3')); const r = semente(TIPOS[tipo].custo + tipo.length);
  for (let k = 0; k < 26; k++) elipse(g, ...P(0.1 + r() * 0.8, 0.1 + r() * 0.8), 1 + r() * 3, 0.5 + r() * 1.2, r() < 0.5 ? 'rgba(70,52,34,.2)' : 'rgba(225,208,176,.25)');
  chao(g, 0.04, 0.04, 0.96, 0.96, COR_ZONA[tipo] + '3a'); const c = [P(0.08, 0.08), P(0.92, 0.08), P(0.92, 0.92), P(0.08, 0.92)];
  g.setLineDash([4, 3]); traco(g, c.map((p, k) => [p, c[(k + 1) % 4]]), COR_ZONA[tipo], 1.4); g.setLineDash([]);
  for (const [a, b] of c) { poli(g, [[a - 0.7, b], [a + 0.7, b], [a + 0.7, b - 6], [a - 0.7, b - 6]], '#d8c39a'); poli(g, [[a - 0.9, b - 6], [a + 0.9, b - 6], [a + 0.9, b - 4.2], [a - 0.9, b - 4.2]], COR_ZONA[tipo]); }
}
function mudarEstacao(n) { estacao = n; cache.clear(); pesoCache = 0; }
const variante = (tipo, n, v) => { const z = TIPOS[tipo].zona; return tipo === 'praia' ? v % 6 : !z || !n ? 0 : tipo === 'ind' ? v % 3 : tipo === 'com' ? v % (n < 5 ? 3 : 6) : v % (n < 5 ? 9 : 18); };
const sombraPredio = (tipo, n, v) => { const w = variante(tipo, n, v); return imagemSombra(tipo + (TIPOS[tipo].zona ? n : 0) + w, g => PINTURA[tipo](g, n, w)); };
const imagemPredio = (tipo, n, v, noite) => {
  if (TIPOS[tipo].zona && !n) n = 1; // o modelo aparece assim que o terreno é marcado
  const z = TIPOS[tipo].zona, w = variante(tipo, n, v);
  return imagem(tipo + n + w, z && !n ? g => pintarTerreno(g, tipo) : comSombra(g => { PINTURA[tipo](g, n, w); if (!z && n) enfeitar(g, tipo, n); }), noite, z && n > 7 ? ALTO_SPR : SPR);
};
function miniatura(canvas, tipo) {
  const g = canvas.getContext('2d'), n = TIPOS[tipo].zona ? (tipo === 'ind' ? 5 : 1) : 0, v = tipo === 'com' ? 1 : 0;
  const alto = TIPOS[tipo].via || tipo === 'trilho' ? 14 : tipo === 'ind' ? 56 : Math.max(26, TIPOS[tipo].zona ? 30 : ALTURA[tipo]);
  const e = Math.min(canvas.width / 68, canvas.height / (alto + 28));
  const img = TIPOS[tipo].via ? imagem(tipo + 5, q => pintarRua(q, 5, false, tipo)) : imagemPredio(tipo, n, v);
  g.drawImage(img, canvas.width / 2 - img.d.cx * e, canvas.height - 18 * e - img.d.cy * e, img.d.l * e, img.d.a * e);
  if (tipo === 'roda') { g.save(); g.translate(canvas.width / 2, canvas.height - 18 * e); g.scale(e, e); rodaGigante(g, 0.3, 0); g.restore(); }
  if (tipo === 'eolica' || tipo === 'eolicaMar') { g.save(); g.translate(canvas.width / 2, canvas.height - 18 * e); g.scale(e, e); pas(g, 0.4); g.restore(); }
}
function pas(g, ang) {
  g.fillStyle = '#fbfcfc'; g.strokeStyle = '#a9b4ba'; g.lineWidth = 0.5;
  for (let k = 0; k < 3; k++) {
    g.save(); g.translate(0, -78); g.rotate(ang + k * Math.PI * 2 / 3);
    g.beginPath(); g.moveTo(-1.6, 0); g.lineTo(0, -27); g.lineTo(1.8, -4); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
function rodaGigante(g, ang, n) {
  g.strokeStyle = n > 0.5 ? '#ffd98a' : '#e6e9ea'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, -46, 25, 25, 0, 0, 7); g.moveTo(21, -46); g.ellipse(0, -46, 21, 21, 0, 0, 7); g.stroke(); g.lineWidth = 0.6; g.beginPath();
  for (let k = 0; k < 10; k++) { const a = ang + k * 0.628; g.moveTo(0, -46); g.lineTo(Math.cos(a) * 25, -46 + Math.sin(a) * 25); } g.stroke();
  for (let k = 0; k < 10; k++) { const a = ang + k * 0.628, x = Math.cos(a) * 25, y = -46 + Math.sin(a) * 25; g.fillStyle = ['#b5483a', '#3b638c', '#c9983c', '#4f7f5c', '#8a4a6a'][k % 5]; g.fillRect(x - 2.6, y, 5.2, 4.6); g.fillStyle = n > 0.5 ? '#ffe0a6' : '#b9cbd3'; g.fillRect(x - 1.9, y + 0.8, 3.8, 1.8); }
  g.fillStyle = '#8f9699'; g.beginPath(); g.arc(0, -46, 2.6, 0, 7); g.fill();
}
// Avião visto de cima e de lado, apontado para +x
function aviao(g, e, z) {
  g.save(); g.scale(e, e); g.translate(0, -z);
  const p = (pts, cor) => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = cor; g.fill(); };
  if (!sombras) { p([[2, -3], [-9, -13], [-13, -13], [-6, -5]], '#b9bec2'); g.strokeStyle = '#eceeee'; g.lineWidth = 4.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-15, -11); g.lineTo(14, 3.5); g.stroke(); g.strokeStyle = '#aab0b4'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-15, -9.4); g.lineTo(13, 4.8); g.stroke(); g.strokeStyle = '#3b638c'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-12, -10.4); g.lineTo(12, 2); g.stroke(); p([[2, -1], [-9, 8], [-5, 8.5], [6, 1]], '#d5d9db'); p([[-14, -11], [-19, -21], [-15.5, -20], [-9, -9]], '#3b638c'); }
  g.restore();
}
