// Desenho dos parques, da praia, dos trilhos, dos trens e dos caminhões.

const AREIA = '#e2cf9f', areiaDeHoje = () => comNeve(AREIA, '#e6e2d4');
const LAGO = () => estacao === 3 ? '#b7cdd6' : '#4f8c9c';
// Gente parada: sentada, tomando sol ou brincando
function gentinha(g, x, y, cor, s = 1) {
  if (sombras) return; const [a, b] = P(x, y); elipse(g, a + 1, b, 1.8 * s, 0.7 * s, 'rgba(12,16,20,.3)');
  poli(g, [[a - 1 * s, b], [a + 1 * s, b], [a + 1.2 * s, b - 5 * s], [a - 1.2 * s, b - 5 * s]], cor); elipse(g, a, b - 6.2 * s, 1.1 * s, 1.2 * s, '#b98562');
}
const deitada = (g, x, y, toalha, roupa) => { if (sombras) return; chao(g, x, y, x + 0.17, y + 0.07, toalha); const [a, b] = P(x + 0.03, y + 0.035, 1), [c, d] = P(x + 0.14, y + 0.035, 1); traco(g, [[[a, b], [c, d]]], '#b98562', 1.7); traco(g, [[[a + (c - a) * 0.35, b + (d - b) * 0.35], [a + (c - a) * 0.6, b + (d - b) * 0.6]]], roupa, 2); };
function caminhoCurvo(g, pts, cor, larg) { if (sombras) return; g.beginPath(); const q = pts.map(p => P(...p)); g.moveTo(...q[0]); for (let k = 1; k + 1 < q.length; k++) { const m = k + 2 < q.length ? [(q[k][0] + q[k + 1][0]) / 2, (q[k][1] + q[k + 1][1]) / 2] : q[k + 1]; g.quadraticCurveTo(...q[k], ...m); } g.strokeStyle = natural(cor); g.lineWidth = larg; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.lineCap = 'butt'; }
function laguinho(g, x, y, rx, ry) { const [a, b] = P(x, y); elipse(g, a, b, rx + 2, ry + 1.2, '#8f8a68'); forma(g, q => q.ellipse(a, b, rx, ry, 0, 0, 7), degrade(g, [a, b - ry], [a, b + ry], estacao === 3 ? '#c9d8df' : '#8fb0ba', LAGO())); traco(g, [[[a - rx * 0.5, b - 1], [a - rx * 0.1, b - 1.4]], [[a + 1, b + ry * 0.45], [a + rx * 0.55, b + ry * 0.4]]], 'rgba(255,255,255,.5)', 0.6); }
const cercado = (g, x0, y0, x1, y1, h, cor) => { for (const [a, b] of [[P(x0, y1), P(x1, y1)], [P(x1, y0), P(x1, y1)], [P(x0, y0), P(x1, y0)], [P(x0, y0), P(x0, y1)]]) { const l = []; for (let k = 0; k <= 6; k++) { const q = entreP(a, b, k / 6); l.push([q, [q[0], q[1] - h]]); } for (const z of [h * 0.5, h]) l.push([[a[0], a[1] - z], [b[0], b[1] - z]]); traco(g, l, cor, 0.7); } };
const CORES_PANO = ['#b5483a', '#3b638c', '#d9a02c', '#4f7f5c', '#8a4a6a', '#e07b3a'];

