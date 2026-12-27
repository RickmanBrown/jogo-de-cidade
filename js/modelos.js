// Transforma os desenhos dos prédios em modelos 3D. O Gravador recebe as mesmas peças que o desenho
// plano recebe (blocos, paredes, telhados, árvores) e guarda cada uma como faces no espaço.
// Unidades: x e y em quadros, z em pontos. MX e MZ convertem para uma medida igual nos três eixos.

const MX = 45.2548, MZ = 1.1547;
const MEIO = [0.5, 0.5, 0];
const VIDRO_3D = ['#58b4e6', '#4aa3d8', '#6cc3ee', '#3f93c8'];

class Gravador {
  constructor() { this.faces = []; this.k = 0; this.T = { o: MEIO, e: 1, m: false }; this.pilha = []; this.rec = []; this.vol = []; this.g = this.contexto(); }
  ponto(q, x, y, z) { q.w = [x, y, z]; this.rec.push([q[0], q[1], q.w]); if (this.rec.length > 10) this.rec.shift(); }
  // Um ponto da tela volta ao espaço pela peça mais próxima; o que sobra fica num plano em pé, de frente
  achar(a, b) {
    let d = 1e9, r = [0, 0, MEIO];
    for (const q of this.rec) { const e = Math.abs(q[0] - a) + 0.2 * Math.abs(q[1] - b); if (e <= d) { d = e; r = q; } }
    const u = (a - r[0]) / LT; return [r[2][0] + u, r[2][1] - u, r[2][2] - (b - r[1])];
  }
  pos(p) { return this.levar(p.w || this.achar(p[0], p[1])); }
  levar(w) { const { o, e, m } = this.T, u = w[0] - 0.5, v = w[1] - 0.5; return [o[0] + e * (m ? v : u), o[1] + e * (m ? u : v), o[2] + e * w[2]]; }
  cor(c) {
    if (c && c.paradas) { const l = c.paradas.map(q => canais(q)); return [0, 1, 2].map(k => l.reduce((s, q) => s + q[k], 0) / l.length); }
    if (typeof c !== 'string') return [200, 200, 200];
    if (VIDROS.has(c)) c = VIDRO_3D[c.charCodeAt(3) % 4];
    if (GRAMADOS.has(c)) c = COR_GRAMADO[estacao];
    if (c.length === 9) { if (parseInt(c.slice(7), 16) < 115) return null; c = c.slice(0, 7); }
    if (c.startsWith('rgba')) { const a = +c.slice(c.lastIndexOf(',') + 1, -1); if (a < 0.45) return null; return canais(c.replace('rgba', 'rgb')); }
    return canais(natural(c));
  }
  luz(l) { return !l ? null : canais(l === true ? '#ffd08a' : l); }
  // p = pontos já no espaço; n = normal (ou uma por ponto); solido = parte de um volume
  por(p, c, l, n, miudo, detalhe) { if (c) this.faces.push({ p, c, l: this.luz(l), n, miudo, detalhe }); }
  face(pts, cor, luz) {
    const c = this.cor(cor); if (!c || pts.length < 3) return;
    const p = pts.map(q => this.pos(q)); let n = [0, 0, 0], area;
    for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length], [ax, ay, az] = [a[0] * MX, a[1] * MX, a[2] * MZ], [bx, by, bz] = [b[0] * MX, b[1] * MX, b[2] * MZ]; n[0] += (ay - by) * (az + bz); n[1] += (az - bz) * (ax + bx); n[2] += (ax - bx) * (ay + by); }
    area = Math.hypot(...n); if (area < 0.02) return; n = n.map(v => v / area); if (n[0] + n[1] + n[2] * 0.82 < 0) n = n.map(v => -v);
    this.k++; const d = 0.035 * (this.k < 110 ? this.k : 40 + this.k % 70);
    this.por(p.map(q => [q[0] + n[0] * d / MX, q[1] + n[1] * d / MX, q[2] + n[2] * d / MZ]), c, luz, n, area < 24, true);
  }
  plano(p, c, luz, n, miudo) { this.por(p.map(q => this.levar(q)), c, luz, this.T.m ? [n[1], n[0], n[2]] : n, miudo); }
  // Janela da frente ganha outra igual na parede de trás do mesmo prédio
  espelho(eixo, v, a, b, z0, z1, cor, luz) {
    if (!VIDROS.has(cor)) return; const y = eixo === 'y';
    for (let k = this.vol.length - 1; k >= 0; k--) { const q = this.vol[k]; if (Math.abs((y ? q[3] : q[2]) - v) > 0.012 || z0 < q[4] - 1 || z1 > q[5] + 1) continue; const f = (y ? q[1] : q[0]) - 0.006;
      return this.plano(y ? [[a, f, z0], [b, f, z0], [b, f, z1], [a, f, z1]] : [[f, a, z0], [f, b, z0], [f, b, z1], [f, a, z1]], this.cor(cor), luz, y ? [0, -1, 0] : [-1, 0, 0], true); }
  }
  // Volume com base (x0..y1 em z0) e topo (X0..Y1 em z1), para carros, cascos e chaminés
  tronco(x0, y0, x1, y1, z0, X0, Y0, X1, Y1, z1, c, topo, luz) {
    const f = (p, n, q = c, l) => this.plano(p, q, l, n), i = (a, b) => { const m = Math.hypot(a, b) || 1; return [a / m, b / m]; }, h = (z1 - z0) * MZ || 1;
    let [u, v] = i(h, (Y0 - y0) * MX); f([[x0, y0, z0], [x1, y0, z0], [X1, Y0, z1], [X0, Y0, z1]], [0, -u, v], c, luz); [u, v] = i(h, (y1 - Y1) * MX); f([[x0, y1, z0], [x1, y1, z0], [X1, Y1, z1], [X0, Y1, z1]], [0, u, v], c, luz);
    [u, v] = i(h, (X0 - x0) * MX); f([[x0, y0, z0], [x0, y1, z0], [X0, Y1, z1], [X0, Y0, z1]], [-u, 0, v], c, luz); [u, v] = i(h, (x1 - X1) * MX); f([[x1, y0, z0], [x1, y1, z0], [X1, Y1, z1], [X1, Y0, z1]], [u, 0, v], c, luz);
    f([[X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1]], [0, 0, 1], topo || c);
  }
  caixa(x0, y0, x1, y1, z0, z1, cor, topo, luz) { const c = Array.isArray(cor) ? cor : this.cor(cor); if (c) this.tronco(x0, y0, x1, y1, z0, x0, y0, x1, y1, z1, c, topo && (Array.isArray(topo) ? topo : this.cor(topo)), luz); }
  bloco(x0, y0, x1, y1, z0, z1, cor, topo) {
    const lx = x1 - x0, ly = y1 - y0, teto = z1 > 12 ? comNeve(topo || tom(cor, 1.12)) : topo || tom(cor, 1.12);
    this.caixa(x0, y0, x1, y1, z0, z1, cor, teto); this.vol.push([x0, y0, x1, y1, z0, z1]); if (this.vol.length > 40) this.vol.shift();
    if (z1 > 19 && lx > 0.4 && ly > 0.4 && !GRAMADOS.has(topo)) { // mureta e máquinas no terraço
      for (const [a, b, c, d] of [[x0, y0, x1, y0 + 0.025], [x0, y1 - 0.025, x1, y1], [x0, y0, x0 + 0.025, y1], [x1 - 0.025, y0, x1, y1]]) this.caixa(a, b, c, d, z1, z1 + 2, cor, teto);
      if (z1 > 40) for (const [u, v] of [[0.2, 0.62], [0.62, 0.2], [0.68, 0.7]]) this.caixa(x0 + lx * u, y0 + ly * v, x0 + lx * u + 0.1, y0 + ly * v + 0.08, z1, z1 + 3.8, '#d5dadc');
    }
  }
  paredes(x0, y0, x1, y1) { const e = 0.008; return [[(u, z) => [x0 + (x1 - x0) * u, y1 + e, z], [0, 1, 0]], [(u, z) => [x1 + e, y1 + (y0 - y1) * u, z], [1, 0, 0]], [(u, z) => [x1 + (x0 - x1) * u, y0 - e, z], [0, -1, 0]], [(u, z) => [x0 - e, y0 + (y1 - y0) * u, z], [-1, 0, 0]]]; }
  janelas(x0, y0, x1, y1, z0, z1, cols, andares, cor, larg) {
    const h = (z1 - z0) / andares, m = (1 - larg) / 2, c = this.cor(cor); let f = 0;
    for (const [q, n] of this.paredes(x0, y0, x1, y1)) { f++; for (let a = 0; a < andares; a++) for (let k = 0; k < cols; k++) {
      const u0 = (k + m) / cols, u1 = (k + 1 - m) / cols, b = z0 + h * (a + 0.2), t = z0 + h * (a + 0.82), acesa = (a * 7 + k * 5 + a * k + f * 3) % 11 < 4;
      this.plano([q(u0, b), q(u1, b), q(u1, t), q(u0, t)], (a + k + f) % 5 ? c : c.map(v => Math.min(255, v * 1.18)), acesa && ((a + k) % 3 ? '#ffcf86' : '#fff0cf'), n, true); } }
  }
  vidro(x0, y0, x1, y1, z0, z1, andares, cor) {
    const c = this.cor(cor.length === 7 ? cor : '#4f9fc8'), base = c.map((v, k) => v * 0.45 + [40, 120, 175][k] * 0.55), h = (z1 - z0) / andares; let f = 0;
    this.caixa(x0, y0, x1, y1, z0, z1, base.map(v => v * 0.72), '#d5dadc'); this.vol.push([x0, y0, x1, y1, z0, z1]);
    for (const [q, n] of this.paredes(x0, y0, x1, y1)) { f++; for (let a = 0; a < andares; a++) for (let k = 0; k < 4; k++) { const s = (a * 7 + k * 5 + a * k * 3 + f) % 13, acesa = (a * 5 + k * 4 + a * k + f) % 11 < 3; this.plano([q(k / 4 + 0.02, z0 + h * a + 0.9), q((k + 1) / 4 - 0.02, z0 + h * a + 0.9), q((k + 1) / 4 - 0.02, z0 + h * (a + 1) - 0.5), q(k / 4 + 0.02, z0 + h * (a + 1) - 0.5)], base.map(v => Math.min(255, v * (0.94 + s * 0.035))), acesa && '#ffe0a6', n, false); } }
  }
  aguaTelhado(a, b, c, d, cor) { // fileiras de telha entre o beiral (a, b) e a cumeeira (d, c)
    const n = 5, m = (p, q, f) => p.map((v, k) => v + (q[k] - v) * f), e = [b, d].map(q => [(q[0] - a[0]) * MX, (q[1] - a[1]) * MX, (q[2] - a[2]) * MZ]); let nn = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]]; const t = Math.hypot(...nn) * (nn[2] < 0 ? -1 : 1) || 1; nn = nn.map(v => v / t);
    for (let k = 0; k < n; k++) this.plano([m(a, d, k / n), m(b, c, k / n), m(b, c, (k + 1) / n), m(a, d, (k + 1) / n)], cor.map(v => Math.min(255, v * (k % 2 ? 1.05 : 0.93))), null, nn);
  }
  telhado(x0, y0, x1, y1, z0, z1, cor, parede) {
    const m = (y0 + y1) / 2, c = this.cor(comNeve(cor, '#f0f6fa')), p = this.cor(parede), e = 0.05;
    this.aguaTelhado([x0, y1, z0], [x1, y1, z0], [x1, m, z1], [x0, m, z1], c); this.aguaTelhado([x1, y0, z0], [x0, y0, z0], [x0, m, z1], [x1, m, z1], c);
    this.plano([[x1 - e, y0 + e, z0], [x1 - e, y1 - e, z0], [x1 - e, m, z1 - 1]], p, null, [1, 0, 0]); this.plano([[x0 + e, y0 + e, z0], [x0 + e, y1 - e, z0], [x0 + e, m, z1 - 1]], p, null, [-1, 0, 0]);
    this.plano([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c.map(v => v * 0.6), null, [0, 0, -1]); this.caixa(x0, m - 0.012, x1, m + 0.012, z1 - 0.6, z1 + 0.8, c.map(v => v * 0.8));
  }
  telhado4(x0, y0, x1, y1, z0, z1, cor) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = (x1 - x0) * 0.16, c = this.cor(comNeve(cor, '#f0f6fa')), a = [mx - r, my, z1], b = [mx + r, my, z1];
    this.aguaTelhado([x0, y1, z0], [x1, y1, z0], b, a, c); this.aguaTelhado([x1, y0, z0], [x0, y0, z0], a, b, c); this.aguaTelhado([x1, y1, z0], [x1, y0, z0], b, b, c); this.aguaTelhado([x0, y0, z0], [x0, y1, z0], a, a, c);
    this.plano([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c.map(v => v * 0.6), null, [0, 0, -1]);
  }
  cilindro(x, y, z0, z1, r, cor, r1 = r) {
    const c = Array.isArray(cor) ? cor : this.cor(cor), n = r > 12 ? 20 : r > 3 ? 12 : 6, topo = [], R = r / MX, Q = r1 / MX, s = z1 > 12 && r < 9 && r > 3.5;
    for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, [p, q, u, v] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]; this.por([[x + p * R, y + q * R, z0], [x + u * R, y + v * R, z0], [x + u * Q, y + v * Q, z1], [x + p * Q, y + q * Q, z1]].map(w => this.levar(w)), c, null, [[p, q, 0], [u, v, 0], [u, v, 0], [p, q, 0]]); topo.push([x + p * Q, y + q * Q, z1]); }
    if (r > 7 && z1 - z0 > 34 && r === r1) for (let z = z0 + 8; z + 8 < z1; z += 10) for (let k = 0; k < 14; k++) { const a = (k + 0.18) / 14 * 6.2832, b = (k + 0.82) / 14 * 6.2832, e = R + 0.012; this.plano([[a, z], [b, z], [b, z + 5.6], [a, z + 5.6]].map(([q, h]) => [x + Math.cos(q) * e, y + Math.sin(q) * e, h]), this.cor(VIDRO), (k * 5 + z) % 11 < 4 && '#ffcf86', [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], true); }
    this.plano(topo, s ? c.map(v => v * 0.5) : c.map(v => Math.min(255, v * 1.1)), null, [0, 0, 1]);
  }
  // Bola (rx de largura, rz de altura) em volta de w, já no espaço
  bola(w, rx, rz, c, luz, n = 7, m = 4) {
    const q = (i, j) => { const a = i / n * 6.2832, b = -1.5708 + j / m * 3.1416, u = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; return [[w[0] + u[0] * rx / MX, w[1] + u[1] * rx / MX, w[2] + u[2] * rz / MZ], u]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)].filter((v, k, l) => !(j === 0 && k === 1) && !(j === m - 1 && k === 2)); this.por(p.map(v => v[0]), c, luz, p.map(v => v[1]), rx < 2.4); }
  }
  elipse(x, y, rx, ry, cor, luz) {
    const c = this.cor(cor); if (!c) return; const w = this.levar(this.achar(x, y)), e = this.T.e; rx *= e; ry *= e;
    if (ry / rx > 0.36 && ry / rx < 0.63) { const p = [], n = rx > 9 ? 18 : 10; this.k++; for (let k = 0; k < n; k++) { const a = k / n * 6.2832; p.push([w[0] + Math.cos(a) * rx / MX, w[1] + Math.sin(a) * rx / MX, w[2] + 0.035 * Math.min(110, this.k)]); } return this.por(p, c, luz, [0, 0, 1], rx < 3); }
    this.bola(w, rx, ry, c, luz, rx < 3 ? 5 : 8, rx < 3 ? 3 : 5);
  }
  copa(x, y, rx, ry, cor, s) {
    const c = this.cor(cor), w = this.levar(this.achar(x, y)); rx *= this.T.e; ry *= this.T.e; if (ry < rx * 0.7) return this.bola([w[0], w[1], 0.2], rx, ry * 1.7, c, null, 9, 5);
    this.bola(w, rx, ry * 1.05, c, null, 7, 4); for (let k = 0; k < 2; k++) { const a = s() * 6.28, d = rx * 0.55 / MX; this.bola([w[0] + Math.cos(a) * d, w[1] + Math.sin(a) * d, w[2] + (k ? 0.42 : -0.1) * ry], rx * 0.68, ry * 0.7, c.map(v => Math.min(255, v * (k ? 1.16 : 0.92))), null, 6, 4); }
  }
  arvore(x, y, s, cor) {
    const r = semente(x * 3.1 + y * 5.7 + s + 1.3), c = this.cor(folha(cor)), topo = estacao === 3 ? [240, 247, 250] : c.map(v => Math.min(255, v * 1.18));
    this.cilindro(x, y, 0, 8 * s, 1.1 * s, [122, 88, 58], 0.8 * s); const em = (dx, dy, z) => this.levar([x + dx * s / MX, y + dy * s / MX, z * s]);
    if (cor === '#3c8a4a' || cor === '#37844a' || cor === '#3f8f49') { for (const [z, q, h] of [[5, 6.6, 9], [10, 5.2, 8], [15, 3.6, 8]]) this.cone(x, y, z * s, q * s, h * s, z > 12 ? topo : c); return; }
    this.bola(em(0, 0, 13), 6.2 * s, 6.6 * s, c, null, 7, 4); const a = r() * 6.28; this.bola(em(Math.cos(a) * 3.6, Math.sin(a) * 3.6, 10.6), 4.2 * s, 4 * s, c.map(v => v * 0.9), null, 6, 4); this.bola(em(-Math.cos(a) * 1.6, -Math.sin(a) * 1.6, 17), 4.2 * s, 4 * s, topo, null, 6, 4);
  }
  cone(x, y, z, r, h, c) { const n = 7, t = this.levar([x, y, z + h]), i = Math.hypot(r, h * MZ); for (let k = 0; k < n; k++) { const f = q => { const a = q / n * 6.2832; return [this.levar([x + Math.cos(a) * r / MX, y + Math.sin(a) * r / MX, z]), [Math.cos(a) * h * MZ / i, Math.sin(a) * h * MZ / i, r / i]]; }, a = f(k), b = f(k + 1); this.por([a[0], b[0], t], c, null, [a[1], b[1], a[1]]); } }
  coqueiro(x, y, s) {
    this.cilindro(x, y, 0, 21 * s, 1.3 * s, [168, 124, 82], 0.8 * s);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, c = Math.cos(a) / MX, d = Math.sin(a) / MX, l = 1.7 * s, q = (r, z, o) => [x + c * r * s - d * o * l, y + d * r * s + c * o * l, z * s], cor = this.cor(k % 2 ? '#5fb544' : '#3a9a44'); this.plano([q(0, 21.4, -0.5), q(0, 21.4, 0.5), q(5.5, 24, 1), q(5.5, 24, -1)], cor, null, [0, 0, 1]); this.plano([q(5.5, 24, -1), q(5.5, 24, 1), q(11, 18.6, 0)], cor.map(v => v * 0.9), null, [c * MX * 0.4, d * MX * 0.4, 0.9]); }
    this.bola(this.levar([x, y, 20.6 * s]), 1.8 * s, 1.6 * s, [122, 84, 44], null, 5, 3);
  }
  linhas(segs, cor, larg) {
    const c = this.cor(cor); if (!c) return;
    for (const [a, b] of segs) {
      const p = this.pos(a), q = this.pos(b), v = [(q[0] - p[0]) * MX, (q[1] - p[1]) * MX, (q[2] - p[2]) * MZ], t = Math.hypot(...v); if (t < 0.2) continue;
      const w = Math.max(0.55, larg * 0.55), u = Math.hypot(v[0], v[1]) < t * 0.3 ? [[w, 0, 0], [0, w, 0]] : [[-v[1] / t * w, v[0] / t * w, 0], [0, 0, w]];
      for (const [k, o] of u.entries()) { const s = f => [p, q].map(z => [z[0] + o[0] * f / MX, z[1] + o[1] * f / MX, z[2] + o[2] * f / MZ + 0.4]), [e, f] = s(1), [g, h] = s(-1); this.por([e, f, h, g], c, null, k ? [0.6, 0.6, 0.5] : [0, 0.4, 0.9], larg < 1.2); }
    }
  }
  // Finge ser uma tela comum, para as peças que desenham direto nela
  contexto() {
    const eu = this, um = f => (...a) => { f(...a); }; let sub = [], at = null;
    const ir = (x, y) => { at = [[x, y]]; sub.push(at); }, lin = (x, y) => at ? at.push([x, y]) : ir(x, y), marcar = l => { for (const s of l) for (const p of s) if (!p.w) p.w = eu.achar(p[0], p[1]); };
    const arco = (x, y, rx, ry, rot, a0, a1) => { const n = 14, d = Math.max(-6.2832, Math.min(6.2832, a1 - a0)); for (let k = 0; k <= n; k++) { const a = a0 + d * k / n; lin(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } };
    const degr = () => ({ paradas: [], addColorStop(p, c) { this.paradas.push(c); } });
    return { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, setLineDash() {}, clip() {}, fillText() {}, measureText: () => ({ width: 0 }), createLinearGradient: degr, createRadialGradient: degr,
      beginPath() { sub = []; at = null; }, closePath() {}, moveTo: ir, lineTo: lin, rect: (x, y, l, a) => { ir(x, y); lin(x + l, y); lin(x + l, y + a); lin(x, y + a); },
      quadraticCurveTo(cx, cy, x, y) { const [a, b] = at[at.length - 1]; for (let k = 1; k < 5; k++) { const t = k / 5, u = 1 - t; lin(u * u * a + 2 * u * t * cx + t * t * x, u * u * b + 2 * u * t * cy + t * t * y); } lin(x, y); },
      arc: (x, y, r, a, b) => arco(x, y, r, r, 0, a, b), ellipse: arco,
      fill() { marcar(sub); for (const s of sub) eu.face(s, this.fillStyle); }, stroke() { marcar(sub); for (const s of sub) eu.linhas(s.slice(1).map((p, k) => [s[k], p]), this.strokeStyle, this.lineWidth); },
      fillRect(x, y, l, a) { const s = [[x, y], [x + l, y], [x + l, y + a], [x, y + a]]; marcar([s]); eu.face(s, this.fillStyle); },
      save: um(() => eu.pilha.push([eu.T, eu.rec.slice()])), restore: um(() => { const q = eu.pilha.pop(); if (q) [eu.T, eu.rec] = q; }),
      translate(x, y) { const r = eu.rec.find(q => Math.abs(q[0] - x) + Math.abs(q[1] - y) < 0.01), w = r ? r[2] : [0.5 + x / LT, 0.5 - x / LT, -y]; eu.T = { ...eu.T, o: eu.levar(w) }; eu.rec = []; },
      scale(x, y) { eu.T = { ...eu.T, e: eu.T.e * Math.abs(x), m: x < 0 !== eu.T.m }; }, rotate() {} };
  }
  forma(tracar, cor, luz) { const g = this.g; g.beginPath(); tracar(g); const f = g.fillStyle, face = this.face; g.fillStyle = cor; this.face = (p, c) => face.call(this, p, c, luz); try { g.fill(); } finally { delete this.face; g.fillStyle = f; } }
  // Veículos: o que foi pintado de um lado aparece também do outro
  dosDoisLados() { for (const f of this.faces.slice()) if (f.detalhe && !Array.isArray(f.n[0]) && f.n[1] > 0.7) this.faces.push({ ...f, p: f.p.map(([x, y, z]) => [x, 1 - y, z]), n: [f.n[0], -f.n[1], f.n[2]] }); }
  // Triângulos prontos para a placa de vídeo: primeiro as peças grandes, depois as miúdas
  pronto() {
    const ordem = [...this.faces.filter(f => !f.miudo), ...this.faces.filter(f => f.miudo)], conta = l => l.reduce((s, f) => s + (f.p.length - 2) * 3, 0), total = conta(ordem), buf = new ArrayBuffer(total * 24), F = new Float32Array(buf), B = new Uint8Array(buf), I = new Int8Array(buf); let v = 0;
    for (const f of ordem) for (let k = 1; k + 1 < f.p.length; k++) for (const q of [0, k, k + 1]) {
      const p = f.p[q], n = Array.isArray(f.n[0]) ? f.n[q] : f.n, o = v * 24; F[v * 6] = p[0] - 0.5; F[v * 6 + 1] = p[1] - 0.5; F[v * 6 + 2] = p[2];
      for (let j = 0; j < 3; j++) { B[o + 12 + j] = limitar(f.c[j], 0, 255); I[o + 20 + j] = limitar(Math.round(n[j] * 127), -127, 127); if (f.l) B[o + 16 + j] = f.l[j]; } B[o + 15] = f.l && f.l[0] === 255 && f.l[1] === 243 && f.l[2] === 201 ? LAMPADA : f.mat ?? 15; B[o + 19] = f.l ? 255 : 0; v++;
    }
    return { dados: buf, total, grandes: conta(this.faces.filter(f => !f.miudo)) };
  }
}
function gravar(pintar, lados, mat) { const antes = gravando, G = gravando = new Gravador(); G.mat = mat; try { pintar(G.g, G); if (lados) G.dosDoisLados(); return G.pronto(); } finally { gravando = antes; } }

