// Socorro que sai para a rua e tempestades que mudam a cidade.

// ---------- Chamados ----------
// limite = passos até ser tarde demais (um passo = 12 minutos); sem limite, a equipe vai quando puder
const SOCORRO = {
  saude: { nome: 'Ambulância', base: ['hospital', 'posto'], limite: 22, pedido: 'Alguém passou mal aqui', falha: 'A ambulância não chegou a tempo', dica: 'Faça um posto de saúde ou hospital por perto e alivie o trânsito.' },
  crime: { nome: 'Viatura', base: ['policia'], limite: 22, pedido: 'Assalto neste endereço', falha: 'A viatura não chegou a tempo e o ladrão fugiu', dica: 'Faça uma delegacia por perto e alivie o trânsito.' },
  fogo: { nome: 'Caminhão dos bombeiros', base: ['bombeiros'], pedido: 'Prédio pegando fogo' },
  luz: { nome: 'Equipe da luz', base: Object.keys(TIPOS).filter(t => TIPOS[t].energia && !TIPOS[t].noMar), pedido: 'Fiação queimada pelo raio' },
};
const TEMPO_FOGO = 26, TEMPO_APAGAO = 45, RAIO_APAGAO = 5;
const equipes = p => 1 + p.n + (p.t === 'hospital' ? 1 : 0); // cada nível traz mais um veículo
const naRua = (c, i) => c.chamados.filter(q => q.base === i && q.fim > c.dia).length;
const chamadoEm = (c, i) => c.chamados.find(q => q.i === i && !q.feito);
const baseDe = t => Object.keys(SOCORRO).find(k => k !== 'luz' && SOCORRO[k].base.includes(t));
function chamar(c, tipo, i) { if (chamadoEm(c, i)) return; const l = SOCORRO[tipo].limite; c.chamados.push({ tipo, i, ini: c.dia, limite: l ? c.dia + l : 0 }); }
// Manda o veículo livre mais próximo, pelo caminho das ruas. Com sirene, escapa de parte do engarrafamento
function despachar(c, a, q) {
  const via = viaPerto(c, q.i); if (via < 0) return;
  const m = espalharCaminho(c, via, ehVia); let melhor = -1, porta = -1;
  c.cel.forEach((p, i) => {
    if (!p || !SOCORRO[q.tipo].base.includes(p.t) || !funciona(p) || p.fogo || naRua(c, i) >= equipes(p)) return;
    if (!TIPOS[p.t].energia && !(a.energia[i] && a.agua[i]) && !(c.apagao && a.agua[i] && a.escuro[i])) return; // no apagão, o gerador mantém o socorro
    const v = viaPerto(c, i); if (v >= 0 && m.dist[v] >= 0 && (porta < 0 || m.dist[v] < m.dist[porta])) { melhor = i; porta = v; }
  });
  if (porta < 0) return;
  const cam = trajeto(m, porta), tempo = Math.max(1.5, cam.reduce((s, i) => s + 1 + (lentidao(a.lotacao[i]) - 1) * 0.6, 0) / 2.4);
  Object.assign(q, { base: melhor, cam, sai: c.dia, chega: c.dia + tempo, fim: c.dia + tempo * 2 + 3 });
}
function atender1(c, q) {
  q.feito = 1; c.atendidos++;
  if (q.tipo === 'fogo') { c.cel[q.i].fogo = 0; avisar('Os bombeiros chegaram e apagaram o incêndio.', 'bom', q.i); }
  else if (q.tipo === 'luz') { c.apagao = null; avisar('A equipe consertou a rede. A luz voltou!', 'bom', q.i); }
  else c.humor = Math.min(20, c.humor + 0.5);
}
function cuidarChamados(c, a) {
  // Quanto maior a cidade, mais chamados
  if (c.maiorPop >= 150 && a.pop > 60 && c.chamados.filter(q => !q.feito).length < 6 && Math.random() < Math.min(0.09, 0.008 + a.pop / 70000) * (1 + 1.2 * c.sujeira + Math.min(1, a.lixo.sacos / 60))) {
    const tipo = Math.random() < 0.6 ? 'saude' : 'crime', l = []; c.cel.forEach((p, i) => { if (p && p.n && TIPOS[p.t].zona && (tipo === 'crime' || p.t === 'res')) l.push(i); });
    if (l.length) { const i = l[Math.floor(Math.random() * l.length)]; if (!c.cel[i].fogo && (tipo === 'saude' || !a.cob.policia[i] || Math.random() < 0.5)) chamar(c, tipo, i); } // a polícia por perto evita metade dos crimes
  }
  for (const q of c.chamados) {
    if (q.feito) continue;
    const p = c.cel[q.i];
    if (q.tipo === 'luz' ? !c.apagao : !p || (q.tipo === 'fogo' && !p.fogo)) { q.feito = 1; continue; }
    if (!q.cam && (c.dia - q.ini) % 3 === 0) despachar(c, a, q);
    if (q.cam && c.dia >= q.chega) atender1(c, q);
    else if (q.limite && c.dia > q.limite) { q.feito = 1; c.humor = Math.max(-20, c.humor - 1.5); avisar(`${SOCORRO[q.tipo].falha}. ${q.cam ? 'O trânsito atrasou o socorro.' : SOCORRO[q.tipo].dica}`, 'perigo', q.i); }
  }
  c.chamados = c.chamados.filter(q => !q.feito || (q.cam && q.fim > c.dia));
}