Object.assign(PINTURA, {
  // ---- Parques
  parquinho(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#7dbb5e'); chao(g, 0.12, 0.14, 0.9, 0.86, '#d8b27c'); chao(g, 0.14, 0.16, 0.88, 0.84, '#c98f5e'); chao(g, 0.58, 0.54, 0.86, 0.82, '#5f97a8');
    arvore(g, 0.08, 0.08, 1, '#4c9a4e'); arvore(g, 0.9, 0.1, 0.9, '#e58fb0');
    // casinha com escorregador
    for (const [x, y] of [[0.28, 0.24], [0.46, 0.24], [0.28, 0.42], [0.46, 0.42]]) bloco(g, x - 0.012, y - 0.012, x + 0.012, y + 0.012, 0, 20, '#8a5a3a'); bloco(g, 0.27, 0.23, 0.47, 0.43, 10, 11.4, '#d9a02c'); telhado4(g, 0.24, 0.2, 0.5, 0.46, 20, 28, '#b5483a');
    poli(g, [P(0.47, 0.28, 11), P(0.47, 0.38, 11), P(0.72, 0.38, 1), P(0.72, 0.28, 1)], '#e0bd3c'); traco(g, [[P(0.47, 0.38, 13), P(0.72, 0.38, 2.6)]], '#c79a1e', 1.2);
    // balanço
    traco(g, [[P(0.2, 0.62), P(0.24, 0.66, 17)], [P(0.28, 0.7), P(0.24, 0.66, 17)], [P(0.46, 0.62), P(0.5, 0.66, 17)], [P(0.54, 0.7), P(0.5, 0.66, 17)], [P(0.24, 0.66, 17), P(0.5, 0.66, 17)]], '#3b638c', 1.3); for (const x of [0.32, 0.42]) traco(g, [[P(x, 0.66, 17), P(x, 0.7, 5)], [P(x + 0.04, 0.66, 17), P(x + 0.04, 0.7, 5)], [P(x, 0.7, 5), P(x + 0.04, 0.7, 5)]], '#4b555e', 0.6); gentinha(g, 0.34, 0.72, '#b5483a', 0.8);
    traco(g, [[P(0.62, 0.74, 7), P(0.84, 0.6, 2)]], '#b5483a', 1.8); cilindro(g, 0.73, 0.67, 0, 4, 1.8, '#5b6470'); gentinha(g, 0.6, 0.48, '#d9a02c', 0.8); gentinha(g, 0.8, 0.48, '#4f7f5c', 0.8);
  },
  caes(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#7dbb5e'); chao(g, 0.1, 0.42, 0.9, 0.58, '#d3bd90'); arvore(g, 0.14, 0.14, 1.15, '#4c9a4e'); arvore(g, 0.86, 0.14, 0.95, '#3f8f49');
    if (!sombras) cercado(g, 0.05, 0.05, 0.95, 0.95, 6, '#6a7278');
    poli(g, [P(0.3, 0.28), P(0.3, 0.38), P(0.44, 0.38, 9), P(0.44, 0.28, 9)], '#d9a02c'); poli(g, [P(0.44, 0.28, 9), P(0.44, 0.38, 9), P(0.58, 0.38), P(0.58, 0.28)], '#3b638c'); poli(g, [P(0.3, 0.38), P(0.44, 0.38, 9), P(0.58, 0.38)], '#a87a1e');
    for (const x of [0.2, 0.34, 0.48]) traco(g, [[P(x, 0.68), P(x, 0.68, 8)], [P(x, 0.8), P(x, 0.8, 8)], [P(x, 0.68, 4), P(x, 0.8, 4)]], '#b5483a', 1);
    cilindro(g, 0.72, 0.74, 0, 7, 6, '#b5483a'); if (!sombras) elipse(g, ...P(0.72, 0.74, 7), 4, 2, '#20242a');
    if (!sombras) for (const [x, y, c] of [[0.5, 0.5, '#8a5a3a'], [0.7, 0.46, '#e6dcc6'], [0.26, 0.52, '#2b2e33'], [0.62, 0.88, '#b9853f']]) { const [a, b] = P(x, y); elipse(g, a + 1, b + 0.6, 3.6, 1.2, 'rgba(12,16,20,.3)'); elipse(g, a, b - 2.2, 2.9, 1.5, c); elipse(g, a + 3, b - 3.6, 1.4, 1.3, c); traco(g, [[[a - 1.8, b - 1.4], [a - 1.8, b + 0.6]], [[a + 1.6, b - 1.4], [a + 1.6, b + 0.6]], [[a - 2.6, b - 2.6], [a - 4.2, b - 4.6]]], c, 0.9); }
    gentinha(g, 0.86, 0.6, '#3b638c'); gentinha(g, 0.14, 0.62, '#8a4a6a');
  },
  skate(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#7dbb5e'); chao(g, 0.05, 0.05, 0.95, 0.95, '#b9b7af'); arvore(g, 0.07, 0.1, 0.8, '#4c9a4e');
    const [a, b] = P(0.36, 0.42); for (const [r, c] of [[15.5, '#d6d3ca'], [14, '#8f8d86'], [11, '#a8a69e'], [8, '#c2c0b8']]) elipse(g, a, b + (15.5 - r) * 0.22, r, r * 0.5, c);
    poli(g, [P(0.66, 0.1, 13), P(0.66, 0.42, 13), P(0.8, 0.42), P(0.8, 0.1)], '#c9c6bd'); bloco(g, 0.56, 0.1, 0.66, 0.42, 0, 13, '#a5a39b');
    bloco(g, 0.12, 0.76, 0.6, 0.86, 0, 8, '#b5483a'); if (!sombras) { for (const [x, c] of [[0.14, '#d9a02c'], [0.24, '#3b638c'], [0.34, '#e07b3a'], [0.44, '#4f7f5c'], [0.52, '#8a4a6a']]) S(g, 0.86, x, x + 0.07, 1.4 + (x * 30) % 2, 6.6, c); traco(g, [[P(0.7, 0.7, 4), P(0.9, 0.7, 4)], [P(0.7, 0.7), P(0.7, 0.7, 4)], [P(0.9, 0.7), P(0.9, 0.7, 4)]], '#5b6470', 1.4); }
    gentinha(g, 0.74, 0.62, '#2b3a55'); gentinha(g, 0.36, 0.42, '#d9a02c'); gentinha(g, 0.86, 0.84, '#8a4a6a'); arvore(g, 0.92, 0.94, 0.7, '#58a84c');
  },
  trilha(g) {
    chao(g, 0, 0, 1, 1, '#74ad55'); caminhoCurvo(g, [[0, 0.62], [0.3, 0.56], [0.46, 0.76], [0.7, 0.6], [0.68, 0.36], [1, 0.3]], '#c9ab78', 4.6);
    for (const [x, y, s, c] of [[0.12, 0.1, 1.35, '#37844a'], [0.4, 0.08, 1.2, '#3f8f49'], [0.68, 0.1, 1.35, '#5aa653'], [0.92, 0.1, 1, '#37844a'], [0.24, 0.3, 1.25, '#5aa653'], [0.5, 0.32, 1.4, '#37844a'], [0.08, 0.42, 1.15, '#3f8f49'], [0.88, 0.52, 1.25, '#3f8f49'], [0.14, 0.82, 1.3, '#4c9a4e'], [0.32, 0.92, 1, '#e2a23b'], [0.6, 0.9, 1.3, '#37844a'], [0.86, 0.82, 1.2, '#5aa653']]) arvore(g, x, y, s, c);
    bloco(g, 0.4, 0.62, 0.52, 0.66, 1.5, 2.8, '#8a5a3a'); gentinha(g, 0.7, 0.52, '#b5483a');
  },
  pedalinho(g) {
    chao(g, 0.01, 0.01, 0.99, 0.99, '#7dbb5e'); laguinho(g, 0.5, 0.52, 25, 11.8); arvore(g, 0.1, 0.12, 1.15, '#4c9a4e'); arvore(g, 0.4, 0.06, 0.95, '#e58fb0'); arvore(g, 0.9, 0.16, 1.05, '#3f8f49'); arvore(g, 0.08, 0.5, 0.9, '#58a84c');
    bloco(g, 0.62, 0.72, 0.72, 1, 0.6, 2, '#a8794f'); bloco(g, 0.54, 0.66, 0.8, 0.74, 0.6, 2, '#b88954'); bloco(g, 0.8, 0.8, 0.95, 0.95, 0, 11, '#efe9dc'); telhado4(g, 0.77, 0.77, 0.98, 0.98, 11, 18, '#3b638c'); S(g, 0.95, 0.84, 0.92, 4, 9, VIDRO, true);
    if (!sombras) for (const [x, y] of [[0.36, 0.42], [0.62, 0.4], [0.42, 0.66]]) { const [a, b] = P(x, y); elipse(g, a, b, 4.4, 2, '#f4f1e8'); elipse(g, a - 0.6, b - 1.4, 3, 1.5, '#ffffff'); traco(g, [[[a + 3.4, b - 0.8], [a + 3.8, b - 5.4]], [[a + 3.8, b - 5.4], [a + 5.2, b - 5]]], '#ffffff', 1.2); elipse(g, a + 5.4, b - 4.9, 0.7, 0.5, '#e07b3a'); elipse(g, a - 0.4, b - 3.6, 0.9, 1, '#b98562'); }
    arvore(g, 0.2, 0.92, 1, '#4c9a4e');
  },
  jardim(g) {
    chao(g, 0.01, 0.01, 0.99, 0.99, '#7dbb5e'); chao(g, 0.02, 0.6, 0.98, 0.68, '#e3d5b4'); chao(g, 0.46, 0.5, 0.54, 0.99, '#e3d5b4');
    arvore(g, 0.08, 0.1, 1.05, '#3f8f49'); arvore(g, 0.92, 0.1, 1.05, '#58a84c');
    // estufa de vidro com cúpula
    bloco(g, 0.18, 0.18, 0.82, 0.52, 0, 2.4, '#d9d3c4'); vidro(g, 0.2, 0.2, 0.8, 0.5, 2.4, 14, 1, '#a8d4c2'); telhado4(g, 0.2, 0.2, 0.8, 0.5, 14, 21, '#bfe0d6'); cilindro(g, 0.5, 0.35, 14, 25, 9, '#b4dccb'); if (!sombras) { const [a, b] = P(0.5, 0.35, 25); forma(g, q => { q.ellipse(a, b, 9, 9.5, 0, Math.PI, 0); q.ellipse(a, b, 9, 4.5, 0, 0, Math.PI); q.closePath(); }, degrade(g, [a - 9, b - 9], [a + 9, b], '#e4f6ee', '#7fb3a4'), '#f0ffdf'); traco(g, [[[a, b - 9.5], [a, b + 4.4]], [[a - 5, b - 7.8], [a - 4.4, b + 3.8]], [[a + 5, b - 7.8], [a + 4.4, b + 3.8]], [[a, b - 9.5], [a, b - 14]]], '#f2faf6', 0.7); }
    for (const [x0, x1, c] of [[0.06, 0.42, 0], [0.58, 0.94, 3]]) for (let k = 0; k < 3; k++) { const y = 0.72 + k * 0.085, cor = estacao === 3 ? '#8fa39a' : CORES_PANO[(c + k) % 6]; chao(g, x0, y, x1, y + 0.06, '#5f7f45'); if (!sombras) for (let x = x0 + 0.02; x < x1; x += 0.034) { const [a, b] = P(x, y + 0.03); elipse(g, a, b - 1.6, 1.5, 1.2, cor); elipse(g, a - 0.4, b - 2.1, 0.6, 0.5, '#fff3d6'); } }
    gentinha(g, 0.5, 0.64, '#3b638c'); gentinha(g, 0.3, 0.65, '#d9a02c');
  },
  aquatico(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#e4dcc4'); const piscina = (x0, y0, x1, y1) => { chao(g, x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, '#f2efe6'); chao(g, x0, y0, x1, y1, estacao === 3 ? '#a9c6cf' : '#3fa3c4', 0, '#58c9e8'); traco(g, [[P(x0 + 0.04, y0 + 0.06), P(x1 - 0.06, y0 + 0.06)], [P(x0 + 0.08, y1 - 0.06), P(x1 - 0.04, y1 - 0.06)]], 'rgba(255,255,255,.6)', 0.8); };
    piscina(0.08, 0.58, 0.6, 0.92); piscina(0.7, 0.4, 0.92, 0.62);
    for (const [x, y] of [[0.1, 0.1], [0.28, 0.1], [0.1, 0.28], [0.28, 0.28]]) bloco(g, x - 0.012, y - 0.012, x + 0.012, y + 0.012, 0, 25, '#8f969b'); bloco(g, 0.08, 0.08, 0.3, 0.3, 25, 27, '#d9a02c'); telhado4(g, 0.06, 0.06, 0.32, 0.32, 33, 41, '#3b638c'); if (!sombras) for (const [x, y] of [[0.1, 0.1], [0.28, 0.1], [0.1, 0.28], [0.28, 0.28]]) traco(g, [[P(x, y, 27), P(x, y, 33)]], '#8f969b', 1);
    const tubo = (pts, cor) => { caminhoCurvo(g, pts, tom(cor, 0.6), 6); caminhoCurvo(g, pts.map(([x, y, z]) => [x, y, z + 1]), cor, 4.4); caminhoCurvo(g, pts.map(([x, y, z]) => [x, y, z + 1.6]), tom(cor, 1.35), 1.4); };
    tubo([[0.3, 0.16, 25], [0.62, 0.12, 21], [0.82, 0.2, 16], [0.66, 0.34, 11], [0.8, 0.44, 3]], '#d9a02c'); tubo([[0.18, 0.3, 25], [0.16, 0.5, 18], [0.4, 0.46, 12], [0.34, 0.62, 7], [0.36, 0.7, 2]], '#b5483a');
    guardaSol(g, 0.74, 0.76, '#b5483a'); guardaSol(g, 0.9, 0.8, '#d9a02c'); deitada(g, 0.66, 0.88, '#3b638c', '#b5483a'); coqueiro(g, 0.94, 0.94, 0.75); coqueiro(g, 0.94, 0.1, 0.8); for (const [x, y, c] of [[0.2, 0.72, '#d9a02c'], [0.48, 0.8, '#b5483a'], [0.8, 0.52, '#4f7f5c']]) { const [a, b] = P(x, y); elipse(g, a, b, 2.4, 1.2, c); elipse(g, a, b - 1, 1.1, 1.1, '#b98562'); }
  },
  zoologico(g) {
    chao(g, 0.01, 0.01, 0.99, 0.99, '#7dbb5e'); chao(g, 0.46, 0.02, 0.55, 0.98, '#e3d5b4'); chao(g, 0.02, 0.48, 0.98, 0.56, '#e3d5b4'); chao(g, 0.06, 0.06, 0.42, 0.43, '#c9b27c'); chao(g, 0.6, 0.6, 0.94, 0.94, '#b9a878'); laguinho(g, 0.78, 0.24, 10, 4.6);
    arvore(g, 0.1, 0.1, 1.05, '#58a84c'); arvore(g, 0.94, 0.08, 0.9, '#3f8f49'); arvore(g, 0.64, 0.42, 0.75, '#4c9a4e');
    if (!sombras) {
      const girafa = (x, y, s) => { const [a, b] = P(x, y), c = '#d9a552'; elipse(g, a + 2, b + 0.6, 6 * s, 1.8 * s, 'rgba(12,16,20,.28)'); traco(g, [[[a - 3 * s, b - 7 * s], [a - 3.4 * s, b]], [[a - 1.4 * s, b - 7 * s], [a - 1.6 * s, b + 0.6]], [[a + 2.4 * s, b - 7 * s], [a + 2.4 * s, b]], [[a + 3.6 * s, b - 7 * s], [a + 4 * s, b + 0.6]]], c, 1.1 * s); elipse(g, a, b - 9 * s, 4.6 * s, 2.7 * s, c); poli(g, [[a + 2 * s, b - 10 * s], [a + 4.6 * s, b - 9 * s], [a + 7.4 * s, b - 21 * s], [a + 5.6 * s, b - 21 * s]], c); elipse(g, a + 7.6 * s, b - 21.6 * s, 2.3 * s, 1.3 * s, c); for (const [u, v] of [[-2, -9.6], [0, -8.4], [1.6, -10], [4, -13], [5.4, -17]]) elipse(g, a + u * s, b + v * s, 0.8 * s, 0.7 * s, '#7a4f24'); };
      const elefante = (x, y, s) => { const [a, b] = P(x, y), c = '#8d9296'; elipse(g, a + 2, b + 0.6, 7 * s, 2.2 * s, 'rgba(12,16,20,.28)'); for (const u of [-3.6, -1.4, 1.8, 3.6]) poli(g, [[a + (u - 1) * s, b - 5 * s], [a + (u + 1) * s, b - 5 * s], [a + (u + 0.9) * s, b + 0.4], [a + (u - 0.9) * s, b + 0.4]], tom(c, 0.8)); elipse(g, a, b - 7 * s, 5.8 * s, 3.9 * s, c); elipse(g, a + 5.6 * s, b - 8.4 * s, 2.7 * s, 2.7 * s, c); elipse(g, a + 3.8 * s, b - 8.4 * s, 1.8 * s, 2.5 * s, tom(c, 0.8)); traco(g, [[[a + 7.6 * s, b - 7.6 * s], [a + 8.4 * s, b - 2.4 * s]]], c, 1.6 * s); };
      girafa(0.18, 0.28, 1); girafa(0.34, 0.24, 0.85); elefante(0.74, 0.78, 1); for (const [x, y] of [[0.72, 0.22], [0.82, 0.28]]) { const [a, b] = P(x, y); elipse(g, a, b - 1, 2, 1, '#e58fb0'); traco(g, [[[a + 1.4, b - 1.6], [a + 2, b - 5.4]]], '#e58fb0', 0.8); }
      cercado(g, 0.05, 0.05, 0.43, 0.44, 3.4, '#a98a62'); cercado(g, 0.59, 0.59, 0.95, 0.95, 3.4, '#a98a62');
    }
    bloco(g, 0.08, 0.7, 0.36, 0.92, 0, 11, '#efe2c4'); telhado4(g, 0.05, 0.67, 0.39, 0.95, 11, 20, '#4f7f5c'); S(g, 0.92, 0.18, 0.27, 0, 8, '#6d4a2c', '#ffd9a0'); gentinha(g, 0.5, 0.52, '#b5483a'); gentinha(g, 0.5, 0.74, '#3b638c'); gentinha(g, 0.28, 0.52, '#d9a02c');
  },

  // ---- Praia
  praia(g, n, v = 0) {
    chao(g, -0.005, -0.005, 1.005, 1.005, areiaDeHoje()); const r = semente(v * 13 + 5); if (!sombras) for (let k = 0; k < 26; k++) elipse(g, ...P(0.05 + r() * 0.9, 0.05 + r() * 0.9), 1 + r() * 2.6, 0.5 + r() * 0.9, r() < 0.5 ? 'rgba(150,120,70,.16)' : 'rgba(255,246,220,.35)');
    if (estacao === 3) { if (v % 3 === 0) coqueiro(g, 0.3, 0.3, 0.9); if (v % 3 === 1) gentinha(g, 0.5, 0.5, '#27466f'); return; }
    const c = CORES_PANO[v % 6], d = CORES_PANO[(v + 2) % 6];
    if (v !== 3) { guardaSol(g, 0.3, 0.3, c); deitada(g, 0.38, 0.36, d, c); } if (v % 2 === 0) { guardaSol(g, 0.7, 0.64, d); deitada(g, 0.5, 0.74, c, '#2b3a55'); }
    if (v === 1) { gentinha(g, 0.7, 0.4, c); gentinha(g, 0.78, 0.66, d); if (!sombras) elipse(g, ...P(0.74, 0.54, 7), 1.5, 1.5, '#f2efe6'); }
    if (v === 3) { coqueiro(g, 0.36, 0.34, 1.05); coqueiro(g, 0.72, 0.6, 0.85); deitada(g, 0.4, 0.62, c, d); }
    if (v === 4) { gentinha(g, 0.74, 0.26, d); if (!sombras) { const [a, b] = P(0.26, 0.76); poli(g, [[a - 4, b], [a + 4, b], [a + 3, b - 4], [a - 3, b - 4]], '#c9ab6c'); for (const u of [-2.6, 0, 2.6]) poli(g, [[a + u - 0.9, b - 4], [a + u + 0.9, b - 4], [a + u, b - 7]], '#b8975a'); } }
    if (v === 5) { gentinha(g, 0.6, 0.28, '#d9a02c'); if (!sombras) { const [a, b] = P(0.8, 0.8); poli(g, [[a - 1.6, b], [a + 1.6, b], [a + 1.3, b - 17], [a, b - 19], [a - 1.3, b - 17]], '#f2efe6'); traco(g, [[[a, b], [a, b - 18]]], '#b5483a', 0.8); } }
  },
  calcadao(g) { // ondas de pedra portuguesa que continuam de um quadro para o outro
    chao(g, -0.005, -0.005, 1.005, 1.005, comNeve('#e9e6dd')); if (!sombras) { const pts = f => { const l = []; for (let k = 0; k <= 12; k++) l.push([k / 12, f + Math.sin(k / 12 * Math.PI * 2) * 0.05]); return l; }; for (let q = 0; q < 4; q++) poli(g, [...pts(0.06 + q * 0.25).map(p => P(...p)), ...pts(0.17 + q * 0.25).reverse().map(p => P(...p))], estacao === 3 ? '#9aa1a4' : '#3a3d42'); }
    coqueiro(g, 0.2, 0.22, 1); bloco(g, 0.56, 0.16, 0.8, 0.22, 2, 3.4, '#8a5a3a'); gentinha(g, 0.4, 0.66, '#b5483a'); gentinha(g, 0.72, 0.6, '#3b638c');
  },
  quiosque(g) {
    chao(g, -0.005, -0.005, 1.005, 1.005, areiaDeHoje()); chao(g, 0.14, 0.12, 0.72, 0.66, '#b88954'); bloco(g, 0.26, 0.22, 0.6, 0.5, 0, 6, '#3f8f8a'); bloco(g, 0.3, 0.26, 0.56, 0.46, 6, 14, '#efe6cf'); if (!sombras) { S(g, 0.5, 0.28, 0.58, 6, 6.8, '#d8b582'); S(g, 0.46, 0.33, 0.53, 7, 13, '#5c4630', '#ffd9a0'); }
    for (const [x, y] of [[0.2, 0.18], [0.66, 0.18], [0.2, 0.58], [0.66, 0.58]]) bloco(g, x - 0.012, y - 0.012, x + 0.012, y + 0.012, 0, 15, '#7a5a3c'); telhado4(g, 0.12, 0.1, 0.74, 0.66, 15, 29, '#b89a5a');
    guardaSol(g, 0.86, 0.36, '#d9a02c'); guardaSol(g, 0.84, 0.78, '#b5483a'); guardaSol(g, 0.36, 0.86, '#3b638c'); gentinha(g, 0.78, 0.44, '#8a4a6a'); gentinha(g, 0.5, 0.76, '#4f7f5c'); coqueiro(g, 0.08, 0.72, 0.95);
  },
  volei(g) {
    chao(g, -0.005, -0.005, 1.005, 1.005, areiaDeHoje()); const l = (...p) => traco(g, p, '#3b638c', 0.9); l([P(0.12, 0.2), P(0.88, 0.2)], [P(0.88, 0.2), P(0.88, 0.74)], [P(0.88, 0.74), P(0.12, 0.74)], [P(0.12, 0.74), P(0.12, 0.2)]);
    if (!sombras) { const a = P(0.5, 0.16), b = P(0.5, 0.78); traco(g, [[a, [a[0], a[1] - 17]], [b, [b[0], b[1] - 17]]], '#5b6470', 1.4); const m = []; for (let k = 0; k <= 9; k++) { const q = entreP(a, b, k / 9); m.push([[q[0], q[1] - 16], [q[0], q[1] - 9]]); } for (const z of [9, 11.4, 13.7, 16]) m.push([[a[0], a[1] - z], [b[0], b[1] - z]]); traco(g, m, '#f2efe6', 0.5); traco(g, [[[a[0], a[1] - 16], [b[0], b[1] - 16]]], '#d9a02c', 1); elipse(g, ...P(0.36, 0.46, 22), 1.7, 1.7, '#e8c04a'); }
    for (const [x, y, c] of [[0.28, 0.34, '#b5483a'], [0.24, 0.6, '#b5483a'], [0.72, 0.36, '#3b638c'], [0.76, 0.6, '#3b638c']]) gentinha(g, x, y, c, 1.05); guardaSol(g, 0.3, 0.92, '#4f7f5c'); coqueiro(g, 0.92, 0.92, 0.8);
  },
  salvaVidas(g) {
    chao(g, -0.005, -0.005, 1.005, 1.005, areiaDeHoje()); for (const [x, y] of [[0.36, 0.34], [0.64, 0.34], [0.36, 0.6], [0.64, 0.6]]) bloco(g, x - 0.015, y - 0.015, x + 0.015, y + 0.015, 0, 13, '#b88954'); if (!sombras) traco(g, [[P(0.5, 0.6, 13), P(0.5, 0.86)], [P(0.58, 0.6, 13), P(0.58, 0.86)], ...[0.2, 0.4, 0.6, 0.8].map(f => [P(0.5, 0.6 + f * 0.26, 13 * (1 - f)), P(0.58, 0.6 + f * 0.26, 13 * (1 - f))])], '#8a5a3a', 1);
    bloco(g, 0.3, 0.28, 0.7, 0.64, 13, 14.6, '#d8b582'); bloco(g, 0.36, 0.32, 0.64, 0.54, 14.6, 25, '#d9a02c'); S(g, 0.54, 0.4, 0.6, 17, 23, VIDRO, true); E(g, 0.64, 0.36, 0.5, 17, 23, VIDRO, true); telhado4(g, 0.3, 0.27, 0.7, 0.6, 25, 32, '#b5483a'); bandeira(g, 0.82, 0.3, 26, '#4f7f5c'); if (!sombras) { const [a, b] = P(0.72, 0.8, 1); elipse(g, a, b, 3.2, 1.8, '#e8743a'); elipse(g, a, b, 1.5, 0.8, AREIA); } gentinha(g, 0.3, 0.76, '#b5483a', 1.05);
  },
  pier(g) {
    for (const [x, y] of [[0.3, 0.12], [0.7, 0.12], [0.3, 0.5], [0.7, 0.5], [0.3, 0.88], [0.7, 0.88], [0.1, 0.3], [0.1, 0.7], [0.9, 0.3], [0.9, 0.7]]) cilindro(g, x, y, -4, 5, 1.4, '#6d5140');
    for (const [a, b, c, d] of [[0, 0.24, 1, 0.76], [0.24, 0, 0.76, 1]]) { S(g, d, a, c, 3.6, 5, '#8a6546'); E(g, c, b, d, 3.6, 5, '#8a6546'); chao(g, a, b, c, d, '#b88954', 5); } const l = []; for (let k = 1; k < 16; k++) l.push([P(k / 16, 0.24, 5), P(k / 16, 0.76, 5)]); traco(g, l, 'rgba(70,44,24,.4)', 0.4);
    for (const [x, y] of [[0.26, 0.26], [0.74, 0.26], [0.26, 0.74], [0.74, 0.74]]) { const [a, b] = P(x, y, 5); poli(g, [[a - 0.6, b], [a + 0.6, b], [a + 0.6, b - 13], [a - 0.6, b - 13]], '#4b555e'); elipse(g, a, b - 14, 1.7, 1.7, '#f4ecd2', '#ffe9b0'); }
    if (!sombras) { g.save(); g.translate(0, -5); gentinha(g, 0.4, 0.68, '#3b638c'); gentinha(g, 0.62, 0.4, '#b5483a'); traco(g, [[P(0.4, 0.68, 4), P(0.5, 0.98, 12)]], '#5c3f2a', 0.7); g.restore(); }
  },

  // ---- Trens
  trilho: g => pintarTrilho(g, 5, false, false),
  estacaoTrem(g) {
    lote(g, '#c4beb0'); chao(g, 0.03, 0.8, 0.97, 0.97, '#a8a297'); chao(g, 0.03, 0.8, 0.97, 0.825, '#e0bd3c'); chao(g, 0.8, 0.03, 0.97, 0.97, '#a8a297'); chao(g, 0.8, 0.03, 0.825, 0.8, '#e0bd3c');
    bloco(g, 0.1, 0.1, 0.72, 0.56, 0, 20, '#b8604a'); janelas(g, 0.1, 0.1, 0.72, 0.56, 3, 17, 5, 1, VIDRO); telhado(g, 0.06, 0.06, 0.76, 0.6, 20, 31, '#5b6470', '#b8604a'); bloco(g, 0.32, 0.4, 0.5, 0.6, 0, 40, '#c77b58'); telhado4(g, 0.29, 0.37, 0.53, 0.63, 40, 50, '#4b555e');
    if (!sombras) { const [a, b] = P(0.41, 0.6, 32); elipse(g, a, b, 4.2, 4.4, '#5c4630'); elipse(g, a, b, 3.4, 3.6, '#f7f3e6', '#fff0c4'); traco(g, [[[a, b], [a, b - 2.6]], [[a, b], [a + 1.8, b + 0.8]]], '#20242a', 0.7); S(g, 0.601, 0.36, 0.46, 0, 9, '#4b3a2c', '#ffd9a0'); }
    for (const x of [0.12, 0.34, 0.56, 0.76]) bloco(g, x - 0.01, 0.75, x + 0.01, 0.77, 0, 14, '#4b555e'); poli(g, [P(0.06, 0.6, 17), P(0.8, 0.6, 17), P(0.8, 0.86, 14), P(0.06, 0.86, 14)], '#7f8d92'); S(g, 0.86, 0.06, 0.8, 12.6, 14, '#5b6470'); gentinha(g, 0.3, 0.9, '#3b638c'); gentinha(g, 0.62, 0.9, '#b5483a'); gentinha(g, 0.9, 0.5, '#d9a02c'); bloco(g, 0.84, 0.16, 0.94, 0.28, 0, 5, '#b88954');
  },
});
Object.assign(ALTURA, { parquinho: 28, caes: 14, skate: 14, trilha: 24, pedalinho: 20, jardim: 42, aquatico: 42, zoologico: 26, praia: 16, calcadao: 24, quiosque: 30, volei: 20, salvaVidas: 34, pier: 18, trilho: 8, estacaoTrem: 50 });