// As peças básicas passam a ter duas versões: a plana (ícones) e a 3D (cidade)
{
  const trocar = (plana, nome) => function (g, ...a) { return gravando ? gravando[nome](...a) : plana(g, ...a); };
  forma = trocar(forma, 'forma'); traco = trocar(traco, 'linhas'); bloco = trocar(bloco, 'bloco'); vidro = trocar(vidro, 'vidro'); telhado = trocar(telhado, 'telhado'); telhado4 = trocar(telhado4, 'telhado4'); cilindro = trocar(cilindro, 'cilindro'); copa = trocar(copa, 'copa'); arvore = trocar(arvore, 'arvore'); coqueiro = trocar(coqueiro, 'coqueiro');
  const jan = janelas, par = parede, vid = vidraca, tel = telhas, bar = barquinho, vel = veleiro, nav = navio, avi = aviao;
  janelas = (g, x0, y0, x1, y1, z0, z1, c, a, cor, l = 0.56) => gravando ? gravando.janelas(x0, y0, x1, y1, z0, z1, c, a, cor, l) : jan(g, x0, y0, x1, y1, z0, z1, c, a, cor, l);
  parede = (g, pts, cor, f, luz) => gravando ? gravando.face(pts, cor, luz) : par(g, pts, cor, f, luz);
  vidraca = (g, pts, f, luz) => gravando ? gravando.face(pts, VIDRO, luz) : vid(g, pts, f, luz); telhas = (...a) => { if (!gravando) tel(...a); };
  const nesse = (g, x, y, e, f) => { g.save(); g.translate(x, y); g.scale(e, e); f(gravando); g.restore(); };
  barquinho = (g, x, y, e, cor) => gravando ? nesse(g, x, y, e, G => barco3D(G, cor, false)) : bar(g, x, y, e, cor);
  veleiro = (g, x, y, e, cor, vela) => gravando ? nesse(g, x, y, e, G => barco3D(G, cor, true, vela)) : vel(g, x, y, e, cor, vela);
  navio = (g, x, y, e) => gravando ? nesse(g, x, y, e, G => navio3D(G)) : nav(g, x, y, e);
  aviao = (g, e, z) => gravando ? nesse(g, 0, -z, e, G => aviao3D(G)) : avi(g, e, z);
}

