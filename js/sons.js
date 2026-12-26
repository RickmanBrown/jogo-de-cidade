// Todos os sons são criados aqui com osciladores e ruído: não há arquivos de áudio.
// Cada receita recebe (A, saida, t, forca) = contexto de áudio, destino, instante e volume.

const ruidos = new WeakMap();
function ruido(A) {
  let b = ruidos.get(A);
  if (!b) { b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ruidos.set(A, b); }
  return b;
}
// Chuva: chiado de fundo, milhares de respingos e pingos grossos que caem perto.
// Fica pronta uma vez, em estéreo, com o fim emendado no começo, e aos poucos, para o jogo não engasgar
async function gravarChuva(taxa, segundos) {
  let folga = performance.now(); const respirar = async () => { if (performance.now() - folga > 6) { await new Promise(r => setTimeout(r, 12)); folga = performance.now(); } };
  const n = Math.floor(taxa * segundos), emenda = Math.floor(taxa * 0.5), canais = [new Float32Array(n), new Float32Array(n)];
  for (const d of canais) {
    let b0 = 0, b1 = 0, b2 = 0, grave = 0, agudo = 0; const kg = 1 - Math.exp(-2 * Math.PI * 420 / taxa), ka = 1 - Math.exp(-2 * Math.PI * 9000 / taxa);
    for (let i = 0; i < n + emenda; i++) {
      if (i % 4000 === 0) await respirar();
      const r = Math.random() * 2 - 1; b0 = 0.99765 * b0 + r * 0.099; b1 = 0.963 * b1 + r * 0.2965; b2 = 0.57 * b2 + r * 1.0527; // ruído rosa, mais macio que o branco
      const v = (b0 + b1 + b2 + r * 1.5) * 0.046; grave += kg * (v - grave); agudo += ka * (v - grave - agudo); // tira o ronco e o chiado de rádio
      if (i < emenda) d[i] = agudo * Math.sqrt(i / emenda); else if (i < n) d[i] = agudo; else d[i - n] += agudo * Math.sqrt(1 - (i - n) / emenda);
    }
  }
  const pingo = (inicio, dura, f0, f1, forca, lado) => {
    const m = Math.floor(dura * taxa); let fase = 0;
    for (let i = 0; i < m; i++) { const q = i / m; fase += 2 * Math.PI * (f0 + (f1 - f0) * q) / taxa; const v = Math.sin(fase) * Math.exp(-5 * q) * Math.min(1, i / (taxa * 0.0006)) * forca, j = (inicio + i) % n; canais[0][j] += v * (1 - lado); canais[1][j] += v * lado; }
  };
  for (let k = 0; k < segundos * 420; k++) { if (k % 60 === 0) await respirar(); const f = 1800 + Math.random() * 5200; pingo(Math.floor(Math.random() * n), 0.002 + Math.random() * 0.006, f, f * 0.8, 0.012 + 0.09 * Math.random() ** 5, Math.random()); } // respingos no chão e nos telhados
  for (let k = 0; k < segundos * 9; k++) { const f = 420 + Math.random() * 900; pingo(Math.floor(Math.random() * n), 0.02 + Math.random() * 0.035, f, f * (1.3 + Math.random() * 0.7), 0.03 + 0.07 * Math.random() ** 2, 0.15 + Math.random() * 0.7); } // pingos em poças: o tom sobe
  return canais;
}
const entre = (a, b) => a + Math.random() * (b - a);
// Volume que sobe rápido e some
function envelope(A, saida, t, pico, ataque, dura) {
  const g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dura); g.connect(saida); return g;
}
function nota(A, saida, t, { f, ate = f, tipo = 'sine', dura = 0.2, pico = 0.3, ataque = 0.005 }) {
  const o = A.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate !== f) o.frequency.exponentialRampToValueAtTime(ate, t + dura);
  o.connect(envelope(A, saida, t, pico, ataque, dura)); o.start(t); o.stop(t + dura + 0.03);
}
function sopro(A, saida, t, { f, ate = f, q = 1, tipo = 'bandpass', dura = 0.2, pico = 0.3, ataque = 0.005 }) {
  const s = A.createBufferSource(), k = A.createBiquadFilter(); s.buffer = ruido(A); s.loop = true; k.type = tipo; k.Q.value = q; k.frequency.setValueAtTime(f, t); if (ate !== f) k.frequency.exponentialRampToValueAtTime(ate, t + dura);
  s.connect(k); k.connect(envelope(A, saida, t, pico, ataque, dura)); s.start(t, Math.random()); s.stop(t + dura + 0.03);
}
const martelada = (A, s, t, v) => { sopro(A, s, t, { f: 2600, q: 1.5, dura: 0.05, pico: 0.5 * v }); nota(A, s, t, { f: entre(780, 1050), ate: 520, tipo: 'triangle', dura: 0.11, pico: 0.32 * v }); nota(A, s, t, { f: 170, ate: 80, dura: 0.12, pico: 0.4 * v }); };