// ---------- Melhorias: o que aparece em volta do prédio a cada nível ----------
function enfeitar(g, tipo, n) {
  if (sombras) return;
  if (!['praia', 'calcadao', 'pier', 'eolicaMar', 'plataforma'].includes(tipo)) {
    for (let k = 0; k < 7; k++) if (k !== 3) for (const [x, y] of [[0.965, 0.1 + k * 0.128], [0.1 + k * 0.128, 0.965]]) { const [a, b] = P(x, y); elipse(g, a, b - 1.2, 2.9, 2.1, tom(folha('#4c9a4e'), 0.7)); elipse(g, a - 0.5, b - 1.9, 2.1, 1.4, comNeve(folha('#4c9a4e'), '#eaf1f4')); if (n > 2 && estacao !== 3) elipse(g, a + 0.4, b - 2.6, 0.8, 0.7, CORES_PANO[k % 6]); }
    if (n > 1) for (const [x, y] of [[0.965, 0.03], [0.03, 0.965]]) { const [a, b] = P(x, y); poli(g, [[a - 0.7, b], [a + 0.7, b], [a + 0.5, b - 16], [a - 0.5, b - 16]], '#39434a'); elipse(g, a, b - 17.4, 2, 2.1, '#f4ecd2', '#ffe9b0'); }
  } else if (tipo === 'praia') for (let k = 0; k < Math.min(3, n); k++) guardaSol(g, [0.12, 0.86, 0.56][k], [0.6, 0.2, 0.1][k], CORES_PANO[k + 1]);
  // placa com uma estrela por nível; no último ela é dourada
  const [a, b] = P(0.95, 0.95), ouro = n >= 4; poli(g, [[a - 0.6, b + 0.6], [a + 0.6, b + 0.6], [a + 0.6, b - 8], [a - 0.6, b - 8]], '#5c4630'); const l = 4.5 + n * 1.9; poli(g, [[a - l, b - 8], [a + l, b - 8], [a + l, b - 13], [a - l, b - 13]], ouro ? '#7b2f3a' : '#27466f');
  for (let k = 0; k <= n; k++) { const x = a + (k - n / 2) * 3.7, y = b - 10.4; forma(g, q => { for (let s = 0; s < 10; s++) { const an = s * 0.6283 - 1.571, r = s % 2 ? 0.7 : 1.75; q[s ? 'lineTo' : 'moveTo'](x + Math.cos(an) * r, y + Math.sin(an) * r); } q.closePath(); }, ouro ? '#ffd84a' : '#f7f3e6', ouro ? '#ffe28a' : '#ffffff'); }
}

