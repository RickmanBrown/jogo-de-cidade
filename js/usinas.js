// Desenhos das usinas, da limpeza, do campo do time e dos enfeites das festas.

const cone2 = (g, x, y, z0, z1, r0, r1, cor, n = 5) => { for (let k = 0; k < n; k++) cilindro(g, x, y, z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n, r0 + (r1 - r0) * k / (n - 1), cor); };
const poste2 = (g, x, y, z, h, cor = '#5d666c', l = 0.8) => { const [a, b] = P(x, y, z); poli(g, [[a - l, b], [a + l, b], [a + l * 0.6, b - h], [a - l * 0.6, b - h]], cor); };
const trafo = (g, x, y) => { bloco(g, x, y, x + 0.12, y + 0.1, 0, 9, '#9fb0b8'); for (const u of [0.02, 0.06, 0.1]) { const [a, b] = P(x + u, y + 0.05, 9); elipse(g, a, b - 2, 1.2, 2.2, '#b5623a'); } };
const torreLuz = (g, x, y, h) => { const [a, b] = P(x, y), c = '#7d888f'; traco(g, [[[a - 4, b], [a, b - h]], [[a + 4, b], [a, b - h]], [[a - 3, b - h * 0.25], [a + 2, b - h * 0.5]], [[a + 3, b - h * 0.25], [a - 2, b - h * 0.5]], [[a - 7, b - h * 0.78], [a + 7, b - h * 0.78]], [[a - 5, b - h * 0.92], [a + 5, b - h * 0.92]]], c, 1.1); };
const sacoLixo = (g, x, y, z, r, cor) => { const [a, b] = P(x, y, z); elipse(g, a, b - r * 0.8, r, r * 0.9, cor); elipse(g, a, b - r * 1.75, r * 0.3, r * 0.32, cor); };