// ---------- Tempestades ----------
const emTempestade = c => c.tempestade > c.dia;
// Quanto a água subiu, de 0 a 1: enche em 5 horas e escoa em 4 depois que a chuva para
const nivelDaAgua = c => !c.alagadas.length ? 0 : emTempestade(c) ? limitar((PASSOS_DIA - (c.tempestade - c.dia)) / 25, 0, 1) : limitar(1 - (c.dia - c.tempestade) / 20, 0, 1);
let aoCairRaio = () => {};
function comecarTempestade(c) {
  c.chuva = c.tempestade = c.dia + PASSOS_DIA; const ruas = [], perto = new Set();
  c.cel.forEach((p, i) => { if (ehVia(p) && !ehAgua(c.terreno[i])) ruas.push(i); });
  const beira = i => { const x = i % TAM, y = (i - x) / TAM; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (dentro(x + a, y + b) && ehAgua(c.terreno[idx(x + a, y + b)])) return true; return false; };
  for (const i of ruas) if (Math.random() < 0.5 && beira(i)) perto.add(i); // na beira do rio alaga mais
  for (let k = 0; k < 1 + ruas.length / 45; k++) { const s = ruas[Math.floor(Math.random() * ruas.length)]; if (s === undefined) break; for (const i of ruas) if (Math.abs(i % TAM - s % TAM) + Math.abs(Math.floor(i / TAM) - Math.floor(s / TAM)) <= 2) perto.add(i); } // e nos pontos baixos
  c.alagadas = [...perto];
  avisar('Tempestade forte até amanhã! As ruas baixas vão alagar e podem cair raios. Galerias de chuva e para-raios protegem.', 'perigo');
}
function cairRaio(c, a) {
  const alvos = []; c.cel.forEach((p, i) => { if (p && !ehChao(p) && !p.obra && (TIPOS[p.t].energia || (TIPOS[p.t].zona && p.n))) alvos.push(i); });
  if (!alvos.length) return;
  let i = alvos[Math.floor(Math.random() * alvos.length)]; const x = i % TAM, y = (i - x) / TAM;
  // Um para-raios por perto atrai a descarga e a leva para o chão
  const guarda = c.cel.findIndex((p, j) => p && p.t === 'paraRaios' && funciona(p) && Math.hypot(j % TAM - x, Math.floor(j / TAM) - y) <= raioDe(p) + 0.3);
  if (guarda >= 0) return aoCairRaio(guarda);
  aoCairRaio(i); const p = c.cel[i];
  if (!c.apagao && (TIPOS[p.t].energia || Math.random() < 0.55)) { c.apagao = { i, ate: c.dia + TEMPO_APAGAO }; chamar(c, 'luz', i); avisar('Um raio queimou a fiação e o bairro ficou sem luz. A equipe da luz vai consertar.', 'perigo', i); }
  else if (TIPOS[p.t].zona && !p.fogo && c.maiorPop > 100) { p.fogo = 1; avisar(`Um raio pôs fogo em: ${nomePredio(p)}!`, 'perigo', i); }
}
function cuidarTempo(c, a) {
  if (c.chuva <= c.dia && Math.random() < estacaoDe(c).chuva * 0.7) { // a chuva dura um dia inteiro
    const neve = numeroEstacao(c) === 3;
    if (!neve && c.maiorPop >= 100 && (c.mansa || Math.random() < 0.5)) { c.mansa = 0; comecarTempestade(c); } // nunca duas chuvas mansas seguidas
    else { if (!neve) c.mansa = 1; c.chuva = c.dia + PASSOS_DIA; avisar(neve ? 'Começou a nevar. A neve cai até amanhã, nesta mesma hora.' : 'Começou a chover. A chuva vai até amanhã, nesta mesma hora.', 'estacao'); }
  }
  if (emTempestade(c)) { if (Math.random() < 0.022) cairRaio(c, a); }
  else if (c.alagadas.length && !nivelDaAgua(c)) { c.alagadas = []; avisar('A água baixou e as ruas estão livres.', 'bom'); }
  if (c.apagao && c.dia >= c.apagao.ate) { c.apagao = null; avisar('A luz voltou ao bairro.', 'bom'); }
}
// Na análise: onde está alagado, onde a galeria segurou a água e quem está sem luz
function analisarTempo(c, a, predios) {
  a.alagado = new Float32Array(TAM * TAM); a.molhado = new Uint8Array(TAM * TAM); a.escuro = new Uint8Array(TAM * TAM); a.ruasAlagadas = 0;
  if (c.apagao) { const { i } = c.apagao, x = i % TAM, y = (i - x) / TAM; for (let b = Math.max(0, y - RAIO_APAGAO); b <= Math.min(TAM - 1, y + RAIO_APAGAO); b++) for (let q = Math.max(0, x - RAIO_APAGAO); q <= Math.min(TAM - 1, x + RAIO_APAGAO); q++) if (Math.hypot(q - x, b - y) <= RAIO_APAGAO + 0.3) { a.escuro[idx(q, b)] = 1; a.energia[idx(q, b)] = 0; } }
  const nivel = nivelDaAgua(c); if (!nivel) return;
  const seco = new Float32Array(TAM * TAM); for (const i of predios) { const p = c.cel[i]; if (TIPOS[p.t].drena) atenderMais(seco, i, raioDe(p), 1); }
  for (const i of c.alagadas) if (ehVia(c.cel[i]) && !seco[i]) { a.alagado[i] = nivel; a.ruasAlagadas++; for (const j of VIZINHOS[i]) a.molhado[j] = 1; }
}