// ---------- Trilhos ----------
const PONTAS = [[1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]];
const mascaraTrilho = (c, i) => LADOS.reduce((m, [dx, dy], d) => { const x = i % TAM + dx, y = Math.floor(i / TAM) + dy; return dentro(x, y) && ehTrilho(c.cel[idx(x, y)]) ? m | 1 << d : m; }, 0);
function pintarTrilho(g, mascara, ponte, naRua) {
  if (sombras) return; let l = [0, 1, 2, 3].filter(d => mascara >> d & 1); if (l.length < 2) l = l.length ? [l[0], (l[0] + 2) % 4] : [0, 2];
  const pares = []; for (const p of l) for (const q of l) if (p < q && (l.length === 2 || (q - p) === 2 || l.length === 3)) pares.push([p, q]);
  const linhas = pares.map(([p, q]) => { const a = PONTAS[p], b = PONTAS[q], reta = q - p === 2, pts = [], n = reta ? 8 : 12; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t, m = [0.5, 0.5]; const x = reta ? a[0] * u + b[0] * t : u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], y = reta ? a[1] * u + b[1] * t : u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]; let dx = reta ? b[0] - a[0] : 2 * u * (m[0] - a[0]) + 2 * t * (b[0] - m[0]), dy = reta ? b[1] - a[1] : 2 * u * (m[1] - a[1]) + 2 * t * (b[1] - m[1]); const c = Math.hypot(dx, dy) || 1; pts.push([x, y, -dy / c, dx / c]); } return pts; });
  const lado = (p, d) => P(p[0] + p[2] * d, p[1] + p[3] * d), fita = (pts, d, cor) => poli(g, [...pts.map(p => lado(p, d)), ...pts.slice().reverse().map(p => lado(p, -d))], cor);
  if (ponte) bloco(g, 0.02, 0.02, 0.98, 0.98, -5, 0, '#8f8a80', '#a39e93'); else if (!naRua) chao(g, 0.0, 0.0, 1, 1, comNeve('#8f9a63', '#dde6eb'));
  for (const pts of linhas) fita(pts, naRua ? 0.16 : 0.21, naRua ? '#5c5f62' : comNeve('#8c857a', '#c3c8ca'));
  if (!naRua) for (const pts of linhas) { const r = semente(pts[0][0] * 9 + pts[0][1] * 5 + 3); for (let k = 0; k < 40; k++) { const p = pts[Math.floor(r() * pts.length)], [a, b] = lado(p, (r() - 0.5) * 0.4); elipse(g, a + r() * 3 - 1.5, b + r() * 1.5, 0.7, 0.45, r() < 0.5 ? '#6f695f' : '#b0a99c'); } traco(g, pts.slice(0, -1).map((p, k) => [lado(p, 0.15), lado(p, -0.15)]), '#5c4433', 1.9); }
  for (const pts of linhas) for (const d of [-0.085, 0.085]) { const s = pts.slice(1).map((p, k) => [lado(pts[k], d), lado(p, d)]); traco(g, s.map(q => q.map(([a, b]) => [a + 0.3, b + 0.6])), 'rgba(20,22,26,.5)', 1.3); traco(g, s, '#b9bec2', 1); }
}
// Cancela do cruzamento: sobe e desce nos dois lados do trilho
function pintarCancela(g, trilhoEmX, fechada) {
  for (const s of [0, 1]) { const q = s ? 0.9 : 0.1, [a, b] = trilhoEmX ? P(s ? 0.9 : 0.1, s ? 0.78 : 0.22) : P(s ? 0.78 : 0.22, q), [c, d] = trilhoEmX ? P(s ? 0.5 : 0.5, s ? 0.78 : 0.22) : P(s ? 0.78 : 0.22, 0.5); poli(g, [[a - 0.9, b], [a + 0.9, b], [a + 0.9, b - 9], [a - 0.9, b - 9]], '#e6e6df'); elipse(g, a, b - 10.4, 1.7, 1.7, '#20242a'); elipse(g, a, b - 10.4, 1, 1, fechada ? '#ff4a38' : '#5b3030', fechada && '#ff5a44'); const p = fechada ? [c, d - 6] : [a + (c - a) * 0.16, b - 21]; for (let k = 0; k < 5; k++) traco(g, [[entreP([a, b - 6], p, k / 5), entreP([a, b - 6], p, (k + 1) / 5)]], k % 2 ? '#f2efe6' : '#c23a2c', 1.5); }
}
function pintarSemaforo(g, verdeX) { const [a, b] = P(0.95, 0.95); poli(g, [[a - 0.7, b], [a + 0.7, b], [a + 0.5, b - 15], [a - 0.5, b - 15]], '#39434a'); for (const [s, v] of [[-1, verdeX], [1, !verdeX]]) { poli(g, [[a + s * 2.2 - 1.4, b - 20], [a + s * 2.2 + 1.4, b - 20], [a + s * 2.2 + 1.4, b - 13], [a + s * 2.2 - 1.4, b - 13]], '#20242a'); elipse(g, a + s * 2.2, b - (v ? 14.6 : 18.3), 1, 1, v ? '#4fd07a' : '#ff4a38', v ? '#6ff09a' : '#ff5a44'); } }