Object.assign(PINTURA, {
  hidreletrica(g) { // lago alto atrás, barragem com comportas, queda d'água e casa de máquinas
    chao(g, 0.02, 0.02, 0.98, 0.98, '#8f8d84'); bloco(g, 0.02, 0.02, 0.98, 0.3, 0, 30, '#8a7f6c', '#2f93cf'); if (!sombras) for (const [x, y] of [[0.2, 0.12], [0.55, 0.2], [0.8, 0.1]]) elipse(g, ...P(x, y, 30.4), 5, 1.4, '#7cc7ea');
    bloco(g, 0.02, 0.3, 0.98, 0.4, 0, 36, '#d5d1c6', '#e4e1d8'); for (let k = 0; k < 9; k++) S(g, 0.4, 0.05 + k * 0.105, 0.07 + k * 0.105, 36, 39, '#f2efe6');
    for (let k = 0; k < 3; k++) { const x = 0.07 + k * 0.17; poli(g, [P(x, 0.4, 30), P(x + 0.12, 0.4, 30), P(x + 0.12, 0.62, 1), P(x, 0.62, 1)], '#eaf5fa'); poli(g, [P(x + 0.03, 0.402, 29.6), P(x + 0.055, 0.402, 29.6), P(x + 0.055, 0.622, 1), P(x + 0.03, 0.622, 1)], '#a9d6ea'); poli(g, [P(x + 0.08, 0.402, 29.6), P(x + 0.095, 0.402, 29.6), P(x + 0.095, 0.622, 1), P(x + 0.08, 0.622, 1)], '#a9d6ea'); bloco(g, x - 0.04, 0.38, x - 0.005, 0.56, 0, 40, '#c2beb2'); bloco(g, x + 0.01, 0.33, x + 0.11, 0.37, 36, 42, '#c9433a'); }
    bloco(g, 0.54, 0.38, 0.575, 0.56, 0, 40, '#c2beb2'); chao(g, 0.02, 0.62, 0.55, 0.98, '#3f9fd2'); if (!sombras) for (let k = 0; k < 6; k++) elipse(g, ...P(0.08 + k * 0.085, 0.655), 4.4, 1.8, '#f2fafd');
    bloco(g, 0.58, 0.4, 0.95, 0.62, 0, 19, '#e8e5da', '#b9c4c9'); janelas(g, 0.58, 0.4, 0.95, 0.62, 5, 16, 4, 1, VIDRO); for (let k = 0; k < 4; k++) cilindro(g, 0.63 + k * 0.09, 0.5, 19, 23, 3, '#2f6fb8');
    trafo(g, 0.62, 0.74); trafo(g, 0.79, 0.74); torreLuz(g, 0.86, 0.92, 34);
  },
  pch(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#8fbf6a'); chao(g, 0.02, 0.36, 0.98, 0.72, '#3f9fd2'); bloco(g, 0.3, 0.32, 0.4, 0.76, 0, 12, '#c9c4b6'); for (const y of [0.42, 0.55]) poli(g, [P(0.4, y, 10), P(0.4, y + 0.1, 10), P(0.52, y + 0.1, 0.8), P(0.52, y, 0.8)], '#eaf5fa');
    bloco(g, 0.42, 0.08, 0.82, 0.32, 0, 15, '#b8694b'); S(g, 0.32, 0.47, 0.57, 0, 10, '#4b3a2c'); S(g, 0.32, 0.64, 0.76, 5, 11, VIDRO, true); telhado(g, 0.39, 0.05, 0.85, 0.35, 15, 24, '#a5492f', '#b8694b');
    if (!sombras) { const [a, b] = P(0.62, 0.4, 9); for (let k = 0; k < 8; k++) { const an = k * 0.785; traco(g, [[[a, b], [a + Math.cos(an) * 9, b + Math.sin(an) * 9]]], '#7a5230', 1.4); } } trafo(g, 0.8, 0.8); arvore(g, 0.14, 0.18, 0.9, '#4c9a4e'); arvore(g, 0.16, 0.88, 0.7, '#5aa653');
  },
  biomassa(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#b6a988'); chamine(g, 0.2, 0.18, 56, '#c9c4ba', 4.2); bloco(g, 0.34, 0.1, 0.9, 0.46, 0, 26, '#7f9f5a'); janelas(g, 0.34, 0.1, 0.9, 0.46, 8, 23, 4, 1, VIDRO); telhado(g, 0.31, 0.07, 0.93, 0.49, 26, 34, '#5d7a45', '#7f9f5a');
    cilindro(g, 0.17, 0.46, 0, 26, 6.5, '#dfe3e0'); poli(g, [P(0.42, 0.72, 3), P(0.48, 0.72, 3), P(0.48, 0.46, 20), P(0.42, 0.46, 20)], '#5b6470'); pilha(g, 0.36, 0.8, 10, '#c79a4e'); pilha(g, 0.6, 0.84, 8, '#b98a42'); pilha(g, 0.14, 0.82, 6, '#a5793a'); caminhao(g, 0.66, 0.62, '#b5483a', '#c79a4e');
  },
  gas(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, PISO); for (const x of [0.2, 0.44]) { bloco(g, x - 0.1, 0.1, x + 0.1, 0.56, 0, 20, '#dfe5e8'); faixas(g, x - 0.1, 0.1, x + 0.1, 0.56, 0, 3, '#3a76b5', 1, 2); cilindro(g, x, 0.18, 20, 58, 4.4, '#eef0f0'); if (!sombras) elipse(g, ...P(x, 0.18, 54), 4.4, 2.2, '#c9433a'); }
    for (const [x, y] of [[0.74, 0.24], [0.76, 0.56]]) { cilindro(g, x, y, 0, 15, 9.5, '#f4f5f3'); const [a, b] = P(x, y, 15); elipse(g, a, b - 1.5, 9.2, 5.6, '#ffffff'); S(g, y + 0.21, x - 0.06, x + 0.06, 5, 8, '#e0a92c'); }
    for (const y of [0.66, 0.72]) bloco(g, 0.1, y, 0.62, y + 0.025, 3, 5, '#e0b13c'); trafo(g, 0.12, 0.8); trafo(g, 0.3, 0.8); torreLuz(g, 0.62, 0.88, 32); bloco(g, 0.78, 0.8, 0.94, 0.92, 0, 11, '#c9d3d6');
  },
  nuclear(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#b9beb8'); for (const [x, y] of [[0.24, 0.22], [0.66, 0.2]]) { cone2(g, x, y, 0, 38, 15, 9.6, '#e9ebe8'); cone2(g, x, y, 38, 60, 9.6, 11, '#eff1ee', 3); }
    cilindro(g, 0.28, 0.68, 0, 26, 11, '#f2efe6'); { const [a, b] = P(0.28, 0.68, 26); elipse(g, a, b - 1, 11, 9.4, '#fbf8f0'); } S(g, 0.92, 0.22, 0.34, 0, 9, '#5b6470');
    bloco(g, 0.5, 0.5, 0.94, 0.76, 0, 20, '#8fb4c8'); janelas(g, 0.5, 0.5, 0.94, 0.76, 8, 17, 6, 1, VIDRO, 0.7); bloco(g, 0.5, 0.5, 0.94, 0.54, 20, 25, '#d8a92c'); trafo(g, 0.56, 0.84); trafo(g, 0.74, 0.84); mastro(g, 0.93, 0.45, 0, 44);
  },
  bateria(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#a9b4a6'); for (let l = 0; l < 3; l++) for (let k = 0; k < 2; k++) { const x = 0.08 + k * 0.42, y = 0.1 + l * 0.25; bloco(g, x, y, x + 0.36, y + 0.15, 1.5, 14, '#f1f4f4'); S(g, y + 0.15, x + 0.02, x + 0.34, 9.5, 11.5, '#2fa866', '#5dff9a'); for (let j = 0; j < 5; j++) S(g, y + 0.15, x + 0.03 + j * 0.065, x + 0.075 + j * 0.065, 3, 7.5, '#7d8a92'); }
    bloco(g, 0.1, 0.84, 0.26, 0.94, 0, 9, '#d8a92c'); trafo(g, 0.7, 0.83);
  },
  subestacao(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#c4bfae'); torreLuz(g, 0.2, 0.2, 58); torreLuz(g, 0.8, 0.22, 58); for (let k = 0; k < 3; k++) trafo(g, 0.2 + k * 0.22, 0.44); for (const x of [0.18, 0.42, 0.66, 0.88]) poste2(g, x, 0.66, 0, 20, '#8b959b', 1);
    if (!sombras) traco(g, [[P(0.18, 0.66, 20), P(0.88, 0.66, 20)], [P(0.18, 0.66, 17), P(0.88, 0.66, 17)], [P(0.2, 0.2, 45), P(0.8, 0.22, 45)]], '#4b555e', 0.7); bloco(g, 0.1, 0.76, 0.42, 0.92, 0, 12, '#e4ddc9'); S(g, 0.92, 0.2, 0.28, 0, 9, '#d8a92c'); cercado(g, 0.05, 0.05, 0.95, 0.95, 6, '#8b959b');
  },
  aterroLixo(g) { // morro em camadas, já com grama de um lado, trator e tanque de chorume
    chao(g, 0.02, 0.02, 0.98, 0.98, '#a88f66'); chao(g, 0.06, 0.06, 0.94, 0.74, '#2f353b'); for (const [r, z, c] of [[0, 0, '#8a7350'], [0.09, 8, '#96805a'], [0.18, 15, '#8fae5c']]) bloco(g, 0.09 + r, 0.09 + r * 0.8, 0.91 - r, 0.71 - r * 0.8, z, z + 8, c);
    if (!sombras) { const r = semente(4); for (let k = 0; k < 26; k++) { const x = 0.12 + r() * 0.76, y = 0.62 + r() * 0.07; sacoLixo(g, x, y, 8.3, 1.3 + r() * 0.9, ['#23282c', '#e8e8e2', '#2f6fb0', '#c43a30', '#e0b13c', '#3a8f4a'][k % 6]); } }
    escavadeira(g, 0.62, 0.8); caminhao(g, 0.12, 0.8, '#e8862c', '#3a8f4a'); cilindro(g, 0.9, 0.9, 0, 9, 5, '#d9dcd6'); poste2(g, 0.5, 0.42, 23, 12, '#c9433a');
  },
  coleta(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#9a9c9a'); bloco(g, 0.08, 0.08, 0.92, 0.46, 0, 20, '#ece9df'); S(g, 0.46, 0.08, 0.92, 16, 20, '#e8862c'); for (let k = 0; k < 3; k++) S(g, 0.46, 0.13 + k * 0.26, 0.33 + k * 0.26, 0, 14, '#4b555e', k === 1 && '#ffe3b0');
    bloco(g, 0.12, 0.12, 0.4, 0.34, 20, 28, '#dcd8cb'); janelas(g, 0.12, 0.12, 0.4, 0.34, 21, 27, 3, 1, VIDRO); for (let k = 0; k < 2; k++) caminhao(g, 0.14 + k * 0.4, 0.56, '#e8862c', '#3a8f4a'); ['#2f6fb0', '#c43a30', '#3c8f4c', '#d8a92c'].forEach((c, k) => bloco(g, 0.12 + k * 0.14, 0.82, 0.22 + k * 0.14, 0.92, 0, 7, c)); arvore(g, 0.86, 0.86, 0.6, '#4c9a4e');
  },
  incinerador(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#a9aaa4'); cilindro(g, 0.17, 0.2, 0, 78, 5.4, '#f1f1ec'); if (!sombras) for (const z of [60, 70]) { const [a, b] = P(0.17, 0.2, z); poli(g, [[a - 5.6, b], [a + 5.6, b], [a + 5.6, b - 4], [a - 5.6, b - 4]], '#d8412f'); }
    bloco(g, 0.3, 0.08, 0.92, 0.5, 0, 36, '#4f8a72'); bloco(g, 0.3, 0.5, 0.92, 0.64, 0, 18, '#d9ded8'); for (let k = 0; k < 3; k++) S(g, 0.64, 0.35 + k * 0.19, 0.48 + k * 0.19, 0, 12, '#39434a', k === 2 && '#ffb765'); janelas(g, 0.3, 0.08, 0.92, 0.5, 24, 33, 6, 1, VIDRO, 0.7); S(g, 0.505, 0.5, 0.72, 22, 23.5, '#f2efe6');
    caminhao(g, 0.36, 0.74, '#e8862c', '#3a8f4a'); trafo(g, 0.08, 0.6); torreLuz(g, 0.14, 0.88, 34); sacoLixo(g, 0.78, 0.82, 0, 3, '#23282c'); sacoLixo(g, 0.86, 0.85, 0, 2.6, '#2f353b');
  },
  fossa(g) {
    chao(g, 0.03, 0.03, 0.97, 0.97, '#8fbf6a'); for (const [x, y] of [[0.3, 0.32], [0.66, 0.32], [0.48, 0.66]]) { cilindro(g, x, y, 0, 5, 9, '#c4c0b4'); const [a, b] = P(x, y, 5); elipse(g, a, b, 5, 2.5, '#6f7a74'); elipse(g, a, b, 3.6, 1.8, '#8b958f'); }
    bloco(g, 0.74, 0.62, 0.92, 0.8, 0, 11, '#d9cdb2'); telhado4(g, 0.71, 0.59, 0.95, 0.83, 11, 16, '#a5492f'); poste2(g, 0.48, 0.44, 0, 16, '#8b959b', 1); arvore(g, 0.14, 0.86, 0.7, '#4c9a4e'); arvore(g, 0.88, 0.12, 0.6, '#5aa653');
  },
  esgoto(g) { // da água marrom à limpa, tanque a tanque
    chao(g, 0.02, 0.02, 0.98, 0.98, '#a9bf8a'); for (const [x, y, c, l] of [[0.24, 0.26, '#7a5f38', '#8c7148'], [0.62, 0.26, '#7f8a4a', '#94a05c'], [0.26, 0.66, '#3f9fd2', '#8fd0e8']]) { cilindro(g, x, y, 0, 7, 11.5, '#dcdcd4'); const [a, b] = P(x, y, 7); elipse(g, a, b, 9.8, 4.9, c); elipse(g, a - 2, b - 1, 3.6, 1.1, l); poli(g, [[a - 10, b - 2.4], [a + 10, b - 2.4], [a + 10, b - 1.2], [a - 10, b - 1.2]], '#5d8fb0'); }
    for (let k = 0; k < 3; k++) { bloco(g, 0.52, 0.52 + k * 0.1, 0.78, 0.6 + k * 0.1, 0, 4, '#cfcfc6', ['#8c7a45', '#6f9a7a', '#4aa8d8'][k]); } bloco(g, 0.82, 0.5, 0.95, 0.8, 0, 14, '#e8e5da'); janelas(g, 0.82, 0.5, 0.95, 0.8, 4, 12, 2, 1, VIDRO); bloco(g, 0.86, 0.06, 0.94, 0.4, 2, 5, '#4f7f9c'); arvore(g, 0.14, 0.9, 0.5, '#4c9a4e'); arvore(g, 0.62, 0.92, 0.6, '#5aa653');
  },
  campoFut(g) {
    chao(g, 0.02, 0.02, 0.98, 0.98, '#8a7a5c'); for (let k = 0; k < 6; k++) chao(g, 0.12 + k * 0.127, 0.3, 0.247 + k * 0.127, 0.82, k % 2 ? '#4fa34a' : '#5fb557', 0.2, '#8fe08a'); const l = (...p) => traco(g, p, '#ffffff', 0.9), q = (a, b, c, d) => l([P(a, b, 0.5), P(c, b, 0.5)], [P(c, b, 0.5), P(c, d, 0.5)], [P(c, d, 0.5), P(a, d, 0.5)], [P(a, d, 0.5), P(a, b, 0.5)]);
    q(0.14, 0.32, 0.86, 0.8); l([P(0.5, 0.32, 0.5), P(0.5, 0.8, 0.5)]); q(0.14, 0.45, 0.25, 0.67); q(0.75, 0.45, 0.86, 0.67); if (!sombras) { g.strokeStyle = '#ffffff'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(...P(0.5, 0.56, 0.5), 5, 2.5, 0, 0, 7); g.stroke(); }
    for (let k = 0; k < 4; k++) bloco(g, 0.1, 0.04 + k * 0.055, 0.9, 0.095 + k * 0.055, 0, 16 - k * 4, k % 2 ? '#2f6fb8' : '#f2c230'); if (!sombras) { const r = semente(8); for (let k = 0; k < 34; k++) { const f = Math.floor(r() * 4); elipse(g, ...P(0.13 + r() * 0.74, 0.07 + f * 0.055, 17.6 - f * 4), 1.2, 1.4, ['#f2c230', '#2f6fb8', '#ffffff', '#c98a5e'][k % 4]); } }
    bloco(g, 0.1, 0.02, 0.9, 0.05, 16, 30, '#e8e5da'); poli(g, [P(0.08, 0.02, 32), P(0.92, 0.02, 32), P(0.92, 0.2, 28), P(0.08, 0.2, 28)], '#c9433a'); for (const x of [0.135, 0.865]) { traco(g, [[P(x, 0.51), P(x, 0.51, 6)], [P(x, 0.61), P(x, 0.61, 6)], [P(x, 0.51, 6), P(x, 0.61, 6)]], '#ffffff', 1); }
    for (const [x, y] of [[0.05, 0.28], [0.95, 0.28], [0.05, 0.9], [0.95, 0.9]]) { poste2(g, x, y, 0, 40); const [a, b] = P(x, y, 40); poli(g, [[a - 4.5, b - 5], [a + 4.5, b - 5], [a + 4.5, b], [a - 4.5, b]], '#e9ecea', '#ffffff'); }
  },
});
Object.assign(ALTURA, { hidreletrica: 42, pch: 26, biomassa: 56, gas: 58, nuclear: 60, bateria: 16, subestacao: 58, aterroLixo: 34, coleta: 30, incinerador: 78, fossa: 18, esgoto: 18, campoFut: 42 });
Object.assign(FUMACAS, { biomassa: [[0.2, 0.18, 58]], gas: [[0.2, 0.18, 60]], incinerador: [[0.17, 0.2, 80]], nuclear: [[0.24, 0.22, 62], [0.66, 0.2, 62]] });

