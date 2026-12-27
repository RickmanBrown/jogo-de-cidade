// A cena: chão, prédios, carros, pedestres, luz do dia e da noite, chuva e fogos.

const camera = { x: 0, y: 0, zoom: 1 };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const toque = matchMedia('(pointer: coarse)').matches;

// ---------- Luz ao longo das 24 horas ----------
const suave = (v, a, b) => { const t = limitar((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// No verão o sol se põe mais tarde; no inverno, mais cedo
const tarde = () => ESTACOES[estacao].tarde;
const escuridao = h => h < 12 ? 1 - suave(h, 4.8 - tarde() / 2, 7 - tarde() / 2) : suave(h, 17.6 + tarde(), 19.8 + tarde());
const crepusculo = h => Math.max(0, 1 - Math.abs(h - 18.4 - tarde()) / 1.5, 1 - Math.abs(h - 6 + tarde() / 2) / 1.3);
const misturar = (a, b, f) => { const n = h => [1, 3, 5].map(p => parseInt(h.slice(p, p + 2), 16)), q = n(b); return `rgb(${n(a).map((v, k) => Math.round(v + (q[k] - v) * f)).join(',')})`; };

// ---------- Carros e pedestres ----------
let carros = [], gente = [], vias = [];
const sortear = l => l[Math.floor(Math.random() * l.length)];
const viaVizinha = (c, i, d) => { const x = i % TAM + LADOS[d][0], y = Math.floor(i / TAM) + LADOS[d][1]; return dentro(x, y) && ehVia(c.cel[idx(x, y)]) ? idx(x, y) : -1; };

function escolherSaida(c, a, i, ent, carro) {
  const op = [0, 1, 2, 3].filter(d => d !== (ent + 2) % 4 && viaVizinha(c, i, d) >= 0);
  if (!op.length) return (ent + 2) % 4;
  if (!carro) return sortear(op);
  const peso = d => a.fluxo[viaVizinha(c, i, d)] + 4;
  let s = Math.random() * op.reduce((t, d) => t + peso(d), 0);
  return op.find(d => (s -= peso(d)) <= 0) ?? op[0];
}
const CORES_CARRO = ['#ffffff', '#c9d0d6', '#2b2e33', '#e8322a', '#1f6fe0', '#ffffff', '#ffb61f', '#2fa866', '#8a949c', '#ff6a3a', '#19a7c0'];
const CORES_ROUPA = ['#e8483a', '#2f7bd8', '#ffc23a', '#2fa866', '#9a5cd0', '#ffffff', '#ff7fa8', '#2b4a85', '#8f9699', '#ff8a3a', '#19b0c0'];
const PELES = ['#f1c9a5', '#d9a06f', '#a8703f', '#6f4527'], CABELOS = ['#2a1d16', '#4b2f1e', '#1a1a1e', '#a8702f', '#8b8b8f'];

function moverVida(c, a, dt, h) {
  // Horários: pico de carros às 8h e às 18h; de madrugada quase ninguém na rua
  const pico = Math.max(0, 1 - Math.abs(h - 8) / 2, 1 - Math.abs(h - 18) / 2.2), dia = 1 - escuridao(h), f = toque ? 0.65 : 1;
  const madrugada = h < 5.5 ? 0.06 : 1;
  const querGente = Math.min(180, a.pop / 3.5) * (0.2 + 0.7 * dia + 0.2 * pico) * madrugada * (c.chuva > c.dia ? 0.5 : 1) * f * animo(c);
  moverCarros(c, a, dt, 0.3 + 0.35 * dia + 0.35 * pico);
  if (vias.length > 1) for (let k = 0; k < 2; k++) if (gente.length < querGente) nascer([sortear(vias), sortear(vias)].sort((p, q) => movimento(q) - movimento(p))[0]);
  function movimento(i) { return VIZINHOS[i].reduce((s, j) => { const p = c.cel[j]; return s + (!p || ehChao(p) ? 0 : TIPOS[p.t].cob === 'praca' || (p.t === 'com' && p.n) ? 3 : p.n ? 1 : 0); }, 0); }
  function nascer(i) {
    const op = [0, 1, 2, 3].filter(d => viaVizinha(c, i, d) >= 0); if (!op.length) return;
    const ent = (sortear(op) + 2) % 4;
    gente.push({ i, ent, sai: escolherSaida(c, a, i, ent, false), t: Math.random(), vel: 0.2 + Math.random() * 0.12, lado: Math.random() < 0.5 ? -1 : 1, tipo: Math.floor(Math.random() * 22), fase: Math.random() * 6 });
  }
  for (const k of gente) {
    if (!ehVia(c.cel[k.i])) { k.fim = true; continue; }
    k.t += dt * k.vel; if (k.t < 1) continue;
    const j = viaVizinha(c, k.i, k.sai);
    if (j < 0 || (gente.length > querGente * 1.1 && Math.random() < 0.3)) { k.fim = true; continue; }
    k.t %= 1; k.i = j; k.ent = k.sai; k.sai = escolherSaida(c, a, j, k.ent, false);
  }
  gente = gente.filter(k => !k.fim);
}

// ---------- Trânsito: cada pista tem a sua fila, e quem vem atrás espera ----------
const PISTAS = { rua: [0.17], avenida: [0.145, 0.295], expressa: [0.1, 0.235, 0.37] }; // distância de cada pista ao meio da rua
const CARROS_MAX = toque ? 130 : 260, ESPACO = 0.37; // de um carro ao da frente, em quadros
let relogio = 0, vista = [], naVista = new Map(), vistaAte = -1, querCarros = 0, carga = [], trens = [], trancados = new Set();
const vagas = k => k.onibus || k.caminhao ? 0.12 : 0;
const temSinal = (c, a, i) => { let grau = 0, grande = a.lotacao[i] > 0.6; for (let d = 0; d < 4; d++) { const j = viaVizinha(c, i, d); if (j >= 0) { grau++; grande ||= c.cel[j].t !== 'rua'; } } return grau > 2 && (grande || c.cel[i].t !== 'rua'); };
const verdeEmX = i => (relogio + i % 7) % 11 < 5.5; // o sinal abre 5,5 segundos para cada lado
function olharVista(c, a, movimento) {
  vista = []; naVista = new Map(); const z = camera.zoom, l = innerWidth / 2 / z + 130, t = innerHeight / 2 / z + 90; let soma = 0;
  quadrosEm(camera.x - l, camera.y - t, camera.x + l, camera.y + t, i => {
    const p = c.cel[i]; if (!ehVia(p)) return;
    const q = TIPOS[p.t].pistas * limitar(a.lotacao[i] * 1.25, 0.03, 2.1) * movimento; soma += q; naVista.set(i, { quer: q, tem: 0, sinal: temSinal(c, a, i) }); vista.push(i);
  });
  const corte = Math.min(1, CARROS_MAX / soma); querCarros = Math.min(CARROS_MAX, soma, a.pop / 2); for (const v of naVista.values()) v.quer *= corte;
}
function moverCarros(c, a, dt, movimento) {
  relogio += dt; if (relogio > vistaAte || relogio < vistaAte - 1) { vistaAte = relogio + 0.4; olharVista(c, a, movimento); }
  // Filas: do mais adiantado para o mais atrasado
  const filas = new Map(), chave = (i, ent, f) => i * 12 + ent * 3 + f, entrar = k => { const q = chave(k.i, k.ent, k.faixa); let l = filas.get(q); if (!l) filas.set(q, l = []); l.push(k); };
  for (const v of naVista.values()) v.tem = 0;
  for (const k of carros) { const v = naVista.get(k.i); if (!v || !ehVia(c.cel[k.i])) { k.fim = true; continue; } v.tem++; k.faixa = Math.min(k.faixa, PISTAS[c.cel[k.i].t].length - 1); entrar(k); }
  for (const k of carga) if (!k.socorro) entrar(k); // o socorro abre caminho entre as filas
  for (const l of filas.values()) if (l.length > 1) l.sort((p, q) => q.t - p.t);
  for (const k of carros) {
    if (k.fim) continue;
    const l = filas.get(chave(k.i, k.ent, k.faixa)), n = l.indexOf(k), j = viaVizinha(c, k.i, k.sai); let livre = 9, sinal = false;
    if (n > 0) livre = l[n - 1].t - k.t - ESPACO - vagas(l[n - 1]) - vagas(k);
    else if (j >= 0) { const f = filas.get(chave(j, k.sai, Math.min(k.faixa, PISTAS[c.cel[j].t].length - 1))); if (f) livre = 1 - k.t + f[f.length - 1].t - ESPACO - vagas(f[f.length - 1]) - vagas(k); }
    if (j >= 0 && k.t < 0.88) { const v = naVista.get(j); if (trancados.has(j) || (v && v.sinal && verdeEmX(j) !== (k.sai % 2 === 0))) { const d = 0.86 - k.t; if (d < livre) { livre = d; sinal = true; } } }
    const atras = l[n + 1]; if (atras && atras.caminhao && k.t - atras.t < ESPACO) livre = Math.max(livre, 0.3); // dá passagem ao caminhão
    if (k.impaciente > 0) { k.impaciente -= dt; livre = Math.max(livre, 0.2); }
    const alvo = limitar(livre / 0.3, 0, 1) * k.vel / limitar(a.lotacao[k.i], 1, 2); k.v += limitar(alvo - k.v, -6 * dt, 1.8 * dt);
    const passo = Math.max(0, Math.min(k.v * dt, Math.max(0, livre))); k.t += passo;
    if (passo < 0.02 * dt && !sinal) { k.espera += dt; if (k.espera > 14) { k.espera = 0; k.impaciente = 1.5; } } else if (!sinal) k.espera = 0;
    const alvoLado = PISTAS[c.cel[k.i].t][k.faixa]; k.lado += (alvoLado - k.lado) * Math.min(1, dt * 3);
    if (k.t < 1) continue;
    if (j < 0 || (carros.length > querCarros * 1.15 + 3 && Math.random() < 0.3)) { k.fim = true; continue; }
    k.t %= 1; k.i = j; k.ent = k.sai; k.sai = escolherSaida(c, a, j, k.ent, true); if (Math.random() < 0.2) k.faixa = Math.floor(Math.random() * PISTAS[c.cel[j].t].length); k.faixa = Math.min(k.faixa, PISTAS[c.cel[j].t].length - 1);
  }
  carros = carros.filter(k => !k.fim);
  // Entram carros onde faltam, sempre em um espaço livre da pista
  for (let tenta = 0; tenta < 6 && carros.length < querCarros && vista.length > 1; tenta++) {
    let i = -1, falta = 0; for (let k = 0; k < 5; k++) { const q = sortear(vista), v = naVista.get(q); if (v.quer - v.tem > falta) { falta = v.quer - v.tem; i = q; } }
    if (i < 0 || !ehVia(c.cel[i])) continue;
    const op = [0, 1, 2, 3].filter(d => viaVizinha(c, i, d) >= 0); if (!op.length) continue;
    const ent = (sortear(op) + 2) % 4, faixa = Math.floor(Math.random() * PISTAS[c.cel[i].t].length), t = Math.random() * 0.8, l = filas.get(chave(i, ent, faixa));
    if (l && l.some(q => Math.abs(q.t - t) < ESPACO + 0.12)) continue;
    const k = { i, ent, faixa, sai: escolherSaida(c, a, i, ent, true), t, v: 0.4, vel: 0.85 + Math.random() * 0.35, espera: 0, impaciente: 0, lado: PISTAS[c.cel[i].t][faixa], onibus: a.conta.ponto > 0 && Math.random() < 0.1, cor: sortear(CORES_CARRO), modelo: Math.random() < 0.08 ? 2 : Math.random() < 0.4 ? 1 : 0 };
    carros.push(k); naVista.get(i).tem++; entrar(k);
  }
}
// Caminhões e trens seguem o relógio do jogo: param na pausa e chegam na hora marcada
const direcao = (de, para) => LADOS.findIndex(([dx, dy]) => para - de === dy * TAM + dx);
function noCaminho(cam, s) { const n = limitar(Math.floor(s), 0, cam.length - 1), ant = n > 0 ? direcao(cam[n - 1], cam[n]) : -1, prox = n + 1 < cam.length ? direcao(cam[n], cam[n + 1]) : -1; return { i: cam[n], t: limitar(s - n, 0, 0.999), ent: ant >= 0 ? ant : Math.max(0, prox), sai: prox >= 0 ? prox : Math.max(0, ant) }; }
function moverCargas(c, a, agora) {
  carga = []; trens = []; trancados.clear();
  for (const e of c.entregas) for (const [q, p] of e.pernas.entries()) {
    const ultima = q === e.pernas.length - 1; if (p.modo !== 'caminhao' || agora < p.ini || agora > p.fim + (ultima ? 2 : 0) || !p.cam.length) continue;
    const k = noCaminho(p.cam, 0.5 + limitar((agora - p.ini) / (p.fim - p.ini), 0, 1) * (p.cam.length - 1)); if (!ehVia(c.cel[k.i])) continue;
    const l = PISTAS[c.cel[k.i].t]; carga.push({ ...k, caminhao: true, item: e.item, faixa: l.length - 1, lado: l[l.length - 1], v: 0, e });
  }
  // Socorro: vai com a sirene pelo meio da rua, atende e volta para a base
  for (const q of c.chamados) {
    if (!q.cam || agora < q.sai || agora > q.fim) continue;
    const f = agora < q.chega ? (agora - q.sai) / (q.chega - q.sai) : agora < q.chega + 3 ? 1 : 1 - (agora - q.chega - 3) / (q.fim - q.chega - 3), volta = agora > q.chega + 3, cam = volta ? q.cam.slice().reverse() : q.cam;
    const k = noCaminho(cam, 0.5 + limitar(volta ? 1 - f : f, 0, 1) * (cam.length - 1)); if (ehVia(c.cel[k.i])) carga.push({ ...k, socorro: q.tipo, lado: volta ? PISTAS[c.cel[k.i].t][0] : 0.03 });
  }
  if (a.lixo) moverRondas(c, a, agora);
  for (const l of a.linhas) {
    const s = posicaoDoTrem(l, agora), levando = c.entregas.filter(e => e.pernas.length > 1 && e.pernas[1].linha === l.rota[0] && agora >= e.pernas[1].ini - 1 && agora < e.pernas[1].fim + 1);
    for (let k = 0; k < l.vagoes; k++) {
      const q = noCaminho(l.rota, s + (k - (l.vagoes - 1) / 2) * VAGAO), ponta = k === l.vagoes - 1, tras = k === 0;
      let d = q.t < 0.5 ? q.ent : q.sai; if (tras) d = (d + 2) % 4;
      const meio = k - 1; trens.push({ ...q, lado: 0, d, tipo: ponta || tras ? 'loco' : meio === 0 && l.vagoes > 3 ? 'gente' : 'carga', item: levando.length ? levando[Math.max(0, meio) % levando.length].item : '' });
    }
    // A cancela fecha um pouco antes de o trem chegar
    const meia = (l.vagoes - 1) / 2 * VAGAO + 1.4, n0 = Math.max(0, Math.floor(s - meia)), n1 = Math.min(l.rota.length - 1, Math.floor(s + meia)); for (let n = n0; n <= n1; n++) if (c.cel[l.rota[n]] && c.cel[l.rota[n]].tr) trancados.add(l.rota[n]);
  }
}
// Posição dentro do quadro: entra por um lado, sai por outro, em curva suave
function posicaoNaVia(k, lado) {
  const [ex, ey] = LADOS[k.ent], [sx, sy] = LADOS[k.sai], t = k.t, u = 1 - t;
  const ax = 0.5 - ex * 0.5 - ey * lado, ay = 0.5 - ey * 0.5 + ex * lado, bx = 0.5 + sx * 0.5 - sy * lado, by = 0.5 + sy * 0.5 + sx * lado;
  const reta = k.ent === k.sai, mx = reta ? (ax + bx) / 2 : 0.5 - ey * lado - sy * lado, my = reta ? (ay + by) / 2 : 0.5 + ex * lado + sx * lado;
  return P(u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by);
}

// ---------- Cena ----------
const centroTela = (x, y) => projetar(x + 0.5, y + 0.5);
const telaParaMundo = (px, py, cv) => [(px - cv.clientWidth / 2) / camera.zoom + camera.x, (py - cv.clientHeight / 2) / camera.zoom + camera.y];
function telaParaMapa(px, py, cv) { return noChao(...telaParaMundo(px, py, cv)).map(Math.floor); }
// Prédio sob o dedo, contando a altura: clicar no topo de uma torre escolhe a torre
function acertar(c, px, py, cv) {
  const [wx, wy] = telaParaMundo(px, py, cv), [tx, ty] = telaParaMapa(px, py, cv);
  for (let s = 16; s >= 1; s--) for (let dx = 0; dx <= s; dx++) {
    const x = tx + dx, y = ty + s - dx; if (!dentro(x, y) || Math.abs(dx - (s - dx)) > 1) continue;
    const p = c.cel[idx(x, y)]; if (!p || ehChao(p)) continue;
    const [cx, cy] = centroTela(x, y); if (Math.abs(wx - cx) < 23 && wy > cy - alturaDe(p) - 4 && wy < cy + 16) return [x, y];
  }
  return [tx, ty];
}

// Mapas coloridos: devolvem o valor de 0 a 1, ou null para não pintar
const CAMADAS = {
  transito: { nome: 'Trânsito', de: 'Livre', ate: 'Parado', f: (c, a, i) => ehVia(c.cel[i]) ? a.lotacao[i] / 1.6 : null, cores: ['#2f9e55', '#f3d35c', '#d9483b'] },
  valor: { nome: 'Valor do terreno', de: 'Baixo', ate: 'Alto', f: (c, a, i) => a.valor[i] / 90, cores: ['#d9483b', '#f3d35c', '#2f9e55'] },
  poluicao: { nome: 'Poluição', de: 'Limpo', ate: 'Poluído', f: (c, a, i) => a.poluicao[i] / 50, cores: ['#dff0d2', '#c99a4b', '#5a2f3b'] },
  servicos: { nome: 'Serviços', de: 'Nenhum', ate: 'Todos', f: (c, a, i) => Object.values(a.cob).filter(m => m[i] > 0).length / 5, cores: ['#eceae2', '#7fb0e8', '#1f3f94'] },
  rede: { nome: 'Energia e água', de: 'Falta', ate: 'Tem', f: (c, a, i) => c.cel[i] && !ehChao(c.cel[i]) && !TIPOS[c.cel[i].t].semRede ? (a.energia[i] + a.agua[i]) / 2 : null, cores: ['#d9483b', '#f3d35c', '#2f9e55'] },
  lixo: { nome: 'Coleta de lixo', de: 'Acumulado', ate: 'Em dia', f: (c, a, i) => { const p = c.cel[i]; return !p || !TIPOS[p.t].zona ? (a.coleta[i] ? 0.86 : null) : p.lx > 1 ? 0 : a.recolhido[i] ? 1 : a.coleta[i] ? 0.6 : 0.3; }, cores: ['#d9483b', '#f3d35c', '#2f9e55'] },
};
const corCamada = (cores, v) => v < 0.5 ? misturar(cores[0], cores[1], limitar(v, 0, 1) * 2) : misturar(cores[1], cores[2], limitar(v, 0, 1) * 2 - 1);

// ---------- Chão ----------
// O mapa é grande demais para uma imagem só. Uma vista geral, em baixa definição, serve para quem
// olha de longe; de perto, pedaços nítidos são pintados conforme aparecem na tela.
let chaoMudou = true;
const imagemEntorno = document.createElement('canvas'); // campos e mar em volta do mapa
const ESCALA_CHAO = toque ? 1.25 : 1.6, FOLGA = 20, LARGO = 640, ALTO = 320, MUNDO_L = TAM * LT, MUNDO_A = TAM * AT;
const novoPedaco = (x, y, l, a, e, f) => ({ x: x - f, y: y - f, l: l + 2 * f, a: a + 2 * f, e, f, base: null, t: null, velha: true, suja: true, visto: 0 });
const geral = novoPedaco(-MUNDO_L / 2, 0, MUNDO_L, MUNDO_A, toque ? 0.32 : 0.4, 0);
const pedacos = [];
for (let y = 0; y < MUNDO_A; y += ALTO) for (let x = -MUNDO_L / 2; x < MUNDO_L / 2; x += LARGO) {
  const m = MUNDO_L / 2, b = MUNDO_A / 2, dx = x < 0 && x + LARGO > 0 ? 0 : Math.min(Math.abs(x), Math.abs(x + LARGO)), dy = y < b && y + ALTO > b ? 0 : Math.min(Math.abs(y - b), Math.abs(y + ALTO - b));
  if (dx / m + dy / b < 1) pedacos.push(novoPedaco(x, y, LARGO, ALTO, ESCALA_CHAO, FOLGA));
}
const mascaraVia = (c, i) => LADOS.reduce((m, _, d) => viaVizinha(c, i, d) >= 0 ? m | 1 << d : m, 0);
const COR_CHAO = [['#71894d', '#8c9f60'], ['#667f43', '#829654'], ['#948453', '#a99a62'], ['#ccd7de', '#dfe7ec']];
const RAMPA_RIO = () => estacao === 3 ? [[150, 146, 134], [188, 205, 213], [150, 178, 190], [116, 148, 163]] : [[146, 130, 96], [118, 128, 104], [82, 118, 120], [52, 88, 98]];
const RAMPA_MAR = [[206, 190, 146], [132, 172, 160], [66, 128, 140], [38, 92, 116], [22, 62, 90]];

// Visita, de trás para a frente, os quadros cujo centro cai dentro do retângulo (em pontos do mundo)
function quadrosEm(x0, y0, x1, y1, f) {
  if (giro) { const q = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => noChao(x, y)), l = k => [Math.max(0, Math.floor(Math.min(...q.map(p => p[k])))), Math.min(TAM - 1, Math.ceil(Math.max(...q.map(p => p[k]))))], [a, b] = l(0), [d, e] = l(1); for (let y = d; y <= e; y++) for (let x = a; x <= b; x++) { const [px, py] = centroTela(x, y); if (px >= x0 && px <= x1 && py >= y0 && py <= y1) f(idx(x, y), px, py, x, y); } return; }
  for (let s = Math.max(0, Math.ceil((y0 - 16) / 16)); s <= Math.min(TAM * 2 - 2, Math.floor((y1 - 16) / 16)); s++) {
    let x = Math.max(0, s - TAM + 1, Math.ceil((x0 / 32 + s) / 2)); const fim = Math.min(TAM - 1, s, Math.floor((x1 / 32 + s) / 2));
    for (; x <= fim; x++) f(idx(x, s - x), (2 * x - s) * 32, s * 16 + 16, x, s - x);
  }
}
// Manchas suaves: um sorteio pequeno esticado com suavização
const manchasProntas = new Map();
function manchas(l, a, s, forca) {
  if (manchasProntas.has(s)) return manchasProntas.get(s);
  const t = document.createElement('canvas'), r = semente(s); t.width = l; t.height = a;
  const g = t.getContext('2d'), d = g.createImageData(l, a);
  for (let k = 0; k < d.data.length; k += 4) { const v = r() < 0.5 ? 0 : 255; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = r() * forca; }
  g.putImageData(d, 0, 0); manchasProntas.set(s, t); return t;
}
// Em cada quadro: o quanto a água é salgada (0 a 1) e a distância até a terra firme
let sal = null, fundo = null;
const preso = (x, y) => idx(limitar(x, 0, TAM - 1), limitar(y, 0, TAM - 1));
function medirAgua(c) {
  const N = TAM * TAM, d = new Float32Array(N).fill(99); let fila = [];
  for (let i = 0; i < N; i++) if (!ehAgua(c.terreno[i])) { d[i] = 0; fila.push(i); }
  while (fila.length) { const p = []; for (const i of fila) for (const j of VIZINHOS[i]) if (d[j] === 99) { d[j] = d[i] + 1; p.push(j); } fila = p; }
  sal = new Float32Array(N); fundo = new Float32Array(N);
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) { let s = 0, n = 0, q = 0; for (let b = -2; b <= 2; b++) for (let e = -2; e <= 2; e++) { const j = preso(x + e, y + b); q += Math.min(8, d[j]); if (ehAgua(c.terreno[j])) { n++; if (c.terreno[j] === MAR) s++; } } sal[idx(x, y)] = n ? s / n : 0; fundo[idx(x, y)] = q / 25 / 6; }
}
function amostra(campo, x, y) { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; return (campo[preso(a, b)] * (1 - u) + campo[preso(a + 1, b)] * u) * (1 - v) + (campo[preso(a, b + 1)] * (1 - u) + campo[preso(a + 1, b + 1)] * u) * v; }
// A água vem de uma máscara borrada: a margem fica curva e vai de areia a água funda
function pintarAgua(g, c, x0, y0, l, a, lado) { // região em pontos do mundo; lado = pontos da máscara por quadro
  if (!sal) medirAgua(c); // o 3D pode cair antes de o desenho plano ter medido a água
  const e = lado / LT, L = Math.round(l * e), A = Math.round(a * e), dentroDoMapa = x0 >= -MUNDO_L / 2 - 90 && x0 + l <= MUNDO_L / 2 + 90, lista = [];
  const por = (x, y) => { if (ehAgua(c.terreno[preso(x, y)])) lista.push(centroTela(x, y)); };
  if (dentroDoMapa) { const s0 = Math.floor(y0 / 16) - 3, s1 = Math.ceil((y0 + a) / 16) + 2, d0 = Math.floor(x0 / 32) - 2, d1 = Math.ceil((x0 + l) / 32) + 2; for (let s = s0; s <= s1; s++) for (let d = d0 + ((d0 + s) & 1); d <= d1; d += 2) por((s + d) / 2, (s - d) / 2); }
  else for (let y = -TAM; y < TAM * 2; y++) for (let x = -TAM; x < TAM * 2; x++) por(x, y);
  if (!lista.length || L < 2 || A < 2) return;
  const m = document.createElement('canvas'); m.width = L; m.height = A; const q = m.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#000'; q.beginPath(); let juntos = 0;
  for (const [px, py] of lista) { const u = (px - x0) * e, v = (py - y0) * e; if (u < -lado || u > L + lado || v < -lado || v > A + lado) continue; q.moveTo(u, v - lado * 0.26); q.lineTo(u + lado * 0.52, v); q.lineTo(u, v + lado * 0.26); q.lineTo(u - lado * 0.52, v); q.closePath(); if (++juntos % 24 === 0) { q.fill(); q.beginPath(); } } // em lotes: um contorno único com milhares de quadros demora segundos
  q.fill();
  const img = q.getImageData(0, 0, L, A), n = L * A; let f = new Float32Array(n), h = new Float32Array(n);
  for (let k = 0; k < n; k++) f[k] = img.data[k * 4 + 3] / 255;
  const borrar = (raio, passo, linhas, col, salto) => { for (let j = 0; j < linhas; j++) { let s = 0; const o = j * salto; for (let k = -raio; k < col; k++) { if (k + raio < col) s += f[o + (k + raio) * passo]; if (k - raio - 1 >= 0) s -= f[o + (k - raio - 1) * passo]; if (k >= 0) h[o + k * passo] = s / (raio * 2 + 1); } } [f, h] = [h, f]; };
  const rx = Math.max(1, Math.round(lado * 0.17)), ry = Math.max(1, Math.round(lado * 0.085));
  for (let k = 0; k < 2; k++) { borrar(rx, 1, A, L, L); borrar(ry, L, L, A, 1); }
  const R = RAMPA_RIO(), r = semente(8 + Math.abs(x0) + y0 * 3), cor = [0, 0, 0], salto = lado > 12 ? 4 : 1; let sl = 0, fd = 0, medido = -1;
  for (let k = 0; k < n; k++) {
    const p = k * 4; if (f[k] < 0.18) { img.data[p + 3] = 0; continue; }
    const v = f[k] + (r() - 0.5) * 0.03;
    if (v < 0.2) { img.data[p + 3] = 0; continue; }
    const t = v < 0.42 ? 0 : v < 0.5 ? (v - 0.42) / 0.08 : v < 0.72 ? 1 + (v - 0.5) / 0.22 : 2 + Math.min(1, (v - 0.72) / 0.28), z = Math.min(2, Math.floor(t)), w = t - z, gr = (r() - 0.5) * 9, col = k % L, grupo = k - col + Math.floor(col / salto);
    if (grupo !== medido) { medido = grupo; const wx = col / e + x0, wy = (k - col) / L / e + y0, tx = wx / LT + wy / AT - 0.5, ty = wy / AT - wx / LT - 0.5; sl = limitar(amostra(sal, tx, ty) * 1.3, 0, 1); fd = sl > 0 ? amostra(fundo, tx, ty) + Math.max(0, tx - TAM + 1) * 0.12 : 0; }
    const s = sl;
    for (let j = 0; j < 3; j++) cor[j] = R[z][j] + (R[z + 1][j] - R[z][j]) * w;
    if (s > 0) { const u = v < 0.42 ? 0 : v < 0.55 ? (v - 0.42) / 0.13 : 1 + limitar(fd * 3.4 - 0.4, 0, 2.99), i = Math.min(3, Math.floor(u)), o = u - i; for (let j = 0; j < 3; j++) cor[j] += (RAMPA_MAR[i][j] + (RAMPA_MAR[i + 1][j] - RAMPA_MAR[i][j]) * o - cor[j]) * s; }
    for (let j = 0; j < 3; j++) img.data[p + j] = cor[j] + gr;
    img.data[p + 3] = v < 0.42 ? limitar((v - 0.2) / 0.16, 0, 1) * 235 : 255;
  }
  q.putImageData(img, 0, 0); g.drawImage(m, x0, y0, l, a);
}
const areia = (() => { const t = document.createElement('canvas'); t.width = 96; t.height = 48; const g = t.getContext('2d'); g.scale(1, 0.5); const r = g.createRadialGradient(48, 48, 8, 48, 48, 48); r.addColorStop(0, 'rgba(214,196,150,.95)'); r.addColorStop(0.55, 'rgba(210,192,146,.8)'); r.addColorStop(1, 'rgba(206,188,142,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96); return t; })();
function pintarBase(c, p) {
  if (!p.base) { p.base = document.createElement('canvas'); p.t = document.createElement('canvas'); for (const t of [p.base, p.t]) { t.width = Math.round(p.l * p.e); t.height = Math.round(p.a * p.e); } }
  const g = p.base.getContext('2d'), { x, y, l, a, e } = p, r = semente(21 + Math.abs(x) * 0.7 + y), f = l * a / (MUNDO_L * MUNDO_A), nitido = e > 1 ? 1 : 0.35;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, p.base.width, p.base.height); g.setTransform(e, 0, 0, e, -x * e, -y * e); g.save();
  g.beginPath(); g.moveTo(0, 0); g.lineTo(MUNDO_L / 2, MUNDO_A / 2); g.lineTo(0, MUNDO_A); g.lineTo(-MUNDO_L / 2, MUNDO_A / 2); g.closePath(); g.clip();
  g.fillStyle = misturar(...COR_CHAO[estacao], 0.5); g.fillRect(x, y, l, a);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'soft-light';
  for (const [w, s, forca] of [[52, 3, 70], [300, 7, 38], [1500, 11, 72]]) { const q = w / MUNDO_L, m = manchas(w, w / 2, s, forca), sx = (x + MUNDO_L / 2) * q, sy = y * q; g.drawImage(m, sx, sy, l * q, a * q, x, y, l, a); }
  g.globalCompositeOperation = 'source-over';
  // Capim: riscos curtos claros e escuros
  for (const [cor, n] of [[estacao === 3 ? 'rgba(120,140,155,.28)' : 'rgba(44,58,24,.3)', 36000], [estacao === 3 ? 'rgba(255,255,255,.6)' : 'rgba(196,204,140,.32)', 32000]]) { g.beginPath(); for (let k = n * f * nitido; k > 0; k--) { const u = x + r() * l, v = y + r() * a; g.moveTo(u, v); g.lineTo(u + (r() - 0.5) * 1.6, v - 1.4 - r() * 1.8); } g.strokeStyle = cor; g.lineWidth = 0.6; g.stroke(); }
  if (estacao === 0 || estacao === 2) for (let k = Math.round(6000 * f * nitido); k > 0; k--) { g.fillStyle = (estacao ? ['#b8692f', '#8f4a2c', '#c29a48'] : ['#e8e2d0', '#d9c25a', '#c08aa4'])[k % 3]; g.fillRect(x + r() * l, y + r() * a, 1.3, 0.9); }
  g.globalAlpha = estacao === 3 ? 0.5 : 1; quadrosEm(x - 60, y - 40, x + l + 60, y + a + 40, (i, px, py) => { if (!ehAgua(c.terreno[i]) && VIZINHOS[i].some(j => c.terreno[j] === MAR)) g.drawImage(areia, px - 50, py - 25, 100, 50); }); g.globalAlpha = 1;
  const s = e > 1 ? (toque ? 20 : 26) : 11, m = 34; pintarAgua(g, c, x - m, y - m / 2, l + 2 * m, a + m, s);
  g.restore(); p.velha = false; p.suja = true;
}
// Campos, plantações, mar e rio em volta do mapa, em baixa definição e sumindo na névoa
function pintarEntorno(c) {
  const e = toque ? 0.09 : 0.13, l = MUNDO_L * 3, a = MUNDO_A * 3, g = imagemEntorno.getContext('2d'), r = semente(33);
  imagemEntorno.width = l * e; imagemEntorno.height = a * e; g.scale(e, e); g.fillStyle = misturar(...COR_CHAO[estacao], 0.5); g.fillRect(0, 0, l, a); g.translate(l / 2, MUNDO_A);
  const cores = [['#7f9450', '#a89a5c', '#647d42', '#94a45e', '#8a7550'], ['#6f8a45', '#b3a35c', '#587339', '#86984f', '#7a6a48'], ['#a3914f', '#8a6f45', '#b8a262', '#93834c', '#7d6a48'], ['#d3dde3', '#dde5ea', '#c6d2da', '#e3eaee', '#ccd6dc']][estacao], seco = (x, y) => !ehAgua(c.terreno[preso(Math.round(x), Math.round(y))]);
  for (let y = -TAM; y < TAM * 2; y += 10) for (let x = -TAM; x < TAM * 2; x += 10) {
    const w = 9.5, sorte1 = r(), cor = cores[Math.floor(r() * 5)], linhas = r() < 0.6, eixo = r() < 0.5; if (sorte1 < 0.25 || (x > -w && x < TAM && y > -w && y < TAM) || ![[0, 0], [w, 0], [w, w], [0, w]].every(([u, v]) => seco(x + u, y + v))) continue;
    const q = [centroTela(x, y), centroTela(x + w, y), centroTela(x + w, y + w), centroTela(x, y + w)];
    g.beginPath(); q.forEach(([u, v], k) => k ? g.lineTo(u, v) : g.moveTo(u, v)); g.closePath(); g.globalAlpha = 0.75; g.fillStyle = cor; g.fill(); g.globalAlpha = 1;
    if (linhas) { g.beginPath(); for (let k = 1; k < 14; k++) { const f = k / 14; g.moveTo(...(eixo ? entreP(q[0], q[1], f) : entreP(q[0], q[3], f))); g.lineTo(...(eixo ? entreP(q[3], q[2], f) : entreP(q[1], q[2], f))); } g.strokeStyle = 'rgba(50,46,24,.16)'; g.lineWidth = 9; g.stroke(); }
  }
  for (let k = 0; k < 1800; k++) { const x = -TAM + r() * TAM * 3, y = -TAM + r() * TAM * 3; if ((x > -1 && x <= TAM && y > -1 && y <= TAM) || !seco(x, y)) continue; const [u, v] = centroTela(x, y); g.fillStyle = estacao === 3 ? '#9fb0ac' : estacao === 2 ? ['#96662f', '#7c5a34', '#a58a3f'][k % 3] : ['#4a6434', '#58743c', '#3f5a30'][k % 3]; for (let j = 0; j < 3; j++) { const s = 12 + r() * 12; g.beginPath(); g.ellipse(u + (r() - 0.5) * 50, v + (r() - 0.5) * 24, s, s * 0.7, 0, 0, 7); g.fill(); } }
  pintarAgua(g, c, -l / 2, -MUNDO_A, l, a, 3);
  const n = g.createRadialGradient(0, 0, l * 0.18, 0, 0, l * 0.5), cor = canais(NEVOA[estacao]).join(','); n.addColorStop(0, `rgba(${cor},0)`); n.addColorStop(0.55, `rgba(${cor},.6)`); n.addColorStop(1, `rgba(${cor},1)`);
  g.setTransform(e, 0, 0, e / 2, l / 2 * e, a / 2 * e); g.fillStyle = n; g.fillRect(-l / 2, -a, l, a * 2);
}
const NEVOA = ['#b4c0b0', '#b3bfa8', '#c2b99c', '#d8e0e5'];

// O que faz sombra em cada quadro; serve também para notar o que mudou
let sombraAntes = [];
const mata = i => Math.imul(i + 11, 2654435761) >>> 30; // variedade do bosque, sem formar listras
const semVolume = p => TIPOS[p.t].zona && !p.n;
const chaveSombra = (c, i) => {
  const p = c.cel[i]; if (!p) return c.terreno[i] === ARVORE ? 'bosque' + mata(i) : '';
  if (ehChao(p)) return 'via' + p.t + (ehAgua(c.terreno[i]) ? 'ponte' : '') + (ehVia(p) ? mascaraVia(c, i) : '') + (ehTrilho(p) ? 'tr' + mascaraTrilho(c, i) : '');
  return semVolume(p) || (p.obra && !p.obra.para) ? '' : p.t + p.n + '.' + variante(p.t, p.n, p.v);
};
function sombrearRegiao(c, X, Y, l, a) { // em pontos do mundo
  for (const p of [geral, ...pedacos]) { if (!p.base || p.velha || p.suja) continue; const x0 = Math.max(X, p.x), y0 = Math.max(Y, p.y), x1 = Math.min(X + l, p.x + p.l), y1 = Math.min(Y + a, p.y + p.a); if (x1 > x0 && y1 > y0) sombrearPedaco(c, p, x0, y0, x1 - x0, y1 - y0); }
}
function sombrearPedaco(c, ped, x0 = ped.x, y0 = ped.y, l = ped.l, a = ped.a) {
  const e = ped.e, g = ped.t.getContext('2d'), bx = Math.max(0, Math.floor((x0 - ped.x) * e)), by = Math.max(0, Math.floor((y0 - ped.y) * e)), bl = Math.min(ped.t.width - bx, Math.ceil(l * e) + 1), ba = Math.min(ped.t.height - by, Math.ceil(a * e) + 1);
  g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.rect(bx, by, bl, ba); g.clip(); g.clearRect(bx, by, bl, ba); g.drawImage(ped.base, bx, by, bl, ba, bx, by, bl, ba);
  g.setTransform(e, 0, 0, e, -ped.x * e, -ped.y * e);
  quadrosEm(x0 - 34, y0 - 24, x0 + l + 34, y0 + a + 20, (i, px, py) => { // primeiro as ruas, depois as sombras por cima
    const p = c.cel[i]; if (!ehChao(p)) return; const ponte = ehAgua(c.terreno[i]), rua = ehVia(p), mk = rua ? mascaraVia(c, i) : 0;
    if (rua) colarImagem(g, imagem(p.t + (ponte ? 'ponte' : '') + mk, q => pintarRua(q, mk, ponte, p.t)), px, py);
    if (ehTrilho(p)) { const mt = mascaraTrilho(c, i); colarImagem(g, imagem('trilho' + rua + ponte + mt, q => pintarTrilho(q, mt, ponte && !rua, rua)), px, py); }
  });
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = estacao === 3 ? 0.26 : 0.36;
  quadrosEm(x0 - SOMBRA.l, y0 - SOMBRA.a, x0 + l + SOMBRA.cx, y0 + a + SOMBRA.cy, (i, px, py) => {
    const k = sombraAntes[i]; if (!k || k.startsWith('via')) return;
    const p = c.cel[i]; g.drawImage(p ? sombraPredio(p.t, p.n, p.v) : imagemSombra(k, q => pintarBosque(q, mata(i))), px - SOMBRA.cx, py - SOMBRA.cy, SOMBRA.l, SOMBRA.a);
  });
  g.restore(); if (l >= ped.l) ped.suja = false;
}
let estacaoDoChao = -1, aguaAntes = null, entornoVelho = true;
function pintarChao(c) {
  chaoMudou = false;
  if (estacaoDoChao !== estacao || !aguaAntes || aguaAntes.dono !== c) { estacaoDoChao = estacao; medirAgua(c); for (const p of [geral, ...pedacos]) p.velha = true; entornoVelho = true; }
  else { // um aterro muda só o litoral em volta dele
    const m = []; for (let i = 0; i < c.terreno.length; i++) if (ehAgua(c.terreno[i]) !== aguaAntes[i]) m.push(i);
    if (m.length) { medirAgua(c); geral.velha = true; for (const i of m) { const [px, py] = centroTela(i % TAM, Math.floor(i / TAM)); for (const p of pedacos) if (px > p.x - 220 && px < p.x + p.l + 220 && py > p.y - 120 && py < p.y + p.a + 120) p.velha = true; } }
  }
  aguaAntes = c.terreno.map(ehAgua); aguaAntes.dono = c; conferirChao(c);
}
// Algo surgiu, cresceu ou sumiu: refaz só o pedaço do chão em volta
function conferirChao(c) {
  const mudou = []; for (let i = 0; i < c.cel.length; i++) { const k = chaveSombra(c, i); if (k !== sombraAntes[i]) { sombraAntes[i] = k; mudou.push(i); } }
  if (!mudou.length) return;
  vias = []; c.cel.forEach((p, i) => { if (ehVia(p)) vias.push(i); });
  if (mudou.length > 24) { for (const p of [geral, ...pedacos]) p.suja = true; return; }
  for (const i of mudou) { const [px, py] = centroTela(i % TAM, Math.floor(i / TAM)); sombrearRegiao(c, px - SOMBRA.cx, py - SOMBRA.cy, SOMBRA.l, SOMBRA.a); }
}
const aprontar = (c, p) => { if (p.velha) pintarBase(c, p); if (p.suja) sombrearPedaco(c, p); };
function colarChao(g, c, x0, y0, x1, y1, z, tempo) {
  const m = MUNDO_L / 2, b = MUNDO_A / 2, longe = z * Math.min(devicePixelRatio || 1, 1.5) < 0.6;
  if ([[x0, y0], [x1, y0], [x0, y1], [x1, y1]].some(([x, y]) => Math.abs(x) / m + Math.abs(y - b) / b > 0.98)) { if (entornoVelho) { entornoVelho = false; pintarEntorno(c); } g.drawImage(imagemEntorno, -3 * m, -2 * b, 6 * m, 6 * b); }
  const lista = longe ? [] : pedacos.filter(p => p.x < x1 && p.x + p.l > x0 && p.y < y1 && p.y + p.a > y0), pronto = p => p.base && !p.velha && !p.suja;
  if (longe || !geral.base) aprontar(c, geral);
  let feitos = 0; for (const p of lista) { p.visto = tempo; if (!pronto(p) && feitos < (toque ? 1 : 2)) { aprontar(c, p); feitos++; } }
  if (longe || lista.some(p => !p.base)) g.drawImage(geral.t, geral.x, geral.y, geral.l, geral.a);
  for (const p of lista) if (p.base) { const f = p.f - 1, e = p.e; g.drawImage(p.t, f * e, f * e, (p.l - 2 * f) * e, (p.a - 2 * f) * e, p.x + f, p.y + f, p.l - 2 * f, p.a - 2 * f); }
  const guardados = pedacos.filter(p => p.base), sobra = guardados.length - Math.max(toque ? 16 : 26, lista.length + 4);
  if (sobra > 0) guardados.sort((p, q) => p.visto - q.visto).slice(0, sobra).forEach(p => { p.base.width = p.t.width = 0; p.base = p.t = null; p.velha = p.suja = true; });
}

// ---------- Terrenos à venda ----------
const cantosRegiao = r => { const x = r % 4 * LADO_REGIAO, y = (r >> 2) * LADO_REGIAO, L = LADO_REGIAO; return [[x, y], [x + L, y], [x + L, y + L], [x, y + L]].map(([u, v]) => projetar(u, v)); };
function pintarVenda(g, c, selecionada) {
  for (let r = 0; r < 16; r++) {
    if (c.regioes[r]) continue; const q = cantosRegiao(r); g.beginPath(); q.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
    g.fillStyle = r === selecionada ? 'rgba(255,208,46,.2)' : 'rgba(24,32,36,.34)'; g.fill(); if (regiaoVizinha(c, r)) { g.setLineDash([16, 10]); g.strokeStyle = r === selecionada ? '#ffd02e' : 'rgba(255,240,200,.75)'; g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
  }
}
function placasVenda(g, c, z) { // tamanho constante na tela
  for (let r = 0; r < 16; r++) {
    if (c.regioes[r] || !regiaoVizinha(c, r)) continue; const q = cantosRegiao(r), preco = precoRegiao(c), nome = NOMES_REGIAO[r], frase = 'R$ ' + preco.toLocaleString('pt-BR');
    g.save(); g.translate((q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2); g.scale(1 / z, 1 / z); g.font = '600 13px system-ui, sans-serif'; const w = Math.max(g.measureText(nome).width, 84) + 26;
    g.fillStyle = '#6d5140'; g.fillRect(-w / 2 + 10, 0, 4, 24); g.fillRect(w / 2 - 14, 0, 4, 24); g.fillStyle = c.dinheiro >= preco ? '#f3efe4' : '#c9c7bf'; g.beginPath(); g.roundRect(-w / 2, -38, w, 42, 5); g.fill(); g.fillStyle = c.dinheiro >= preco ? '#2f7d4a' : '#77756d'; g.beginPath(); g.roundRect(-w / 2, -38, w, 7, [5, 5, 0, 0]); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#23282c'; g.fillText(nome, 0, -16); g.font = '700 13px system-ui, sans-serif'; g.fillStyle = c.dinheiro >= preco ? '#23663b' : '#5d5b54'; g.fillText(frase, 0, 0); g.restore();
  }
}

// ---------- Barcos ----------
const BARCO = { l: 44, a: 48, cx: 22, cy: 36, escala: 3 }, NAVIO = { l: 130, a: 130, cx: 65, cy: 80, escala: 2 };
let barcos = [], marDe = null, mares = [];
function moverBarcos(c, a, dt) {
  if (marDe !== c.terreno) { marDe = c.terreno; barcos = []; }
  const livre = i => i >= 0 && c.terreno[i] === MAR && !c.cel[i], quer = 7 + 3 * (a.conta.porto || 0) + 3 * (a.conta.marina || 0);
  if (barcos.length < Math.min(24, quer)) { mares = mares.dono === c.terreno ? mares : Object.assign([], { dono: c.terreno }); if (!mares.length) c.terreno.forEach((t, i) => { if (t === MAR) mares.push(i); }); const i = sortear(mares); if (livre(i)) barcos.push({ i, d: Math.floor(Math.random() * 4), t: 0, vel: 0.12 + Math.random() * 0.12, tipo: a.conta.porto && Math.random() < 0.45 ? 0 : 1 + Math.floor(Math.random() * 3) }); }
  const passo = (i, d) => { const x = i % TAM + LADOS[d][0], y = Math.floor(i / TAM) + LADOS[d][1]; return dentro(x, y) ? idx(x, y) : -1; };
  for (const b of barcos) { if (!livre(passo(b.i, b.d))) { const l = [0, 1, 2, 3].filter(d => livre(passo(b.i, d))); if (!l.length || c.cel[b.i]) { b.fim = true; continue; } b.d = sortear(l); b.t = 0; } b.t += dt * b.vel; if (b.t >= 1) { b.t = 0; b.i = passo(b.i, b.d); if (Math.random() < 0.12) b.d = (b.d + (Math.random() < 0.5 ? 1 : 3)) % 4; } }
  barcos = barcos.filter(b => !b.fim);
}
function desenharBarco(g, b, px, py, n, tempo) {
  const [dx, dy] = LADOS[b.d], x = px + (dx - dy) * 32 * b.t, y = py + (dx + dy) * 16 * b.t + (calmo ? 0 : Math.sin(tempo * 1.7 + b.i) * 0.8), cor = ['#b5483a', '#efece4', '#3b638c', '#4f7f5c'][b.tipo], pinta = q => b.tipo ? veleiro(q, 0, 0, 0.8, cor, true) : barquinho(q, 0, 0, 0.9, cor);
  g.save(); g.translate(x, y); if (dy) g.scale(-1, 1); g.strokeStyle = 'rgba(232,244,248,.45)'; g.lineWidth = 1; g.beginPath(); const s = dx + dy > 0 ? -1 : 1; g.moveTo(s * 8, s * 5); g.lineTo(s * 24, s * 8); g.moveTo(s * 8, s * 1); g.lineTo(s * 22, s * 14); g.stroke();
  const cola = noite => g.drawImage(imagem('barco' + b.tipo, pinta, noite, BARCO), -BARCO.cx, -BARCO.cy, BARCO.l, BARCO.a); if (n < 1) cola(false); if (n > 0) { g.globalAlpha = n; cola(true); g.globalAlpha = 1; } g.restore();
}
function navios(g, tempo, n) { // passam longe, fora do mapa
  for (const [k, vel] of [[0, 0.5], [1, 0.36]]) { const t = ((tempo * vel + k * 60) % 130) - 20, [x, y] = centroTela(TAM + 5 + k * 6, t); g.save(); g.translate(x, y); g.scale(-1.5, 1.5); const cola = noite => g.drawImage(imagem('navio', q => navio(q, 0, 0, 1), noite, NAVIO), -NAVIO.cx, -NAVIO.cy, NAVIO.l, NAVIO.a); if (n < 1) cola(false); if (n > 0) { g.globalAlpha = n; cola(true); } g.restore(); }
}

// ---------- Obras em etapas ----------
const MASTRO = { l: 8, a: 280, cx: 4, cy: 278, escala: 2 }, LANCA = { l: 92, a: 80, cx: 46, cy: 34, escala: 2 };
function desenharObra(g, c, p, i, px, py, n, tempo, fracao, colar, colarPredio) {
  if (p.obra.ini > c.dia + fracao && !p.obra.para) { colar('obra0', w => pintarObra(w, 0, 0), px, py); if (camera.zoom > 0.45) esperaDeCarga(g, px, py - 26 + (calmo ? 0 : Math.sin(tempo * 3 + i) * 1.5), p.obra.trem); return; }
  const f = andamento(c, p, fracao), alvo = { ...p, n: p.obra.para || p.n }, alt = Math.max(16, alturaDe(alvo)), H = Math.ceil(alt / 12) * 12, tela = h => { const q = Math.max(8, Math.round(h / 8) * 8); colar('andaime' + q, w => pintarAndaime(w, q), px, py, q > 100 ? ALTO_SPR : SPR); };
  if (f > 0.3 && f < 0.97 && H > 40) { g.save(); g.translate(px, py); const passo = Math.round((calmo ? 0.5 : Math.sin(tempo * 0.35 + i) * 1.5 + 0.6) * 14); colarImagem(g, imagem('mastro' + H, q => mastroGrua(q, 0, 0, H + 26), false, MASTRO), ...P(0.05, 0.05)); colarImagem(g, imagem('lanca' + passo, q => lancaGrua(q, 0, 0, passo / 14), false, LANCA), P(0.05, 0.05)[0], P(0.05, 0.05)[1] - H - 26); g.restore(); }
  if (f >= 0.72) { colarPredio(alvo, px, py); if (f < 0.97) tela(alt * (1 - suave(f, 0.84, 0.97)) + 6); }
  else if (p.n || (p.obra.para && !TIPOS[p.t].zona)) { colarPredio(p, px, py); tela((alturaDe(p) + 6) * suave(f, 0, 0.6)); }
  else { const parte = f < 0.18 ? 0 : f < 0.36 ? 1 : f < 0.48 ? 2 : f < 0.6 ? 3 : 4; colar('obra' + parte + (parte > 1 ? H : ''), w => pintarObra(w, parte, H), px, py, H > 100 ? ALTO_SPR : SPR); }
  if (!calmo && camera.zoom > 0.5) for (let k = 0; k < 4; k++) { const q = (tempo * 0.45 + k / 4 + i * 0.13) % 1; g.fillStyle = `rgba(190,172,140,${0.38 * (1 - q)})`; g.beginPath(); g.arc(px + (k - 1.5) * 13, py + 9 - Math.abs(k - 1.5) * 4 - q * 9, 2 + q * 5, 0, 7); g.fill(); }
  // Barra de andamento
  if (camera.zoom > 0.55) { const y = py + 19; g.fillStyle = 'rgba(20,24,28,.75)'; g.fillRect(px - 16, y, 32, 4); g.fillStyle = '#f0b63a'; g.fillRect(px - 15, y + 1, 30 * f, 2); }
}
// Balão com um caminhão (ou trem): o material ainda está a caminho
function esperaDeCarga(g, x, y, trem) {
  g.save(); g.translate(x, y); g.fillStyle = '#fff'; g.strokeStyle = '#d9a02c'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 9.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#39434a';
  if (trem) { g.fillRect(-5, -5, 10, 8); g.fillStyle = '#a9c0ca'; g.fillRect(-3.6, -3.6, 7.2, 3); g.fillStyle = '#d9a02c'; g.fillRect(-3.6, 1, 2, 1.4); g.fillRect(1.6, 1, 2, 1.4); g.strokeStyle = '#39434a'; g.lineWidth = 1; g.beginPath(); g.moveTo(-3, 3.4); g.lineTo(-5, 6); g.moveTo(3, 3.4); g.lineTo(5, 6); g.stroke(); }
  else { g.fillRect(-6.4, -4, 7.6, 6); g.fillStyle = '#b5483a'; g.fillRect(1.8, -2, 4.4, 4); g.fillStyle = '#20242a'; for (const q of [-3.6, 3.6]) { g.beginPath(); g.arc(q, 2.8, 1.7, 0, 7); g.fill(); } }
  g.restore();
}
const pintarBosque = (q, v) => { const k = ['#3f8f49', '#5aa653', '#37844a', '#6aa84a'][v]; arvore(q, 0.3, 0.22 + v * 0.06, 1.25, k); arvore(q, 0.76, 0.36, 1.05, '#4c9a4e'); arvore(q, 0.12, 0.6, 0.85, '#4f9a4e'); arvore(q, 0.36 + v * 0.1, 0.78, 1.3, k); arvore(q, 0.86, 0.8, 0.8, '#37844a'); };
const clarao = (() => { const t = document.createElement('canvas'); t.width = 128; t.height = 64; const g = t.getContext('2d'); g.scale(1, 0.5); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,205,120,.6)'); r.addColorStop(0.5, 'rgba(255,190,100,.2)'); r.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return t; })();

// extra = { hora, camada, previa: {lista, ok(i), demolir, tipo}, raio: {x,y,r}, selecao, chuva, fogos }
let conferidas = 0;
function desenharCena(canvas, c, a, tempo, extra) {
  const g = canvas.getContext('2d'), L = canvas.clientWidth, A = canvas.clientHeight, dpr = canvas.width / L, z = camera.zoom;
  const camada = CAMADAS[extra.camada], h = extra.hora, n = camada ? 0 : escuridao(h);
  faxina();
  if (chaoMudou) pintarChao(c);
  else if (tempo - conferidas > 0.4 || tempo < conferidas) { conferidas = tempo; conferirChao(c); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = NEVOA[estacao]; g.fillRect(0, 0, L, A);
  g.translate(L / 2, A / 2); g.scale(z, z); g.translate(-camera.x, -camera.y);
  const vx0 = camera.x - L / 2 / z - 50, vx1 = camera.x + L / 2 / z + 50, vy0 = camera.y - A / 2 / z - 30, vy1 = camera.y + A / 2 / z + 250;
  const m = TAM * LT / 2, b = TAM * AT / 2;
  colarChao(g, c, vx0, vy0, vx1, vy1 - 220, z, tempo);
  if (!camada) pintarVenda(g, c, extra.regiao);
  if (camada) { g.setLineDash([10, 7]); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(m, b); g.lineTo(0, 2 * b); g.lineTo(-m, b); g.closePath(); g.stroke(); g.setLineDash([]); }
  if (n) { g.fillStyle = `rgba(9,14,34,${0.74 * n})`; g.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0); }

  const visiveis = [];
  quadrosEm(vx0, vy0, vx1, vy1, (i, px, py, x, y) => visiveis.push([i, px, py, x, y]));
  if (!camada) navios(g, calmo ? 40 : tempo, n);
  if (!calmo && z > 0.5) reflexos(g, c, visiveis, tempo);
  const colar = (chave, pintar, px, py, d = SPR, luz = true) => {
    if (n < 1) colarImagem(g, imagem(chave, pintar, false, d), px, py);
    if (n > 0) { g.globalAlpha = n; colarImagem(g, imagem(chave, pintar, luz || 'apagada', d), px, py); g.globalAlpha = 1; }
  };
  const colarPredio = (p, px, py, luz = true) => {
    if (n < 1) colarImagem(g, imagemPredio(p.t, p.n, p.v), px, py);
    if (n > 0) { g.globalAlpha = n; colarImagem(g, imagemPredio(p.t, p.n, p.v, luz || 'apagada'), px, py); g.globalAlpha = 1; }
  };
  const temPoste = (i, x, y) => ehVia(c.cel[i]) && (x + y) % 2 === 0;
  if (n > 0.1 && z > 0.45) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = n; for (const [i, px, py, x, y] of visiveis) if (temPoste(i, x, y) && !a.escuro[i]) g.drawImage(clarao, px - 54, py - 27, 108, 54); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }

  const naVia = new Map(), por = (k, tipo) => { let l = naVia.get(k.i); if (!l) naVia.set(k.i, l = []); const av = c.cel[k.i] && c.cel[k.i].t === 'avenida'; l.push([...posicaoNaVia(k, tipo === 1 ? k.lado * (av ? 0.445 : c.cel[k.i] && c.cel[k.i].t === 'expressa' ? 0.475 : 0.42) : k.lado), k, tipo]); };
  moverCargas(c, a, c.dia + (extra.fracao || 0)); const pedidos = new Map(); for (const q of c.chamados) if (!q.feito) pedidos.set(q.i, q.tipo);
  if (!camada) { carros.forEach(k => por(k, 0)); carga.forEach(k => por(k, 2)); trens.forEach(k => por(k, 3)); if (z > 0.55) gente.forEach(k => por(k, 1)); }
  const noMar = new Map(); if (!camada) for (const b of barcos) { const l = noMar.get(b.i); if (l) l.push(b); else noMar.set(b.i, [b]); }
  const losango = (px, py, cor) => poli(g, [[px, py - 16], [px + 32, py], [px, py + 16], [px - 32, py]], cor);
  const contorno = (px, py, cor, w) => { g.beginPath(); g.moveTo(px, py - 16); g.lineTo(px + 32, py); g.lineTo(px, py + 16); g.lineTo(px - 32, py); g.closePath(); g.strokeStyle = cor; g.lineWidth = w; g.stroke(); };

  for (const [i, px, py, x, y] of visiveis) {
    const p = c.cel[i], via = ehChao(p);
    if (camada) {
      const v = camada.f(c, a, i);
      if ((!ehAgua(c.terreno[i]) || p) && v !== null) { g.globalAlpha = 0.8; losango(px, py, corCamada(camada.cores, v)); g.globalAlpha = 1; }
      if (p && !via) { g.globalAlpha = 0.35; colarPredio(p, px, py); g.globalAlpha = 1; }
      if (i === extra.selecao) contorno(px, py, '#ffd02e', 3);
      continue;
    }
    if (c.terreno[i] === ARVORE && !p) { const v = mata(i); colar('bosque' + v, q => pintarBosque(q, v), px, py); }
    if (i === extra.selecao) contorno(px, py, '#ffd02e', 4);
    if (via) {
      const mk = ehVia(p) && !p.tr ? mascaraVia(c, i) : 0, emX = mk === 5 || mk === 1 || mk === 4, emY = mk === 10 || mk === 2 || mk === 8;
      if ((emX || emY) && temPoste(i, x, y)) colar('poste' + emX, q => pintarPoste(q, emX), px, py, SPR, !a.escuro[i]);
      if ((emX || emY) && p.t === 'avenida' && (x + y) % 2) colar('canteiro', q => arvore(q, 0.5, 0.5, 0.6, '#4f9f50'), px, py);
      if (a.alagado[i]) { g.globalAlpha = 0.72 * a.alagado[i]; losango(px, py, '#5f7a80'); g.globalAlpha = a.alagado[i]; g.strokeStyle = 'rgba(226,238,242,.55)'; g.lineWidth = 0.8; g.beginPath(); for (let k = 0; k < 3; k++) { const f = calmo ? 0.5 : (tempo * 0.5 + k / 3 + i * 0.17) % 1, u = px - 15 + (i * 7 + k * 13) % 30, v = py - 6 + (i * 5 + k * 5) % 12, r = 1 + f * 6; g.moveTo(u + r, v); g.ellipse(u, v, r, r / 2, 0, 0, 7); } g.stroke(); g.globalAlpha = 1; }
      const l = naVia.get(i), sinal = z > 0.5 && naVista.get(i);
      if (l) { l.sort((p, q) => p[1] - q[1]); for (const [ax, ay, k, tipo] of l) { g.save(); g.translate(px + ax, py + ay); if (tipo === 1) pedestre(g, k, tempo, n, extra.chuva); else if (tipo === 2 && k.gari) pintarCaminhao(g, k.t < 0.5 ? k.ent : k.sai, 'moveis'); else if (tipo === 2 && k.socorro) { const d = k.t < 0.5 ? k.ent : k.sai, luz = !calmo && Math.floor(tempo * 2.5) % 2; veiculo(g, 'socorro' + d + k.socorro + luz, q => pintarSocorro(q, d, k.socorro, luz), n); } else if (tipo === 2) veiculo(g, 'caminhao' + (k.t < 0.5 ? k.ent : k.sai) + k.item, q => pintarCaminhao(q, k.t < 0.5 ? k.ent : k.sai, k.item), n); else if (tipo === 3) veiculo(g, 'vagao' + k.d + k.tipo + k.item, q => pintarVagao(q, k.d, k.tipo, k.item), n); else carro(g, k, n); g.restore(); } }
      if (p.tr && z > 0.4) { const x = !!(mascaraTrilho(c, i) & 5), f = trancados.has(i); colar('cancela' + x + f, q => pintarCancela(q, x, f), px, py); }
      if (sinal && sinal.sinal && ehVia(p)) { const v = verdeEmX(i); colar('sinal' + v, q => pintarSemaforo(q, v), px, py); }
      continue;
    }
    const frota = noMar.get(i); if (frota) for (const b of frota) desenharBarco(g, b, px, py, n, tempo);
    if (!p) continue;
    if (p.obra) { desenharObra(g, c, p, i, px, py, n, tempo, extra.fracao || 0, colar, colarPredio); if (i === extra.selecao) contorno(px, py, '#ffd02e', 2); continue; }
    colarPredio(p, px, py, !a.escuro[i]);
    const pedido = pedidos.get(i); if (pedido) { g.save(); g.translate(px, py); balaoDeSocorro(g, alturaDe(p), pedido, tempo); g.restore(); }
    g.save(); g.translate(px, py);
    if (p.t === 'eolica') pas(g, calmo ? 0.4 : tempo * 1.6 + i);
    if (p.t === 'eolicaMar') pas(g, calmo ? 0.4 : tempo * 1.4 + i);
    for (const [x, y, z] of FUMACAS[p.t] || []) fumaca(g, P(x, y, z), tempo, i + x * 9);
    if (p.t === 'farol' && n > 0.3) { const f = tempo * 0.7, [q, w] = P(0.56, 0.5, 72); g.globalCompositeOperation = 'lighter'; for (const s of [0, Math.PI]) { const u = Math.cos(f + s), v = Math.sin(f + s) * 0.5, l = g.createLinearGradient(q, w, q + u * 190, w + v * 190); l.addColorStop(0, `rgba(255,240,190,${0.5 * n})`); l.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(q, w); g.lineTo(q + u * 190 - v * 34, w + v * 190 + u * 17); g.lineTo(q + u * 190 + v * 34, w + v * 190 - u * 17); g.closePath(); g.fill(); } g.globalCompositeOperation = 'source-over'; }
    if (p.t === 'roda') rodaGigante(g, calmo || !a.energia[i] ? 0.3 : tempo * 0.12, n);
    if (p.t === 'carvao') { fumaca(g, P(0.2, 0.22, 82), tempo, i); fumaca(g, P(0.5, 0.16, 82), tempo, i + 3); }
    if (p.t === 'ind' && p.n > 4) fumaca(g, P(0.42, 0.16, 58), tempo, i);
    if (p.fogo) fogo(g, tempo, i);
    else if (!pedido && !(TIPOS[p.t].zona && p.n === 0 && a.rede[i] >= 0) && !(TIPOS[p.t].semRede && !TIPOS[p.t].transporte)) {
      const t = TIPOS[p.t], produz = t.energia || t.agua || p.t === 'ponto', alt = alturaDe(p);
      if (a.rede[i] < 0) aviso(g, alt, 'rua', tempo); else if (!produz && !a.energia[i]) aviso(g, alt, 'luz', tempo); else if (!produz && !a.agua[i]) aviso(g, alt, 'agua', tempo); else if (p.lx > 2) aviso(g, alt, 'lixo', tempo);
    }
    if (i === extra.selecao) { const y0 = -alturaDe(p) - 20 + (calmo ? 0 : Math.sin(tempo * 4) * 3); poli(g, [[-7, y0 - 9], [7, y0 - 9], [0, y0]], '#ffd02e'); }
    g.restore();
  }

  if (!camada) placasVenda(g, c, z);
  if (extra.raio) {
    const { x, y, r } = extra.raio, [px, py] = centroTela(x, y); g.beginPath(); g.ellipse(px, py, (r + 0.5) * LT / Math.SQRT2, (r + 0.5) * AT / Math.SQRT2, 0, 0, 7);
    g.fillStyle = 'rgba(47,111,208,.18)'; g.fill(); g.setLineDash([7, 5]); g.strokeStyle = n > 0.5 ? '#9cc0ff' : '#1c45a0'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
  }
  if (extra.previa) for (const i of extra.previa.lista) {
    const { tipo, demolir, lista, predio } = extra.previa, x = i % TAM, [px, py] = centroTela(x, (i - x) / TAM), ok = extra.previa.ok(i);
    if (ok && tipo && lista.length === 1 && (predio || !TIPOS[tipo].modo)) { losango(px, py, 'rgba(255,255,255,.55)'); g.globalAlpha = 0.85; colarPredio(predio || { t: tipo, n: 0, v: 0 }, px, py); g.globalAlpha = 1; }
    else losango(px, py, demolir ? (ok ? 'rgba(217,72,59,.65)' : 'rgba(255,255,255,.2)') : ok ? 'rgba(255,255,255,.62)' : 'rgba(217,72,59,.5)');
    contorno(px, py, '#fff', 1.4);
  }

  if (!camada && !calmo) {
    if (n < 0.6 && !extra.chuva && qualidade > 1 && z > 0.45) { g.globalAlpha = 0.6 * (1 - n); sombrasDeNuvens(g, tempo); g.globalAlpha = 1; }
    if (a.conta.aeroporto) voo(g, tempo);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); if (!camada) efeitosDaTela(g, c, L, A, tempo, extra, n);
}
// Luz do entardecer, chuva e fogos, por cima de tudo
function efeitosDaTela(g, c, L, A, tempo, extra, n) {
  const camada = false, h = extra.hora;
  if (!V3.ok) { const d = crepusculo(h); if (d) { g.fillStyle = `rgba(236,132,66,${0.16 * d})`; g.fillRect(0, 0, L, A); } }
  if (!camada && !calmo && n < 0.3 && !extra.chuva) passaros(g, L, A, tempo);
  const enfeite = enfeiteDe(c); if (!calmo && enfeite === 'carnaval') confete(g, L, A, tempo, ['#ff3fa0', '#ffd02e', '#2fd0c4', '#8a5cff', '#ff7a2e'], (toque ? 34 : 60) * c.festa.tam / 2);
  if (!camada && !calmo) particulas(g, L, A, tempo, extra.chuva);
  if (extra.chuva && !camada && estacao !== 3) {
    const forte = c.tempestade > c.dia; g.fillStyle = forte ? 'rgba(34,46,70,.26)' : 'rgba(52,72,104,.11)'; g.fillRect(0, 0, L, A);
    if (!calmo) { g.strokeStyle = 'rgba(214,232,245,.5)'; g.lineWidth = 1.1; g.beginPath(); for (let k = 0; k < (toque ? 70 : 150) * (forte ? 2 : 1); k++) { const x = (k * 137.5 + tempo * (forte ? 300 : 130)) % (L + 60) - 30, y = (k * 89.3 + tempo * (620 + k % 5 * 60)) % (A + 40) - 20; g.moveTo(x, y); g.lineTo(x + (forte ? 8 : 3), y + (forte ? 19 : 15)); } g.stroke(); }
  }
  if (extra.chuva && !camada && !calmo) relampago(g, L, A, tempo);
  if (extra.fogos > 0 && !calmo) for (let k = 0; k < 5; k++) {
    const t = (tempo * 0.7 + k * 0.21) % 1, s = Math.floor(tempo * 0.7 + k * 0.21) * 7 + k * 13, x = L * (0.15 + (s * 0.37) % 0.7), y = A * (0.16 + (s * 0.23) % 0.26);
    g.fillStyle = ['#ffd34d', '#ff6b6b', '#6bd5ff', '#b98bff', '#7ff09a'][s % 5]; g.globalAlpha = 1 - t;
    for (let q = 0; q < 26; q++) { const an = q / 26 * 6.28, r = (q % 2 ? 78 : 50) * Math.sqrt(t); g.beginPath(); g.arc(x + Math.cos(an) * r, y + Math.sin(an) * r + t * t * 34, 2.3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
}

// Raio: um clarão só, que some devagar, e às vezes o risco de luz descendo até a cidade
let raio = null;
const novoRaio = (tempo, alvo) => { // alvo = [x, y] da tela, quando o raio acerta algo
  const x = alvo ? alvo[0] : 0.1 + Math.random() * 0.8, y = alvo ? alvo[1] : 0.35 + Math.random() * 0.35, risco = !!alvo || Math.random() < 0.65, pts = [[0, 0]], ramos = [];
  for (let k = 1; k <= 11; k++) { pts.push([(k < 11 ? (Math.random() - 0.5) * 0.09 : 0) + (Math.random() - 0.5) * 0.02, k / 11]); if (k > 2 && k < 9 && Math.random() < 0.35) { const s = Math.random() < 0.5 ? -1 : 1, [a, b] = pts[k]; ramos.push([[a, b], [a + s * 0.05, b + 0.07], [a + s * 0.07, b + 0.15]]); } }
  return raio = { tempo, x, y, risco, pts, ramos, forca: risco ? 1 : 0.6 };
};
function relampago(g, L, A, tempo) {
  if (!raio) return; const q = tempo - raio.tempo; if (q < 0 || q > 0.9) { raio = null; return; }
  const luz = q < 0.06 ? q / 0.06 : (1 - (q - 0.06) / 0.84) ** 2; g.fillStyle = `rgba(206,220,255,${0.3 * luz * raio.forca})`; g.fillRect(0, 0, L, A);
  if (!raio.risco || q > 0.5) return;
  const linha = l => { g.beginPath(); l.forEach(([a, b], k) => g[k ? 'lineTo' : 'moveTo']((raio.x + a) * L, b * raio.y * A)); g.stroke(); };
  g.save(); g.globalAlpha = 1 - q / 0.5; g.lineJoin = 'round'; g.lineCap = 'round'; for (const [cor, w] of [['rgba(150,180,255,.35)', 11], ['rgba(200,218,255,.7)', 5], ['#ffffff', 2]]) { g.strokeStyle = cor; g.lineWidth = w; linha(raio.pts); g.lineWidth = w * 0.45; raio.ramos.forEach(linha); } g.restore();
}

// Pétalas na primavera, folhas no outono e neve no inverno
function confete(g, L, A, tempo, cores, n) {
  for (let k = 0; k < n; k++) { const v = 34 + k % 6 * 11, x = (k * 151.7 + Math.sin(tempo * 1.4 + k) * 26) % (L + 40) - 20, y = (k * 89.3 + tempo * v) % (A + 40) - 20; g.fillStyle = cores[k % cores.length]; g.save(); g.translate(x, y); g.rotate(tempo * 2 + k); g.fillRect(-3, -1.6 * Math.abs(Math.cos(tempo * 3 + k)) - 0.4, 6, 3.2 * Math.abs(Math.cos(tempo * 3 + k)) + 0.8); g.restore(); }
}
function particulas(g, L, A, tempo, chuva) {
  const n = [12, 0, 18, chuva ? 130 : 26][estacao] * (toque ? 0.6 : 1);
  for (let k = 0; k < n; k++) {
    const v = 24 + k % 7 * 7, x = (k * 173.3 + tempo * (estacao === 3 ? 12 : 26) + Math.sin(tempo * 1.3 + k) * 22) % (L + 40) - 20, y = (k * 97.7 + tempo * v * (chuva ? 1.9 : 1)) % (A + 40) - 20;
    if (estacao === 3) { g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(x, y, 1.3 + k % 3 * 0.7, 0, 7); g.fill(); continue; }
    g.fillStyle = estacao ? ['#d9772b', '#b8502c', '#e8c04a'][k % 3] : ['#dba4b8', '#ecd6dc', '#f2efe8'][k % 3];
    g.beginPath(); g.ellipse(x, y, estacao ? 4 : 2.8, (estacao ? 2 : 1.6) * (0.35 + 0.65 * Math.abs(Math.sin(tempo * 2 + k))), tempo + k, 0, 7); g.fill();
  }
}
// Carros e pedestres são pintados uma vez por modelo, cor e direção, e depois só copiados
const CARRO = { l: 46, a: 40, cx: 23, cy: 27, escala: 4 };
function pintarCarro(g, d, modelo, cor) {
  const [dx, dy] = LADOS[d], emX = dx !== 0, sinal = emX ? dx : dy, onibus = modelo === 3;
  // Volume afunilado: retângulo de baixo (u0..u1) e de cima (u2..u3); u cresce para a frente do carro
  const casco = (u0, u1, v0, z0, u2, u3, v1, z1, pinta, teto) => {
    const q = (u, v, z) => emX ? P(0.5 + u * sinal, 0.5 + v, z) : P(0.5 + v, 0.5 + u * sinal, z), [a, b, c, e] = sinal > 0 ? [u0, u1, u2, u3] : [u1, u0, u3, u2];
    const lado = [q(a, v0, z0), q(b, v0, z0), q(b, v1, z1), q(e === undefined ? b : e, v1, z1)]; lado[2] = q(e, v1, z1); lado[3] = q(c, v1, z1);
    const ponta = [q(b, v0, z0), q(b, -v0, z0), q(e, -v1, z1), q(e, v1, z1)];
    poli(g, lado, pinta === 'vidro' ? degrade(g, lado[3], lado[0], tom('#93a6b0', emX ? 1 : 0.7), tom('#26323a', emX ? 1 : 0.8)) : tom(pinta, emX ? 0.92 : 0.6), pinta === 'vidro' && onibus && '#ffe3b0');
    poli(g, ponta, pinta === 'vidro' ? degrade(g, ponta[3], ponta[0], tom('#a9bac2', emX ? 0.7 : 1), tom('#2b373f', emX ? 0.8 : 1)) : tom(pinta, emX ? 0.6 : 0.92), pinta === 'vidro' && onibus && '#ffe3b0');
    poli(g, [q(c, v1, z1), q(e, v1, z1), q(e, -v1, z1), q(c, -v1, z1)], teto || tom(pinta === 'vidro' ? '#56666f' : pinta, 1.14));
  };
  const ponto = (u, v, z) => emX ? P(0.5 + u * sinal, 0.5 + v, z) : P(0.5 + v, 0.5 + u * sinal, z), c = onibus ? 0.27 : modelo === 1 ? 0.145 : 0.15, v = onibus ? 0.075 : 0.062;
  poli(g, [ponto(-c - 0.02, -v, 0), ponto(c + 0.02, -v, 0), ponto(c + 0.02, v + 0.03, 0), ponto(-c - 0.02, v + 0.03, 0)].map(([x, y]) => [x + 1.4, y + 0.3]), 'rgba(12,16,20,.34)');
  const roda = u => { const [x, y] = ponto(u, v, 1.5); elipse(g, x, y, onibus ? 1.7 : 1.45, onibus ? 1.8 : 1.55, '#17191c'); elipse(g, x, y, 0.7, 0.75, '#8f969b'); };
  if (onibus) {
    casco(-c, c, v, 1.1, -c, c, v, 5, cor); casco(-c, c, v, 5, -c, c, v, 8.6, 'vidro'); casco(-c, c, v, 8.6, -c + 0.01, c - 0.01, v * 0.94, 10.2, cor, '#dfe0dc'); roda(-0.17); roda(0.18);
  } else {
    casco(-c, c, v, 1, -c + 0.006, c - 0.012, v * 0.96, 3.9, cor);
    if (modelo === 1) casco(-c + 0.006, 0.075, v * 0.94, 3.9, -c + 0.03, 0.03, v * 0.82, 7.2, 'vidro', tom(cor, 1.1)); // utilitário
    else casco(-0.115, 0.075, v * 0.94, 3.9, -0.07, 0.022, v * 0.8, 6.6, 'vidro', tom(cor, 1.1));
    if (modelo === 2) { const [x, y] = ponto(-0.02, 0, 7.4); poli(g, [[x - 1.8, y - 1], [x + 1.8, y - 1], [x + 1.8, y + 0.8], [x - 1.8, y + 0.8]], '#e0b13c', '#ffd35c'); }
    roda(-0.09); roda(0.09);
  }
  const frente = sinal > 0; for (const w of [-0.6, 0.6]) { const [x, y] = ponto(frente ? c - 0.004 : -c + 0.004, v * w, onibus ? 3 : 2.8); elipse(g, x, y, 0.8, 0.65, frente ? '#f4f0dc' : '#a5231a', frente ? '#fff6d8' : '#ff4a38'); }
}
function carro(g, k, n) {
  const d = k.t < 0.5 ? k.ent : k.sai, modelo = k.onibus ? 3 : k.modelo, cor = k.onibus ? '#d9a02c' : modelo === 2 ? '#e6e6e2' : k.cor, chave = 'carro' + d + modelo + cor, pinta = q => pintarCarro(q, d, modelo, cor);
  if (n > 0.35 && !calmo) { const [dx, dy] = LADOS[d], [a, b] = P(0.5 + dx * 0.4, 0.5 + dy * 0.4); g.globalAlpha = n * 0.55; g.globalCompositeOperation = 'lighter'; g.drawImage(clarao, a - 13, b - 6.5, 26, 13); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  if (n < 1) g.drawImage(imagem(chave, pinta, false, CARRO), -CARRO.cx, -CARRO.cy, CARRO.l, CARRO.a);
  if (n > 0) { g.globalAlpha = n; g.drawImage(imagem(chave, pinta, true, CARRO), -CARRO.cx, -CARRO.cy, CARRO.l, CARRO.a); g.globalAlpha = 1; }
}
const veiculo = (g, chave, pinta, n) => { if (n < 1) colarImagem(g, imagem(chave, pinta, false, TREM), 0, 0); if (n > 0) { g.globalAlpha = n; colarImagem(g, imagem(chave, pinta, true, TREM), 0, 0); g.globalAlpha = 1; } };
const PESSOA = { l: 14, a: 20, cx: 7, cy: 17, escala: 4 };
function pintarPessoa(g, tipo, quadro, chuva) {
  const r = semente(tipo * 3.7 + 1), roupa = CORES_ROUPA[tipo % CORES_ROUPA.length], calca = ['#2b3547', '#4a4038', '#5f676e', '#23262b'][Math.floor(r() * 4)], pele = PELES[Math.floor(r() * 4)], cabelo = CABELOS[Math.floor(r() * 5)], s = 0.86 + r() * 0.2, passo = [1.4, 0.3, -1.4, -0.3][quadro], saia = r() < 0.25, bolsa = r() < 0.35;
  elipse(g, 1.6, 0.2, 2.8, 0.9, 'rgba(12,16,20,.32)');
  for (const q of [-1, 1]) poli(g, [[-0.7, -4.4 * s], [0.7, -4.4 * s], [q * passo + 0.6, -0.1], [q * passo - 0.5, -0.1]], tom(saia ? pele : calca, q > 0 ? 1 : 0.75));
  if (saia) poli(g, [[-1.1, -5.2 * s], [1.1, -5.2 * s], [1.7, -2.6 * s], [-1.7, -2.6 * s]], calca);
  poli(g, [[-1.35, -7.8 * s], [1.35, -7.8 * s], [1.1, -4.2 * s], [-1.1, -4.2 * s]], degrade(g, [-1.4, 0], [1.4, 0], natural(tom(roupa, 1)), tom(natural(roupa), 0.6)));
  for (const q of [-1, 1]) poli(g, [[q * 1.2, -7.6 * s], [q * 1.75, -7.4 * s], [q * 1.6 - passo * 0.4 * q, -4.4 * s], [q * 1.1 - passo * 0.4 * q, -4.4 * s]], tom(roupa, q > 0 ? 0.65 : 0.95));
  if (bolsa) poli(g, [[1.4, -5.4 * s], [2.7, -5.4 * s], [2.7, -3.8 * s], [1.4, -3.8 * s]], '#5c3f2a');
  elipse(g, 0, -9.1 * s, 1.15, 1.3, pele); forma(g, q => { q.arc(0, -9.45 * s, 1.28, Math.PI * 0.95, Math.PI * 0.1); q.closePath(); }, cabelo);
  if (chuva) { poli(g, [[-0.2, -14 * s], [0.2, -14 * s], [0.2, -8 * s], [-0.2, -8 * s]], '#33383d'); forma(g, q => { q.ellipse(0, -11.6 * s, 4.4, 3, 0, Math.PI, 0); q.closePath(); }, tom(roupa, 0.75)); }
}
function pedestre(g, k, tempo, n, chuva) {
  const quadro = calmo ? 1 : Math.floor(tempo * 6 + k.fase) % 4, ch = !!chuva && estacao !== 3, chave = 'pessoa' + k.tipo + quadro + ch, pinta = q => pintarPessoa(q, k.tipo, quadro, ch);
  if (n < 1) g.drawImage(imagem(chave, pinta, false, PESSOA), -PESSOA.cx, -PESSOA.cy, PESSOA.l, PESSOA.a);
  if (n > 0) { g.globalAlpha = n; g.drawImage(imagem(chave, pinta, true, PESSOA), -PESSOA.cx, -PESSOA.cy, PESSOA.l, PESSOA.a); g.globalAlpha = 1; }
}
// Sombras de nuvens passando sobre a cidade
const nuvem = (() => { const t = document.createElement('canvas'), r = semente(5.5); t.width = 160; t.height = 80; const g = t.getContext('2d'); for (let k = 0; k < 16; k++) { const x = 34 + r() * 92, y = 22 + r() * 36, q = 14 + r() * 18, d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, 'rgba(20,28,38,.3)'); d.addColorStop(1, 'rgba(20,28,38,0)'); g.fillStyle = d; g.fillRect(0, 0, 160, 80); } return t; })();
function sombrasDeNuvens(g, tempo) { for (const [x, y, v, l] of [[0, 260, 13, 900], [2900, 1160, 10, 1150], [4600, 1700, 12, 1000], [1500, 760, 11, 1000]]) g.drawImage(nuvem, (x + tempo * v) % 6400 - 3200, y, l, l / 2); }
function passaros(g, L, A, tempo) {
  g.strokeStyle = 'rgba(34,38,44,.75)'; g.lineWidth = 1.3; g.beginPath();
  for (let b = 0; b < 2; b++) { const bx = (tempo * (34 + b * 9) + b * 900) % (L + 1300) - 200, by = A * (0.24 + b * 0.3) + Math.sin(tempo * 0.4 + b) * 30; for (let k = 0; k < 6; k++) { const x = bx - Math.abs(k - 2) * 15 + k * 4, y = by + (k - 2) * 11, w = Math.sin(tempo * 9 + k * 1.3) * 2.6; g.moveTo(x - 4.5, y - w); g.quadraticCurveTo(x - 1.6, y - 1.6, x, y); g.quadraticCurveTo(x + 1.6, y - 1.6, x + 4.5, y - w); } }
  g.stroke();
}
function voo(g, tempo) { // avião chegando e partindo
  const t = tempo % 40; if (t > 16) return; const x = -1500 + t * 190, y = 900 + t * 48;
  g.save(); g.translate(x + 120, y + 190); g.globalAlpha = 0.22; g.scale(1, 0.6); g.fillStyle = '#10161c'; g.beginPath(); g.ellipse(0, 0, 40, 6, 0.4, 0, 7); g.ellipse(0, 0, 8, 26, 0.6, 0, 7); g.fill(); g.restore();
  g.save(); g.translate(x, y); aviao(g, 2.6, 0); g.restore();
}
// Reflexos que andam na água
function reflexos(g, c, visiveis, tempo) {
  g.beginPath();
  for (const [i, px, py] of visiveis) { if (!ehAgua(c.terreno[i]) || c.cel[i]) continue; for (let k = 0; k < 2; k++) { const f = (tempo * 0.16 + i * 0.37 + k * 0.5) % 1, x = px - 16 + (i * 7 + k * 13) % 25 + f * 8, y = py - 6 + (i * 5 + k * 9) % 12, w = 5.5 * Math.sin(f * Math.PI); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 0.9, x + w, y); } }
  g.strokeStyle = 'rgba(222,236,240,.34)'; g.lineWidth = 0.8; g.stroke();
}
const FUMACAS = { olaria: [[0.16, 0.16, 54]], metalurgica: [[0.12, 0.14, 80], [0.34, 0.12, 66]], vidraria: [[0.14, 0.14, 52]], plataforma: [[1.02, 0.86, 54]] };
function fumaca(g, [x, y], tempo, semente) {
  if (calmo) tempo = 0;
  for (let k = 0; k < 4; k++) { const f = (tempo * 0.28 + k / 4 + semente * 0.37) % 1; g.fillStyle = `rgba(120,120,128,${0.4 * (1 - f)})`; g.beginPath(); g.arc(x + f * 13, y - f * 27, 2.5 + f * 6, 0, 7); g.fill(); }
}
function fogo(g, tempo, s) {
  if (calmo) tempo = 0;
  for (let k = 0; k < 5; k++) { const h = 20 + 9 * Math.sin(tempo * 9 + k * 2 + s), x = (k - 2) * 8; g.fillStyle = k % 2 ? '#ffb52e' : '#ee5a24'; g.beginPath(); g.moveTo(x - 6, 2); g.quadraticCurveTo(x - 6, -h * 0.6, x, -h - 8); g.quadraticCurveTo(x + 6, -h * 0.6, x + 6, 2); g.fill(); }
  fumaca(g, [0, -30], tempo * 2, s);
}
// Quem pediu socorro: cruz, distintivo, chama ou raio
function balaoDeSocorro(g, altura, tipo, tempo) {
  const y = -altura - 14 + (calmo ? 0 : Math.sin(tempo * 4) * 2); g.lineWidth = 2; g.strokeStyle = '#fff'; g.fillStyle = { saude: '#c9362c', crime: '#27466f', fogo: '#e0701e', luz: '#39434a' }[tipo];
  g.beginPath(); g.moveTo(-4, y + 9); g.lineTo(0, y + 16); g.lineTo(4, y + 9); g.fill(); g.beginPath(); g.arc(0, y, 10.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = tipo === 'luz' ? '#ffd02e' : '#fff'; g.beginPath();
  if (tipo === 'saude') { g.rect(-1.8, y - 6, 3.6, 12); g.rect(-6, y - 1.8, 12, 3.6); }
  else if (tipo === 'crime') for (let k = 0; k < 10; k++) { const an = k * 0.6283 - 1.571, r = k % 2 ? 2.9 : 6.8; g[k ? 'lineTo' : 'moveTo'](Math.cos(an) * r, y + Math.sin(an) * r); }
  else if (tipo === 'fogo') { g.moveTo(0, y - 7); g.quadraticCurveTo(6.5, y, 4, y + 4.5); g.quadraticCurveTo(0, y + 8, -4, y + 4.5); g.quadraticCurveTo(-5.5, y, -2, y - 1.5); g.quadraticCurveTo(-1, y - 4, 0, y - 7); }
  else { g.moveTo(2, y - 7); g.lineTo(-4.5, y + 1); g.lineTo(-0.6, y + 1); g.lineTo(-2, y + 7); g.lineTo(4.5, y - 1.4); g.lineTo(0.6, y - 1.4); g.closePath(); }
  g.fill();
}
function aviso(g, altura, tipo, tempo) {
  const y = -altura - 12 + (calmo ? 0 : Math.sin(tempo * 3) * 2);
  g.fillStyle = { luz: '#ffd02e', agua: '#3f9bdc', rua: '#e2473c', lixo: '#7a5a34' }[tipo]; g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(0, y, 9, 0, 7); g.fill(); g.stroke();
  g.fillStyle = tipo === 'luz' ? '#3a2e00' : '#fff'; g.beginPath();
  if (tipo === 'luz') { g.moveTo(2, y - 6); g.lineTo(-4, y + 1); g.lineTo(-0.5, y + 1); g.lineTo(-2, y + 6); g.lineTo(4, y - 1); g.lineTo(0.5, y - 1); }
  else if (tipo === 'agua') { g.moveTo(0, y - 6); g.quadraticCurveTo(8, y + 4, 0, y + 5); g.quadraticCurveTo(-8, y + 4, 0, y - 6); }
  else if (tipo === 'lixo') { g.moveTo(-1.6, y - 5.4); g.lineTo(1.6, y - 5.4); g.lineTo(0.8, y - 3); g.quadraticCurveTo(6, y - 0.5, 4.4, y + 4.6); g.lineTo(-4.4, y + 4.6); g.quadraticCurveTo(-6, y - 0.5, -0.8, y - 3); g.closePath(); } // saco amarrado
  else { g.rect(-1.3, y - 5, 2.6, 6); g.rect(-1.3, y + 3, 2.6, 2.6); }
  g.fill();
}