// ---------- Caminhões e trens, pintados nas 4 direções ----------
const TREM = { l: 72, a: 56, cx: 36, cy: 38, escala: 3.5 };
// Caixas ao longo do veículo: u cresce para a frente. Pinta primeiro o que está mais longe
function caixas(g, d, lista) {
  const [dx, dy] = LADOS[d], s = dx + dy; const base = p => p[1] - p[0] > 0.3 && p[5] <= 4 ? 0 : 1, meio = p => Math.round((p[0] + p[1]) * 50) * s; lista = lista.slice().sort((p, q) => base(p) - base(q) || meio(p) - meio(q) || p[4] - q[4]);
  for (const [u0, u1, v0, v1, z0, z1, cor, topo] of lista) { const a = s > 0 ? u0 : -u1, b = s > 0 ? u1 : -u0; if (dx) bloco(g, 0.5 + a, 0.5 + v0, 0.5 + b, 0.5 + v1, z0, z1, cor, topo); else bloco(g, 0.5 + v0, 0.5 + a, 0.5 + v1, 0.5 + b, z0, z1, cor, topo); }
}
function lateral(g, d, u0, u1, v, z0, z1, cor, luz) { const [dx, dy] = LADOS[d], s = dx + dy, a = s > 0 ? u0 : -u1, b = s > 0 ? u1 : -u0; if (dx) S(g, 0.5 + v + 0.002, 0.5 + a, 0.5 + b, z0, z1, cor, luz); else E(g, 0.5 + v + 0.002, 0.5 + a, 0.5 + b, z0, z1, cor, luz); }
function sombraNoChao(g, d, c, v) { const [dx] = LADOS[d]; poli(g, (dx ? [P(0.5 - c, 0.5 - v), P(0.5 + c, 0.5 - v), P(0.5 + c, 0.55 + v), P(0.5 - c, 0.55 + v)] : [P(0.5 - v, 0.5 - c), P(0.55 + v, 0.5 - c), P(0.55 + v, 0.5 + c), P(0.5 - v, 0.5 + c)]).map(([x, y]) => [x + 1.6, y + 0.4]), 'rgba(12,16,20,.34)'); }
const rodas = (g, d, us, v) => { const [dx, dy] = LADOS[d], s = dx + dy; for (const u of us) { const [x, y] = dx ? P(0.5 + u * s, 0.5 + v, 1.5) : P(0.5 + v, 0.5 + u * s, 1.5); elipse(g, x, y, 1.6, 1.7, '#17191c'); elipse(g, x, y, 0.7, 0.75, '#8f969b'); } };
function pintarCaminhao(g, d, item) {
  const c = CORES_ITEM[item] || '#b88954', v = 0.075; sombraNoChao(g, d, 0.24, v);
  const carga = item === 'madeira' ? [[-0.21, 0.08, -0.06, -0.02, 3.6, 6, '#8a5a3a'], [-0.21, 0.08, 0.0, 0.05, 3.6, 6, '#9a6b43'], [-0.2, 0.07, -0.03, 0.02, 6, 8.2, '#a8794f']]
    : ['pedra', 'ferro', 'graos'].includes(item) ? [[-0.22, 0.09, -v, v, 3.4, 7, '#c9983c'], [-0.2, 0.07, -0.055, 0.055, 7, 8.6, c]] : item === 'aco' || item === 'vidro' || item === 'tijolo' ? [[-0.21, -0.07, -0.065, 0.065, 3.4, 8, c], [-0.06, 0.08, -0.065, 0.065, 3.4, 8.4, tom(c, 0.9)]] : [[-0.22, 0.09, -v, v, 3.2, 11, '#e6e6df']];
  caixas(g, d, [[-0.23, 0.1, -v, v, 1.4, 3.4, '#4b555e'], ...carga, [0.11, 0.22, -v, v, 1.4, 9, '#b5483a']]); lateral(g, d, 0.14, 0.2, v, 5.4, 8.2, '#a9c0ca', '#ffe3b0'); if (carga.length === 1) lateral(g, d, -0.2, 0.07, v, 5, 8, c);
  const [dx, dy] = LADOS[d]; if (dx + dy > 0) (dx ? E : S)(g, 0.722, 0.44, 0.56, 5.2, 8.2, '#a9c0ca', '#ffe3b0'); rodas(g, d, [-0.16, -0.08, 0.16], v);
}
function pintarVagao(g, d, tipo, item) {
  const v = 0.095, c = 0.34; sombraNoChao(g, d, c, v); const [dx, dy] = LADOS[d], frente = dx + dy > 0;
  if (tipo === 'loco') { caixas(g, d, [[-c, c, -v, v, 1.4, 4, '#2b2e33'], [-c, 0.1, -v * 0.9, v * 0.9, 4, 12.5, '#b5483a'], [0.1, 0.24, -v, v, 4, 15, '#b5483a', '#7b2f3a'], [0.24, c, -v * 0.9, v * 0.9, 4, 9.5, '#d9a02c']]); lateral(g, d, -c, 0.1, v * 0.9, 6.6, 8, '#d9a02c'); lateral(g, d, 0.12, 0.22, v, 9.4, 13.4, '#a9c0ca', '#ffe3b0'); if (frente) { const [a, b] = dx ? P(0.5 + c, 0.5, 7) : P(0.5, 0.5 + c, 7); elipse(g, a, b, 1.5, 1.5, '#fff6d8', '#fff6d8'); } }
  else if (tipo === 'gente') { caixas(g, d, [[-c, c, -v, v, 1.4, 3.4, '#2b2e33'], [-c, c, -v, v, 3.4, 13.4, '#dfe2e0', '#8f9699']]); lateral(g, d, -c, c, v, 4.4, 6, '#b5483a'); for (let k = 0; k < 5; k++) lateral(g, d, -0.3 + k * 0.125, -0.3 + k * 0.125 + 0.09, v, 7.4, 11.4, '#6f8b98', '#ffe3b0'); }
  else { const cor = item && CORES_ITEM[item]; caixas(g, d, [[-c, c, -v, v, 1.4, 4, '#39434a'], ...(cor ? [[-0.31, -0.11, -0.08, 0.08, 4, 10.4, cor], [-0.1, 0.1, -0.08, 0.08, 4, 11.4, tom(cor, 0.88)], [0.11, 0.31, -0.08, 0.08, 4, 10, cor]] : [[-c, c, -v, -v + 0.015, 4, 7, '#6a7278'], [-c, c, v - 0.015, v, 4, 7, '#7a838a']])]); }
  rodas(g, d, [-0.24, -0.14, 0.14, 0.24], v);
}