// ---------- Só no 3D ----------
// Sacos na calçada, do primeiro ao monte que ninguém recolheu
function sacos3D(G, n) {
  const r = semente(n * 5.1), cor = ['#23282c', '#2f353b', '#1c3a5c', '#23282c', '#5a3a2a']; for (let k = 0; k < 2 + n * 3; k++) { const x = 0.12 + r() * 0.5, y = 0.93 + r() * 0.05, q = 1.7 + r() * 1.4; G.bola([x, y, q * 0.8], q, q * 0.95, G.cor(cor[k % 5]), null, 6, 3); G.caixa(x - 0.005, y - 0.005, x + 0.005, y + 0.005, q * 1.6, q * 2.1, cor[k % 5]); }
  if (n > 1) { G.caixa(0.66, 0.92, 0.75, 0.98, 0, 4.4, '#b98a58'); G.caixa(0.7, 0.9, 0.78, 0.95, 0, 3, '#a5793a'); }
}
const CORES_FESTA = { natal: ['#ff4a3a', '#ffd84a', '#3fe07a', '#5ab4ff', '#ffffff'], carnaval: ['#ff3fa0', '#ffd02e', '#2fd0c4', '#8a5cff', '#ff7a2e', '#3fe07a'], saoJoao: ['#ff4a3a', '#ffd02e', '#2f8fe8', '#3fc464', '#ff8a2e', '#ffffff'], aniversario: ['#2f7bd8', '#ffd02e', '#ffffff', '#ff5a7a'] };
// Cordão de um lado a outro da rua, preso nos postes. Em rua que segue em x, ele cruza em y
function cordao3D(G, id, emX, forte) {
  const cores = CORES_FESTA[id].map(c => [G.cor(c), c]), n = 11, em = (t, z, dx = 0) => emX ? [0.5 + dx, 0.05 + t * 0.9, z] : [0.05 + t * 0.9, 0.5 + dx, z], alt = t => 25 - 16 * t * (1 - t);
  const caixinha = (w, r, h, c) => G.caixa(w[0] - r, w[1] - r, w[0] + r, w[1] + r, w[2] - h, w[2], c[0], null, id === 'natal' ? c[1] : null);
  for (const lado of emX ? [[0.5, 0.95]] : [[0.95, 0.5]]) G.cilindro(lado[0], lado[1], 0, 26, 0.8, '#56616b');
  for (let d = 0; d < (forte ? 2 : 1); d++) { const dx = forte ? d * 0.4 - 0.2 : 0; for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, w = em(t, alt(t), dx), w0 = em(k / n, alt(k / n), dx), w1 = em((k + 1) / n, alt((k + 1) / n), dx), c = cores[(k + d * 2) % cores.length];
    G.plano([w0, w1, [w1[0], w1[1], w1[2] - 0.45], [w0[0], w0[1], w0[2] - 0.45]], [70, 76, 82], null, emX ? [1, 0, 0] : [0, 1, 0]);
    if (id === 'natal') caixinha(w, 0.018, 2, c); else if (id === 'aniversario') G.bola([w[0], w[1], w[2] - 1], 2.3, 2.8, c[0], null, 6, 4);
    else { const a = em(t - 0.036, w[2], dx), b = em(t + 0.036, w[2], dx), m = em(t, w[2] - (id === 'carnaval' ? 7 : 4.4), dx), p = id === 'saoJoao' ? [a, b, [b[0], b[1], b[2] - 4.6], [m[0], m[1], m[2] + 1.8], [a[0], a[1], a[2] - 4.6]] : [a, b, m]; for (const s of [1, -1]) G.plano(p, c[0], null, emX ? [s, 0, 0] : [0, s, 0]); }
  } }
  if (id === 'natal') { const w = em(0.5, 20); const o = '#ffe27a', a = G.cor(o); G.bola([w[0], w[1], 18.5], 3, 3.4, a, o, 5, 3); }
}
// A peça grande que vai nas praças
function centroDaFesta3D(G, id) {
  if (id === 'natal') { G.cilindro(0.5, 0.5, 0, 6, 1.8, '#7a5838'); for (const [z, r, h] of [[4, 14, 20], [15, 11, 18], [26, 7.6, 17]]) G.cone(0.5, 0.5, z, r, h, G.cor('#1f7a3f')); const r = semente(3); for (let k = 0; k < 34; k++) { const f = r(), z = 7 + f * 31, a = k * 2.4, q = (13.4 - f * 11.4) / MX, c = CORES_FESTA.natal[k % 5]; G.bola([0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q, z], 1.15, 1.2, G.cor(c), c, 5, 3); } G.bola([0.5, 0.5, 45], 2.6, 3, G.cor('#ffd84a'), '#ffe27a', 5, 3); [['#d8281c', 0.24, 0.66], ['#2f7bd8', 0.68, 0.72], ['#ffd02e', 0.74, 0.3]].forEach(([c, x, y]) => { G.caixa(x, y, x + 0.09, y + 0.09, 0, 5, c); G.caixa(x + 0.036, y - 0.002, x + 0.054, y + 0.092, 0, 5.2, '#ffffff'); }); }
  else if (id === 'saoJoao') { for (let k = 0; k < 5; k++) { const e = k * 0.022; if (k % 2) { G.caixa(0.36 + e, 0.38 + e, 0.41 + e, 0.62 - e, k * 3, k * 3 + 3, '#7a4a28'); G.caixa(0.59 - e, 0.38 + e, 0.64 - e, 0.62 - e, k * 3, k * 3 + 3, '#8a5a34'); } else { G.caixa(0.36 + e, 0.38 + e, 0.64 - e, 0.43 + e, k * 3, k * 3 + 3, '#6b4022'); G.caixa(0.36 + e, 0.57 - e, 0.64 - e, 0.62 - e, k * 3, k * 3 + 3, '#8a5a34'); } }
    G.cone(0.5, 0.5, 9, 6, 20, [255, 122, 32]); G.cone(0.5, 0.5, 9, 3.6, 15, [255, 214, 74]); G.bola([0.5, 0.5, 14], 4.4, 6, [255, 160, 40], '#ffb13a', 6, 4);
    for (const [x, y, c] of [[0.16, 0.2, '#ff4a3a'], [0.68, 0.16, '#2f8fe8']]) { G.caixa(x, y, x + 0.2, y + 0.14, 0, 7, '#c79a62'); for (let k = 0; k < 4; k++) G.caixa(x - 0.01 + k * 0.055, y - 0.02, x + 0.045 + k * 0.055, y + 0.18, 13, 14.6, k % 2 ? '#ffffff' : c); for (const [u, v] of [[0.005, 0.005], [0.185, 0.125]]) G.caixa(x + u, y + v, x + u + 0.012, y + v + 0.012, 7, 13, '#7a5838'); } }
  else if (id === 'carnaval') { G.caixa(0.22, 0.24, 0.78, 0.62, 0, 7, '#6a3aa8'); G.caixa(0.22, 0.24, 0.78, 0.27, 7, 34, '#ff3fa0'); G.caixa(0.2, 0.22, 0.8, 0.6, 34, 37, '#ffd02e'); for (const x of [0.22, 0.75]) { G.caixa(x, 0.55, x + 0.03, 0.58, 7, 34, '#4b555e'); G.caixa(x - 0.01, 0.46, x + 0.05, 0.54, 7, 20, '#23282c'); } for (let k = 0; k < 7; k++) { const c = CORES_FESTA.carnaval[k % 6]; G.caixa(0.25 + k * 0.074, 0.592, 0.28 + k * 0.074, 0.612, 34.4, 36.6, c, null, c); }
    G.bola([0.5, 0.275, 21], 6, 7, [255, 255, 255], '#ffffff', 8, 5); for (const x of [0.46, 0.54]) G.bola([x, 0.375, 22], 1.6, 1.4, [30, 30, 36], null, 5, 3); }
  else { for (let k = 0; k < 3; k++) { G.cilindro(0.5, 0.5, 3 + k * 8, 10 + k * 8, 14 - k * 4, ['#ffffff', '#ffc2d4', '#ffffff'][k]); G.cilindro(0.5, 0.5, 10 + k * 8, 11.4 + k * 8, 14.4 - k * 4, ['#ff7fa6', '#7a4a34', '#ff7fa6'][k]); } G.cilindro(0.5, 0.5, 0, 3, 17, '#c9a24a'); for (let k = 0; k < 5; k++) { const a = k * 1.2566, x = 0.5 + Math.cos(a) * 0.08, y = 0.5 + Math.sin(a) * 0.08; G.cilindro(x, y, 27, 32, 0.7, '#5ab4ff'); G.bola([x, y, 33.4], 1, 1.6, G.cor('#ffb13a'), '#ffd35c', 5, 3); } }
}
// Trio elétrico: ocupa o lugar dos ônibus no Carnaval
function trio3D(G, luz) {
  G.caixa(0.2, 0.42, 0.7, 0.58, 1.4, 11, '#6a3aa8', '#ffd02e'); G.tronco(0.71, 0.425, 0.82, 0.575, 1.4, 0.71, 0.425, 0.79, 0.575, 9, G.cor('#ff3fa0')); G.caixa(0.75, 0.43, 0.812, 0.57, 5, 7.6, '#a9c0ca', null, '#ffe3b0');
  for (const y of [0.416, 0.58]) for (let k = 0; k < 6; k++) { const c = CORES_FESTA.carnaval[(k + luz * 2) % 6]; G.caixa(0.22 + k * 0.08, y, 0.28 + k * 0.08, y + 0.004, 3, 9, '#23282c'); G.caixa(0.235 + k * 0.08, y - 0.001, 0.265 + k * 0.08, y + 0.005, 4.4, 7.6, c, null, c); }
  for (const x of [0.22, 0.66]) for (const y of [0.43, 0.56]) G.caixa(x, y, x + 0.012, y + 0.012, 11, 23, '#e9ecea'); G.caixa(0.2, 0.42, 0.7, 0.58, 23, 24.4, '#ff3fa0'); for (let k = 0; k < 5; k++) { const x = 0.28 + k * 0.085, c = G.cor(CORES_FESTA.carnaval[k]); G.caixa(x - 0.012, 0.485, x + 0.012, 0.515, 11, 16, c); G.bola([x, 0.5, 17.4], 1.4, 1.5, [140, 92, 62], null, 5, 3); G.bola([x, 0.5, 19], 2, 1, G.cor(CORES_FESTA.carnaval[(k + 2) % 6]), null, 5, 3); } rodas3D(G, [-0.2, -0.1, 0.24], 0.08, 2);
}
function gari3D(G) { // caminhão de lixo
  G.tronco(0.32, 0.425, 0.6, 0.575, 1.6, 0.3, 0.425, 0.6, 0.575, 11.6, G.cor('#3a9a4a')); G.caixa(0.27, 0.435, 0.32, 0.565, 2.4, 9.4, '#2b6f38'); G.caixa(0.34, 0.421, 0.57, 0.579, 5.4, 7, '#ffffff'); G.tronco(0.61, 0.425, 0.71, 0.575, 1.6, 0.61, 0.425, 0.69, 0.575, 9.6, G.cor('#f28a2c')); G.caixa(0.655, 0.43, 0.708, 0.57, 5.6, 8.4, '#a9c0ca', null, '#ffe3b0'); G.caixa(0.63, 0.47, 0.65, 0.53, 9.6, 10.8, '#ffb02e', null, '#ffb02e');
  for (const y of [0.45, 0.52]) { G.caixa(0.25, y, 0.268, y + 0.03, 3.6, 8.6, '#f28a2c'); G.bola([0.259, y + 0.015, 9.8], 1.2, 1.3, [150, 104, 74], null, 5, 3); } rodas3D(G, [-0.17, -0.08, 0.15], 0.078, 1.9);
}
// Onde os enfeites entram na cena: cordões nas ruas com poste e uma peça grande em cada praça
const PRACAS_FESTA = new Set(['praca', 'parque', 'prefeitura', 'igreja', 'parquinho', 'jardim', 'trilha', 'calcadao']);
function enfeitarCena(c, i, p, cx, cy, po, longe) {
  const id = enfeiteDe(c); if (!id) return; const forte = c.festa.tam > 1;
  if (po && (forte || (i % TAM + Math.floor(i / TAM)) % 4 === 0)) por3D(malha('cordao' + id + po + forte, (w, G) => cordao3D(G, id, po === 1, forte)), cx, cy);
  else if (!po && PRACAS_FESTA.has(p.t) && !longe) por3D(malha('centro' + id, (w, G) => centroDaFesta3D(G, id)), cx + (p.t === 'praca' ? 0 : 0.27), cy + (p.t === 'praca' ? 0 : 0.27), 0.4, 0, p.t === 'praca' ? 0.9 : 0.42);
}