const VOGAIS = [[730, 1150], [530, 1800], [300, 2250], [500, 900], [330, 800]]; // a, e, i, o, u
const RECEITAS = {
  obra(A, s, t, v) { // marteladas, serrote e o baque final
    let q = t; for (let k = 0; k < 4; k++) { martelada(A, s, q, v * entre(0.7, 1)); q += entre(0.15, 0.22); }
    for (let k = 0; k < 3; k++) sopro(A, s, q + k * 0.17, { f: k % 2 ? 1500 : 2100, ate: k % 2 ? 2300 : 1400, q: 5, dura: 0.15, ataque: 0.04, pico: 0.4 * v });
    q += 0.58; martelada(A, s, q, v); martelada(A, s, q + 0.16, v); nota(A, s, q + 0.36, { f: 120, ate: 48, dura: 0.3, pico: 0.55 * v });
  },
  crescer(A, s, t, v) { let q = t; for (let k = 0; k < 5; k++) { martelada(A, s, q, v * 0.5); q += k === 2 ? 0.4 : 0.17; } },
  rua(A, s, t, v) { sopro(A, s, t, { f: 420, ate: 190, q: 0.8, dura: 0.7, ataque: 0.1, pico: 0.8 * v }); sopro(A, s, t + 0.1, { f: 1800, ate: 900, dura: 0.45, ataque: 0.1, pico: 0.12 * v }); nota(A, s, t, { f: 62, ate: 46, tipo: 'sawtooth', dura: 0.7, ataque: 0.1, pico: 0.1 * v }); },
  zona(A, s, t, v) { for (let k = 0; k < 3; k++) { nota(A, s, t + k * 0.08, { f: 300 + k * 60, ate: 180, tipo: 'triangle', dura: 0.09, pico: 0.35 * v }); sopro(A, s, t + k * 0.08, { f: 1200, dura: 0.05, pico: 0.2 * v }); } },
  demolir(A, s, t, v) { nota(A, s, t, { f: 110, ate: 32, dura: 0.6, pico: 0.8 * v }); sopro(A, s, t, { f: 900, ate: 160, tipo: 'lowpass', dura: 0.95, ataque: 0.01, pico: 0.75 * v }); for (let k = 0; k < 9; k++) sopro(A, s, t + entre(0.05, 0.8), { f: entre(400, 1900), q: 3, dura: entre(0.04, 0.11), pico: entre(0.15, 0.4) * v }); },
  mudar(A, s, t, v) { sopro(A, s, t, { f: 300, ate: 1300, q: 1.2, dura: 0.38, ataque: 0.15, pico: 0.45 * v }); nota(A, s, t + 0.4, { f: 130, ate: 50, dura: 0.28, pico: 0.65 * v }); martelada(A, s, t + 0.6, 0.6 * v); martelada(A, s, t + 0.76, 0.6 * v); },
  carro(A, s, t, v) { // chega, passa e vai embora, com o tom caindo
    const d = entre(2, 3), g = A.createGain(), k = A.createBiquadFilter(), r = A.createBufferSource(), o = A.createOscillator(), og = A.createGain(), base = entre(62, 92);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + d * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(s);
    r.buffer = ruido(A); r.loop = true; k.type = 'bandpass'; k.Q.value = 0.7; k.frequency.setValueAtTime(420, t); k.frequency.linearRampToValueAtTime(820, t + d * 0.45); k.frequency.linearRampToValueAtTime(330, t + d); r.connect(k); k.connect(g);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.12, t); o.frequency.linearRampToValueAtTime(base * 0.86, t + d); og.gain.value = 0.22; const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; o.connect(lp); lp.connect(og); og.connect(g);
    r.start(t, Math.random()); o.start(t); r.stop(t + d + 0.05); o.stop(t + d + 0.05);
  },
  trem(A, s, t, v) { for (const [q, d] of [[0, 0.5], [0.62, 0.9]]) for (const f of [311, 370, 466]) nota(A, s, t + q, { f, ate: f * 0.985, tipo: 'sawtooth', dura: d, pico: 0.045 * v, ataque: 0.06 }); },
  sirene(A, s, t, v) { for (let k = 0; k < 4; k++) { nota(A, s, t + k * 0.62, { f: 620, ate: 1050, tipo: 'triangle', dura: 0.34, pico: 0.11 * v, ataque: 0.05 }); nota(A, s, t + 0.31 + k * 0.62, { f: 1050, ate: 620, tipo: 'triangle', dura: 0.34, pico: 0.11 * v, ataque: 0.05 }); } },
  trovao(A, s, t, v) { // estalo do raio e o ronco que rola pelo céu
    sopro(A, s, t, { f: 2200, ate: 300, tipo: 'lowpass', dura: 0.5, ataque: 0.01, pico: 0.5 * v * v });
    nota(A, s, t, { f: 74, ate: 30, dura: 1.6, ataque: 0.03, pico: 0.5 * v }); let q = t + 0.12;
    for (let k = 0; k < 5; k++) { sopro(A, s, q, { f: entre(260, 620), ate: 90, tipo: 'lowpass', dura: entre(1.1, 2), ataque: entre(0.08, 0.3), pico: (0.95 - k * 0.15) * v }); q += entre(0.3, 0.7); }
  },
  torcida(A, s, t, v) { // o grito de gol: muita gente ao mesmo tempo, com vozes por cima
    sopro(A, s, t, { f: 620, ate: 900, q: 0.8, dura: 2.6, ataque: 0.18, pico: 0.8 * v }); sopro(A, s, t + 0.05, { f: 1500, ate: 1150, q: 1.1, dura: 2.1, ataque: 0.25, pico: 0.4 * v });
    for (let k = 0; k < 9; k++) nota(A, s, t + entre(0, 0.35), { f: entre(210, 420), ate: entre(260, 500), tipo: 'sawtooth', dura: entre(1, 1.9), ataque: 0.15, pico: 0.028 * v });
  },
  vaia(A, s, t, v) { sopro(A, s, t, { f: 420, ate: 260, q: 0.9, dura: 1.6, ataque: 0.3, pico: 0.5 * v }); for (let k = 0; k < 6; k++) nota(A, s, t + entre(0, 0.3), { f: entre(170, 240), ate: entre(120, 160), tipo: 'sawtooth', dura: 1.3, ataque: 0.2, pico: 0.03 * v }); },
  murmurio(A, s, t, v) { sopro(A, s, t, { f: 520, ate: 640, q: 0.7, dura: 3.4, ataque: 1.1, pico: 0.32 * v }); if (Math.random() < 0.6) for (let k = 0; k < 6; k++) sopro(A, s, t + 0.7 + [0, 0.32, 0.64, 0.8, 0.96, 1.28][k], { f: 1300, q: 1.4, dura: 0.07, pico: 0.3 * v }); }, // estádio cheio, às vezes com palmas
  bateria(A, s, t, v) { // dois compassos de samba: surdo, caixa e tamborim
    const p = 0.115; for (let k = 0; k < 32; k++) { const q = t + k * p; if (k % 8 === 0) nota(A, s, q, { f: 96, ate: 62, dura: 0.24, pico: 0.3 * v }); if (k % 8 === 4) nota(A, s, q, { f: 72, ate: 44, dura: 0.34, pico: 0.55 * v });
      sopro(A, s, q, { f: 3400, q: 0.8, dura: 0.045, pico: (k % 4 === 3 ? 0.2 : 0.08) * v }); if ([0, 2, 4, 7, 9, 11, 14].includes(k % 16)) nota(A, s, q, { f: 890, ate: 760, tipo: 'triangle', dura: 0.05, pico: 0.17 * v }); }
  },
  forro(A, s, t, v) { // sanfona, zabumba e triângulo
    [392, 440, 494, 587, 494, 440, 392, 330].forEach((f, k) => { nota(A, s, t + k * 0.24, { f, tipo: 'sawtooth', dura: 0.22, ataque: 0.03, pico: 0.075 * v }); nota(A, s, t + k * 0.24, { f: f * 1.5, tipo: 'square', dura: 0.2, ataque: 0.03, pico: 0.025 * v }); });
    for (let k = 0; k < 16; k++) { const q = t + k * 0.12; nota(A, s, q, { f: 5200, dura: k % 4 === 2 ? 0.13 : 0.03, pico: 0.03 * v }); if (k % 8 === 0 || k % 8 === 3) nota(A, s, q, { f: 105, ate: 58, dura: 0.22, pico: 0.45 * v }); }
  },
  sinos(A, s, t, v) { [659, 784, 1047, 988, 784, 880, 659].forEach((f, k) => { nota(A, s, t + k * 0.3, { f, dura: 1.3, pico: 0.13 * v }); nota(A, s, t + k * 0.3, { f: f * 2.76, dura: 0.5, pico: 0.03 * v }); }); },
  buzina(A, s, t, v) { for (const q of [0, 0.2]) for (const f of [415, 523]) nota(A, s, t + q, { f, tipo: 'square', dura: q ? 0.2 : 0.13, pico: 0.06 * v, ataque: 0.01 }); },
  conversa(A, s, t, v) { // duas vozes se revezando, em língua nenhuma
    const vozes = Math.random() < 0.5 ? [118, 205] : [215, 178]; let q = t;
    for (let fala = 0; fala < 3; fala++) {
      const f0 = vozes[fala % 2] * entre(0.94, 1.06), n = 3 + Math.floor(Math.random() * 5), pergunta = Math.random() < 0.4;
      for (let k = 0; k < n; k++) {
        const d = entre(0.09, 0.17), [f1, f2] = VOGAIS[Math.floor(Math.random() * 5)], o = A.createOscillator(), e = envelope(A, s, q, 0.6 * v, 0.025, d + 0.04), sobe = f0 > 160 ? 1.12 : 1;
        const tom = f0 * (1 + 0.14 * Math.sin(k * 1.7)) * (pergunta && k === n - 1 ? 1.32 : 1 - 0.12 * k / n); o.type = 'sawtooth'; o.frequency.setValueAtTime(tom, q); o.frequency.linearRampToValueAtTime(tom * entre(0.93, 1.07), q + d);
        for (const [f, ganho] of [[f1 * sobe, 1], [f2 * sobe, 0.45]]) { const b = A.createBiquadFilter(), g = A.createGain(); b.type = 'bandpass'; b.Q.value = 7; b.frequency.value = f; g.gain.value = ganho; o.connect(b); b.connect(g); g.connect(e); }
        if (Math.random() < 0.45) sopro(A, s, q - 0.015 < t ? t : q - 0.015, { f: entre(2200, 4200), q: 1.2, dura: 0.045, pico: 0.09 * v });
        o.start(q); o.stop(q + d + 0.08); q += d + entre(0.005, 0.035);
      }
      q += entre(0.16, 0.38);
    }
  },
  passaro(A, s, t, v) { const b = entre(2300, 3600), n = 2 + Math.floor(Math.random() * 4); for (let k = 0; k < n; k++) nota(A, s, t + k * 0.13, { f: b * entre(0.92, 1.1), ate: b * entre(1.1, 1.35), dura: 0.09, pico: 0.13 * v, ataque: 0.02 }); },
  grilo(A, s, t, v) { for (let k = 0; k < 9; k++) nota(A, s, t + k * 0.055 + (k > 4 ? 0.22 : 0), { f: 4300, tipo: 'triangle', dura: 0.035, pico: 0.07 * v, ataque: 0.008 }); },
  clique(A, s, t, v) { nota(A, s, t, { f: 640, ate: 430, tipo: 'triangle', dura: 0.06, pico: 0.28 * v }); },
  erro(A, s, t, v) { nota(A, s, t, { f: 210, ate: 180, tipo: 'triangle', dura: 0.13, pico: 0.4 * v }); nota(A, s, t + 0.14, { f: 160, ate: 130, tipo: 'triangle', dura: 0.2, pico: 0.4 * v }); },
  aviso(A, s, t, v) { nota(A, s, t, { f: 587, dura: 0.25, pico: 0.25 * v }); nota(A, s, t + 0.12, { f: 880, dura: 0.4, pico: 0.25 * v }); },
  festa(A, s, t, v) { [523, 659, 784, 1047].forEach((f, k) => { nota(A, s, t + k * 0.1, { f, tipo: 'triangle', dura: 0.45, pico: 0.3 * v }); nota(A, s, t + k * 0.1, { f: f * 2, dura: 0.3, pico: 0.08 * v }); }); },
  estacao(A, s, t, v) { [392, 494, 587, 740, 988].forEach((f, k) => nota(A, s, t + k * 0.14, { f, dura: 1, pico: 0.2 * v, ataque: 0.02 })); },
  sirene(A, s, t, v) { for (let k = 0; k < 4; k++) nota(A, s, t + k * 0.32, { f: k % 2 ? 620 : 830, tipo: 'triangle', dura: 0.33, pico: 0.22 * v, ataque: 0.03 }); },
};