// ---------- Socorro e proteção contra tempestades ----------
function pintarSocorro(g, d, tipo, luz) {
  const v = 0.075, c = 0.2; sombraNoChao(g, d, c, v); const giro = (u, z) => caixas(g, d, [[u, u + 0.03, -0.05, -0.005, z, z + 1.6, luz ? '#ff4a38' : '#5b2a28'], [u, u + 0.03, 0.005, 0.05, z, z + 1.6, luz ? '#2c3f66' : '#4a8cff']]);
  const acende = (u, z) => { const [dx, dy] = LADOS[d], s = dx + dy, [x, y] = dx ? P(0.5 + u * s, 0.5 + (luz ? -0.03 : 0.03), z) : P(0.5 + (luz ? -0.03 : 0.03), 0.5 + u * s, z); elipse(g, x, y, 1.6, 1.3, luz ? '#ff6a58' : '#7ab0ff', luz ? '#ff5a44' : '#6aa4ff'); };
  if (tipo === 'saude') { caixas(g, d, [[-c, 0.08, -v, v, 1.4, 10.6, '#f6f6f2'], [0.08, c, -v, v, 1.4, 7.6, '#f6f6f2']]); lateral(g, d, -c, c, v, 3.6, 5, '#c9362c'); lateral(g, d, -0.09, -0.06, v, 5.8, 9.6, '#c9362c'); lateral(g, d, -0.12, -0.03, v, 7, 8.4, '#c9362c'); lateral(g, d, 0.09, 0.17, v, 5, 7.2, '#6f8b98', '#ffe3b0'); giro(0.03, 10.6); acende(0.05, 13); }
  else if (tipo === 'crime') { caixas(g, d, [[-0.17, 0.17, -0.066, 0.066, 1.2, 4.2, '#f1f1ec'], [-0.11, 0.07, -0.056, 0.056, 4.2, 7, '#27466f', '#f1f1ec']]); lateral(g, d, -0.17, 0.17, 0.066, 2.2, 3.4, '#27466f'); giro(-0.03, 7); acende(-0.01, 9.4); }
  else if (tipo === 'fogo') { caixas(g, d, [[-0.26, 0.1, -v, v, 1.4, 8.6, '#b8281e'], [0.11, 0.24, -v, v, 1.4, 9.8, '#b8281e'], [-0.24, 0.14, -0.03, 0.03, 10, 11, '#d5d9db']]); lateral(g, d, -0.26, 0.1, v, 3.6, 4.6, '#f1f1ec'); for (const u of [-0.22, -0.1]) lateral(g, d, u, u + 0.09, v, 5.4, 7.8, '#8f969b'); lateral(g, d, 0.14, 0.22, v, 6, 9, '#6f8b98', '#ffe3b0'); giro(0.16, 9.8); acende(0.18, 12.2); }
  else { caixas(g, d, [[-c, 0.07, -v, v, 1.4, 6, '#e0a92c'], [0.07, c, -v, v, 1.4, 8.4, '#e0a92c'], [-0.16, 0.02, -0.02, 0.02, 6, 9.4, '#8f969b'], [-0.2, -0.1, -0.04, 0.04, 9.4, 12.4, '#f1f1ec']]); lateral(g, d, 0.1, 0.17, v, 5.2, 7.8, '#6f8b98', '#ffe3b0'); acende(0.12, 9.6); }
  rodas(g, d, tipo === 'fogo' ? [-0.18, -0.1, 0.17] : [-0.12, 0.12], tipo === 'crime' ? 0.066 : v);
}
Object.assign(PINTURA, {
  galeria(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#7dbb5e'); chao(g, 0.1, 0.1, 0.9, 0.9, '#b9b7af'); chao(g, 0.2, 0.2, 0.8, 0.56, '#5b6470'); chao(g, 0.22, 0.22, 0.78, 0.54, '#20262b'); if (!sombras) for (let k = 0; k < 9; k++) chao(g, 0.24 + k * 0.062, 0.22, 0.262 + k * 0.062, 0.54, '#8f969b');
    bloco(g, 0.24, 0.66, 0.5, 0.86, 0, 9, '#9aa4a8'); elipse(g, ...P(0.37, 0.86, 4.4), 5, 3.8, '#20262b'); bloco(g, 0.6, 0.68, 0.78, 0.84, 0, 12, '#3f7f9a'); S(g, 0.84, 0.64, 0.74, 3, 9, '#e8eef0'); arvore(g, 0.9, 0.14, 0.7, '#4c9a4e');
  },
  piscinao(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#7dbb5e'); bloco(g, 0.08, 0.08, 0.92, 0.92, 0, 4, '#b5b1a6'); chao(g, 0.13, 0.13, 0.87, 0.87, '#8f8b80', 4); poli(g, [P(0.13, 0.13, 4), P(0.87, 0.13, 4), P(0.8, 0.2, -3), P(0.2, 0.2, -3)], '#7d796f'); poli(g, [P(0.13, 0.13, 4), P(0.13, 0.87, 4), P(0.2, 0.8, -3), P(0.2, 0.2, -3)], '#9a968b'); chao(g, 0.2, 0.2, 0.84, 0.84, LAGO(), 0); traco(g, [[P(0.3, 0.4), P(0.44, 0.4)], [P(0.5, 0.62), P(0.7, 0.62)]], 'rgba(255,255,255,.5)', 0.7);
    bloco(g, 0.66, 0.08, 0.9, 0.24, 4, 16, '#c77b58'); S(g, 0.24, 0.74, 0.82, 4, 12, '#39434a'); for (const x of [0.2, 0.32]) cilindro(g, x, 0.9, 0, 9, 3.4, '#3f7f9a'); cercado(g, 0.04, 0.04, 0.96, 0.96, 5, '#8f969b');
  },
  paraRaios(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#7dbb5e'); chao(g, 0.26, 0.26, 0.74, 0.74, '#b9b7af'); bloco(g, 0.38, 0.38, 0.62, 0.62, 0, 5, '#8f8b80');
    if (sombras) return registrarSombra([P(0.48, 0.48), P(0.52, 0.48), P(0.52, 0.52), P(0.48, 0.52)], 0, 92);
    const [a, b] = P(0.5, 0.5, 5), l = []; for (let z = 0; z < 78; z += 8) { const r = 6 - z * 0.066, q = 6 - (z + 8) * 0.066; l.push([[a - r, b - z], [a + q, b - z - 8]], [[a + r, b - z], [a - q, b - z - 8]]); } traco(g, l, '#7d868c', 0.7); traco(g, [[[a - 6, b], [a - 0.6, b - 82]], [[a + 6, b], [a + 0.6, b - 82]]], '#aab2b7', 1.2); traco(g, [[[a, b - 80], [a, b - 98]]], '#c98f4e', 1.4); elipse(g, a, b - 84, 2.4, 2.4, '#c98f4e'); arvore(g, 0.14, 0.8, 0.7, '#58a84c');
  },
});
Object.assign(ALTURA, { galeria: 18, piscinao: 22, paraRaios: 102 });