// ---------- Modelos feitos só para o 3D, todos apontados para +x ----------
function barco3D(G, cor, vela, aberta = true) {
  const c = G.cor(cor); G.tronco(0.28, 0.44, 0.68, 0.56, 0, 0.22, 0.41, 0.72, 0.59, 4, c, G.cor('#e6bf86')); G.tronco(0.68, 0.44, 0.76, 0.56, 0, 0.72, 0.41, 0.86, 0.505, 4.4, c, G.cor('#e6bf86'));
  if (vela) { G.cilindro(0.54, 0.5, 4, 34, 0.7, '#e9ecea'); if (aberta) { const b = [255, 255, 255]; G.plano([[0.53, 0.5, 7], [0.53, 0.5, 33], [0.27, 0.52, 7]], b, null, [0, 1, 0]); G.plano([[0.56, 0.5, 7], [0.56, 0.5, 29], [0.8, 0.49, 7]], c, null, [0, 1, 0]); } }
  else { G.caixa(0.32, 0.45, 0.5, 0.55, 4, 11, '#ffffff', cor); G.caixa(0.36, 0.445, 0.47, 0.555, 7, 9.6, VIDRO, null, true); G.cilindro(0.6, 0.5, 4, 18, 0.6, '#8a5a3a'); }
}
function navio3D(G) {
  const c = G.cor('#d8382a'); G.tronco(-0.55, 0.36, 1.2, 0.64, -1, -0.62, 0.32, 1.25, 0.68, 9, c, G.cor('#8b9aa2')); G.tronco(1.2, 0.36, 1.3, 0.64, -1, 1.25, 0.32, 1.52, 0.51, 10, c, G.cor('#8b9aa2')); G.caixa(-0.56, 0.36, -0.32, 0.64, 9, 32, '#ffffff'); G.janelas(-0.56, 0.36, -0.32, 0.64, 20, 31, 3, 2, VIDRO, 0.7);
  for (let k = 0; k < 6; k++) for (let h = 0; h < 2 + k % 2; h++) for (const y of [0.35, 0.505]) G.caixa(-0.26 + k * 0.24, y, -0.04 + k * 0.24, y + 0.145, 9 + h * 6.4, 15.2 + h * 6.4, ['#ff6a3a', '#2f7bd8', '#ffc23a', '#2fa866', '#e6e9ea'][(k * 3 + h + (y > 0.4)) % 5]);
}
function aviao3D(G) {
  const b = [250, 252, 253], a = G.cor('#1f6fe0'); G.tronco(0.22, 0.47, 0.76, 0.53, 0, 0.24, 0.465, 0.8, 0.535, 5, b); G.tronco(0.76, 0.47, 0.86, 0.53, 0, 0.8, 0.465, 0.84, 0.535, 4, b); G.tronco(0.1, 0.485, 0.22, 0.515, 2, 0.08, 0.485, 0.24, 0.515, 5, b);
  for (const s of [-1, 1]) { G.plano([[0.44, 0.5, 1.6], [0.6, 0.5, 1.6], [0.44, 0.5 + s * 0.36, 2.6], [0.36, 0.5 + s * 0.36, 2.6]], b.map(v => v * 0.92), null, [0, 0, 1]); G.plano([[0.1, 0.5, 4.4], [0.2, 0.5, 4.4], [0.12, 0.5 + s * 0.13, 5], [0.06, 0.5 + s * 0.13, 5]], a, null, [0, 0, 1]); G.caixa(0.46, 0.5 + s * 0.14 - 0.015, 0.56, 0.5 + s * 0.14 + 0.015, 0, 2, '#8b9aa2'); }
  G.plano([[0.08, 0.5, 4.6], [0.22, 0.5, 4.6], [0.12, 0.5, 13], [0.05, 0.5, 13]], a, null, [0, 1, 0]);
}
function rodas3D(G, us, v, r = 1.7) { for (const u of us) for (const s of [-1, 1]) G.caixa(0.5 + u - r / MX, 0.5 + s * v - 0.012, 0.5 + u + r / MX, 0.5 + s * v + 0.012, 0, r * 2, '#17191c'); }
function carro3D(G, modelo, cor) { // 0 carro, 1 utilitário, 2 táxi, 3 ônibus
  const c = G.cor(cor), q = (a, b, v, z0, A, B, V, z1, k, t, l) => G.tronco(0.5 + a, 0.5 - v, 0.5 + b, 0.5 + v, z0, 0.5 + A, 0.5 - V, 0.5 + B, 0.5 + V, z1, k, t, l), vd = [52, 84, 104], F = modelo === 3 ? 0.27 : 0.15, V = modelo === 3 ? 0.075 : 0.064;
  if (modelo === 3) { q(-F, F, V, 1.2, -F, F, V, 5.4, c); q(-F, F, V * 0.99, 5.4, -F, F, V * 0.99, 9.4, vd, null, '#ffe3b0'); q(-F, F, V, 9.4, -F, F, V * 0.95, 11.2, c, [240, 243, 244]); for (const u of [-0.18, -0.06, 0.06, 0.18]) q(u - 0.008, u + 0.008, V + 0.002, 5, u - 0.008, u + 0.008, V + 0.002, 9.5, c); rodas3D(G, [-0.17, 0.17], V); }
  else { q(-F, F, V, 1.2, -F + 0.006, F - 0.01, V * 0.96, 4.4, c); if (modelo === 1) q(-F + 0.006, 0.08, V * 0.93, 4.4, -F + 0.03, 0.03, V * 0.82, 8, vd, c); else q(-0.11, 0.08, V * 0.93, 4.4, -0.07, 0.025, V * 0.8, 7.4, vd, c); if (modelo === 2) q(-0.045, 0.005, 0.02, 7.4, -0.045, 0.005, 0.02, 9, [255, 200, 50], null, '#ffd35c'); rodas3D(G, [-0.09, 0.09], V); }
  for (const s of [-1, 1]) { G.caixa(0.5 + F - 0.004, 0.5 + s * V * 0.62 - 0.014, 0.5 + F + 0.004, 0.5 + s * V * 0.62 + 0.014, 2.4, 3.8, '#fff6d8', null, '#fff6d8'); G.caixa(0.5 - F - 0.004, 0.5 + s * V * 0.62 - 0.014, 0.5 - F + 0.004, 0.5 + s * V * 0.62 + 0.014, 2.4, 3.8, '#d8281c', null, '#ff4a38'); }
}
function pessoa3D(G, tipo, passo, chuva) {
  const r = semente(tipo * 3.7 + 1), roupa = G.cor(CORES_ROUPA[tipo % CORES_ROUPA.length]), calca = G.cor(['#2b3f66', '#6a5038', '#5f676e', '#23262b'][Math.floor(r() * 4)]), pele = G.cor(PELES[Math.floor(r() * 4)]), cabelo = G.cor(CABELOS[Math.floor(r() * 5)]), s = 0.82 + r() * 0.18, cx = (x0, x1, y0, y1, z0, z1, c) => G.caixa(0.5 + x0 / MX, 0.5 + y0 / MX, 0.5 + x1 / MX, 0.5 + y1 / MX, z0 * s, z1 * s, c), p = [1.1, 0, -1.1, 0][passo];
  cx(p - 0.6, p + 0.6, -1.1, -0.1, 0, 4, calca); cx(-p - 0.6, -p + 0.6, 0.1, 1.1, 0, 4, calca); cx(-0.8, 0.8, -1.4, 1.4, 4, 7.8, roupa); cx(-p * 0.6 - 0.5, -p * 0.6 + 0.5, -2.1, -1.4, 4.2, 7.6, roupa.map(v => v * 0.9)); cx(p * 0.6 - 0.5, p * 0.6 + 0.5, 1.4, 2.1, 4.2, 7.6, roupa.map(v => v * 0.9)); cx(-0.9, 0.9, -0.9, 0.9, 8, 10, pele); cx(-1.1, 0.8, -1, 1, 9.4, 10.8, cabelo);
  if (chuva) { cx(-0.15, 0.15, -0.15, 0.15, 8, 14, [60, 64, 70]); G.cone(0.5, 0.5, 12 * s, 3.8, 2.4, roupa); }
}
const poste3D = (G, emX) => { const x = emX ? 0.5 : 0.07, y = emX ? 0.07 : 0.5, a = emX ? 0 : 0.14, b = emX ? 0.14 : 0; G.cilindro(x, y, 0, 27, 0.8, '#56616b'); G.caixa(x - 0.008, y - 0.008, x + a + 0.008, y + b + 0.008, 26.4, 27.6, '#56616b'); G.caixa(x + a - 0.03, y + b - 0.03, x + a + 0.03, y + b + 0.03, 25.2, 26.6, '#fffbe6', null, '#fff3c9'); };
// Hélice da turbina e roda-gigante: algumas posições prontas, trocadas conforme giram
function helice3D(G, ang) { const e = z => [0.5 + 0.05, 0.5 + 0.05, z]; for (let k = 0; k < 3; k++) { const a = ang + k * 2.0944, c = Math.cos(a), s = Math.sin(a), q = (x, y) => { const u = (x * c - y * s) / LT, v = x * s + y * c, m = e(78 - v); return [m[0] + u, m[1] - u, m[2]]; }; G.plano([q(-1.8, 0), q(-0.4, -28), q(0.6, -28), q(2.2, -5)], [255, 255, 255], null, [0.7, 0.7, 0]); } G.bola(G.levar(e(78)), 2.2, 2.2, [225, 230, 233], null, 6, 4); }
function ponte3D(G, mascara) { G.caixa(0, 0, 1, 1, -5, -0.4, '#c9c4b8'); for (const [x, y] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) G.cilindro(x, y, -9, -4, 3, '#b0aba0'); for (const [d, a] of [[1, [0.975, 0, 1, 1]], [2, [0, 0.975, 1, 1]], [4, [0, 0, 0.025, 1]], [8, [0, 0, 1, 0.025]]]) if (!(mascara & d)) { G.caixa(...a, 0, 2, '#e9e5da'); G.caixa(...a, 4, 5, '#ff6a4a'); for (const f of [0.03, 0.35, 0.65, 0.95]) { const h = a[2] - a[0] > 0.5, x = h ? f : a[0], y = h ? a[1] : f; G.caixa(x, y, x + 0.025, y + 0.025, 0, 5, '#e9e5da'); } } }
const placaVenda3D = (G, cor) => { G.caixa(0.8, 0.93, 0.815, 0.945, 0, 9, '#f4f1e8'); G.caixa(0.93, 0.93, 0.945, 0.945, 0, 9, '#f4f1e8'); G.caixa(0.78, 0.935, 0.965, 0.95, 5, 12, cor); G.caixa(0.8, 0.951, 0.945, 0.953, 6.5, 10.5, '#ffffff', null, '#ffffff'); };