// ---------- Caminhões de lixo ----------
// Cada base manda caminhões para um endereço de cada vez; o caminho é sempre o das ruas
const RONDA = 34; let rondas = new Map();
function moverRondas(c, a, agora) {
  if (!a.lixeiras || !a.lixeiras.length) return;
  const vivas = new Set();
  for (const base of a.lixo.bases.slice(0, 14)) for (let k = 0; k < Math.min(4, 1 + Math.ceil(c.cel[base] ? c.cel[base].n / 2 : 0)); k++) {
    const volta = Math.floor(agora / RONDA + k * 0.37 + base * 0.13), f = agora / RONDA + k * 0.37 + base * 0.13 - volta, chave = base + '.' + k; let r = rondas.get(chave); vivas.add(chave);
    if (!r || r.volta !== volta || r.dono !== c) { const via = viaPerto(c, base), l = a.lixeiras.filter(i => Math.hypot(i % TAM - base % TAM, Math.floor(i / TAM) - Math.floor(base / TAM)) <= raioDe(c.cel[base]) + 0.3); let cam = null;
      if (via >= 0 && l.length) { const v = viaPerto(c, l[(Math.imul(volta + k * 7, 2654435761) >>> 9) % l.length]); cam = v >= 0 && trajeto(espalharCaminho(c, v, ehVia), via); } rondas.set(chave, r = { volta, cam, dono: c }); }
    if (!r.cam || r.cam.length < 2) continue;
    const ida = f < 0.47, parado = f >= 0.47 && f < 0.53, g = ida ? f / 0.47 : parado ? 1 : (1 - f) / 0.47, rota = f < 0.53 ? r.cam : r.rev ||= r.cam.slice().reverse(), q = noCaminho(rota, 0.5 + limitar(f < 0.53 ? g : 1 - g, 0, 1) * (rota.length - 1));
    if (ehVia(c.cel[q.i])) carga.push({ ...q, gari: 1, lado: PISTAS[c.cel[q.i].t].at(-1) });
  }
  if (rondas.size > vivas.size + 20) for (const k of rondas.keys()) if (!vivas.has(k)) rondas.delete(k);
}