// ---------- Mesa de som ----------
const Som = (() => {
  let A = null, mestre = null, chuva = null, ligado = true;
  const proximo = {}, ultimos = {};
  try { ligado = localStorage.getItem('jogo-de-cidade-som') !== 'nao'; } catch { /* sem armazenamento */ }
  function acordar() { // o navegador só libera áudio depois de um toque
    if (!ligado) return;
    if (!A) {
      const Tipo = window.AudioContext || window.webkitAudioContext; if (!Tipo) return;
      A = new Tipo(); const c = A.createDynamicsCompressor(); mestre = A.createGain(); mestre.gain.value = 0.55; mestre.connect(c); c.connect(A.destination);
      chuva = A.createGain(); chuva.gain.value = 0; chuva.connect(mestre);
    }
    if (A.state !== 'running') A.resume().catch(() => {});
  }
  function tocar(nome, forca = 1, lado = 0, espera = 0.06) {
    if (!ligado || !A || A.state !== 'running' || document.hidden) return false;
    const t = A.currentTime; if (t - (ultimos[nome] ?? -9) < espera) return false; // não empilha o mesmo som
    ultimos[nome] = t; let s = mestre;
    if (A.createStereoPanner) { s = A.createStereoPanner(); s.pan.value = limitar(lado, -0.9, 0.9); s.connect(mestre); setTimeout(() => s.disconnect(), 9000); }
    try { RECEITAS[nome](A, s, t + 0.01, forca); } catch { return false; } // som com defeito nunca atrapalha o jogo
    return true;
  }
  // Sons do ambiente: sorteia de tempos em tempos algo que esteja mesmo na tela
  function ambiente(cena) {
    if (!A || !ligado) return;
    const t = A.currentTime, vez = (nome, min, max) => { if (proximo[nome] === undefined) proximo[nome] = t + entre(min / 3, max / 2); if (t < proximo[nome]) return false; proximo[nome] = t + entre(min, max); return true; };
    if (cena.chuva && !chuva.pronta) { // duas camadas de tamanhos diferentes, para não se ouvir a repetição
      chuva.pronta = true; gravarChuva(A.sampleRate, 7).then(([e, d]) => { const b = A.createBuffer(2, e.length, A.sampleRate); b.getChannelData(0).set(e); b.getChannelData(1).set(d);
      for (const [vel, vol, onda] of [[1, 0.75, 0.071], [0.79, 0.6, 0.043]]) {
        const r = A.createBufferSource(), g = A.createGain(), o = A.createOscillator(), og = A.createGain(); r.buffer = b; r.loop = true; r.playbackRate.value = vel; g.gain.value = vol;
        o.frequency.value = onda; og.gain.value = vol * 0.28; o.connect(og); og.connect(g.gain); r.connect(g); g.connect(chuva); r.start(0, Math.random() * 6); o.start(); // o vento leva a chuva: ora mais forte, ora mais fraca
      } });
    }
    chuva.gain.setTargetAtTime(cena.chuva ? (0.5 + 0.25 * limitar(cena.zoom / 1.6, 0, 1)) * (cena.tempestade ? 1.45 : 1) : 0, t, cena.chuva ? 2 : 1.2);
    if (cena.parado) return;
    const perto = limitar(cena.zoom / 1.4, 0.25, 1), achar = l => { for (let k = 0; k < 12 && l.length; k++) { const x = cena.naTela(l[Math.floor(Math.random() * l.length)]); if (x !== null) return x; } return null; };
    if (vez('carro', 2.5, 6.5)) { const x = achar(cena.carros); if (x !== null) { tocar('carro', 0.42 * perto, x); if (Math.random() < 0.1) tocar('buzina', 0.7 * perto, x); } }
    if (cena.socorro.length && vez('sirene', 4, 8)) { const x = achar(cena.socorro); if (x !== null) tocar('sirene', 0.6 * perto, x); }
    if (cena.trens.length && vez('trem', 14, 30)) { const x = achar(cena.trens); if (x !== null) tocar('trem', 0.55 * perto, x); }
    if (cena.jogo.length && vez('murmurio', 3, 5)) { const x = achar(cena.jogo); if (x !== null) tocar('murmurio', 0.6 * perto, x); }
    const musica = { carnaval: 'bateria', aniversario: 'bateria', saoJoao: 'forro', natal: 'sinos' }[cena.festa]; if (musica && cena.hora >= 10 && vez(musica, musica === 'sinos' ? 9 : 5, musica === 'sinos' ? 18 : 9)) tocar(musica, 0.5 * perto, entre(-0.4, 0.4));
    if (vez('conversa', 5, 11)) { const x = achar(cena.gente); if (x !== null) tocar('conversa', 0.36 * perto * perto, x); }
    if (!cena.chuva && cena.noite < 0.3 && cena.estacao !== 3 && vez('passaro', cena.estacao === 0 ? 3 : 6, cena.estacao === 0 ? 7 : 14)) tocar('passaro', 0.5, entre(-0.8, 0.8));
    if (!cena.chuva && cena.noite > 0.7 && cena.estacao !== 3 && vez('grilo', 2, 5)) tocar('grilo', 0.6, entre(-0.8, 0.8));
  }
  function alternar() { ligado = !ligado; try { localStorage.setItem('jogo-de-cidade-som', ligado ? 'sim' : 'nao'); } catch { /* sem armazenamento */ } if (ligado) acordar(); else if (A) A.suspend(); return ligado; }
  addEventListener('pointerup', acordar, true); addEventListener('keydown', acordar, true);
  document.addEventListener('visibilitychange', () => { if (!A) return; if (document.hidden) A.suspend(); else acordar(); });
  return { tocar, ambiente, alternar, acordar, get ligado() { return ligado; }, get estado() { return A ? A.state : 'nenhum'; } };
})();
