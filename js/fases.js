// Fases prontas: cidades com um problema para resolver antes do prazo.

// Sorteio com semente: cada fase nasce sempre igual
function semear(s, f) { const antes = Math.random; let v = s; Math.random = () => (v = v * 16807 % 2147483647) / 2147483647; try { return f(); } finally { Math.random = antes; } }
const porPredio = (c, t, x, y, n = 0) => { const i = idx(x, y); if (!dentro(x, y) || (ehAgua(c.terreno[i]) && !TIPOS[t].via && !TIPOS[t].naAgua && !TIPOS[t].noMar)) return; if (c.terreno[i] === ARVORE) c.terreno[i] = GRAMA; c.cel[i] = { t, n, v: modeloNovo(i), fogo: 0 }; };
// Quarteirões de 4 por 2 com ruas em volta. qual(x, y, coluna, linha) escolhe cada prédio
function quarteiroes(c, x0, y0, colunas, linhas, qual) {
  const x1 = x0 + colunas * 5, y1 = y0 + linhas * 3;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if ((x - x0) % 5 === 0 || (y - y0) % 3 === 0) { porPredio(c, 'rua', x, y); continue; }
    const q = qual(x, y, Math.floor((x - x0) / 5), Math.floor((y - y0) / 3)); if (q) porPredio(c, q[0], x, y, q[1] || 0);
  }
}
const entreN = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// Uma cidade comum: casas no meio, lojas espalhadas e fábricas em uma ponta
function cidadePronta(semente, { nome, colunas, linhas, x0, y0, nivel, tira = [], extra = [], ...rede }) {
  return semear(semente, () => {
    const c = novaCidade(nome), livre = new Set(tira);
    const fixos = { '1.1': 'escola', '3.1': 'policia', '2.2': 'bombeiros', '1.3': 'posto', '4.2': 'praca', '0.2': 'praca', '2.0': 'praca', '3.3': 'praca', '4.4': 'escola', '5.3': 'posto', '1.5': 'praca', '5.1': 'praca', '3.5': 'policia', '5.5': 'bombeiros', '6.2': 'praca', '6.4': 'praca', '4.6': 'hospital', '2.6': 'escola' };
    quarteiroes(c, x0, y0, colunas, linhas, (x, y, k, l) => {
      const px = (x - x0) % 5, py = (y - y0) % 3, f = fixos[k + '.' + l]; if (f && px === 2 && py === 1 && !livre.has(f)) return [f, f === 'praca' ? 1 : 0];
      if (k >= colunas - 2 && l >= linhas - 3) return Math.random() < 0.85 ? ['ind', entreN(nivel + 1, nivel + 3)] : null;
      const s = Math.random(); return s < 0.25 ? ['com', entreN(nivel, nivel + 2)] : s < 0.93 ? ['res', entreN(Math.max(1, nivel - 1), nivel + 1)] : null;
    });
    for (const [t, x, y, n] of extra) porPredio(c, t, x, y, n);
    abastecer(c, rede); return c;
  });
}
// Troca casas da beirada por usinas, caixas d'água, aterro e fossas, até a cidade ter o que precisa
function abastecer(c, { luz = 'biomassa', lixo = true, esgoto = true, folga = 1.5 }) {
  let sx = 0, sy = 0, n = 0; c.cel.forEach((p, i) => { if (p) { sx += i % TAM; sy += Math.floor(i / TAM); n++; } }); sx /= n; sy /= n; naturezaPronta = null;
  const beirada = []; c.cel.forEach((p, i) => { if (p && p.t === 'res') beirada.push(i); }); const longe = i => Math.max(Math.abs(i % TAM - sx), Math.abs(Math.floor(i / TAM) - sy)); beirada.sort((p, q) => longe(p) - longe(q));
  const por = (t, n) => { const i = beirada.pop(); c.cel[i] = { t, n, v: 1, fogo: 0 }; }, um = analisar(c);
  for (let k = Math.ceil(um.aguaUso * 1.25 / 300); k > 0; k--) por('caixa', 4);
  if (luz) for (let k = Math.ceil(um.energiaUso * folga / (TIPOS[luz].energia * 3)); k > 0; k--) por(luz, 4);
  if (lixo) { const casas = c.cel.map((p, i) => p && lixoDe(p) ? i : -1).filter(i => i >= 0); por('aterroLixo', 4); for (const i of [casas[0], casas[casas.length >> 1], casas.at(-1)]) { const j = beirada.reduce((m, q) => Math.hypot(q % TAM - i % TAM, (q - i) / TAM) < Math.hypot(m % TAM - i % TAM, (m - i) / TAM) ? q : m); beirada.splice(beirada.indexOf(j), 1); c.cel[j] = { t: 'coleta', n: 0, v: 1, fogo: 0 }; } }
  if (esgoto) for (let k = Math.ceil(um.aguaUso * 1.15 / 330); k > 0; k--) por('fossa', 4);
}
// Quanto das ruas não alaga, com galerias e piscinões por perto
function ruasProtegidas(c) {
  const seco = new Float32Array(TAM * TAM); let ruas = 0, bem = 0; c.cel.forEach((p, i) => { if (p && TIPOS[p.t].drena && funciona(p)) atenderMais(seco, i, raioDe(p), 1); });
  c.cel.forEach((p, i) => { if (ehVia(p) && !ehAgua(c.terreno[i])) { ruas++; if (seco[i]) bem++; } }); return ruas ? bem / ruas * 100 : 0;
}
const pct = v => `${Math.round(v)}%`, inteiros = v => Math.round(v).toLocaleString('pt-BR');
// Uma meta é valor chegando a alvo, para cima ou (menos) para baixo
const FASES = {
  ilha: { nome: 'Ilha no escuro', dica: 'Energia', dificuldade: 1, dias: 4, segura: 120, cor: '#1c6f98', foto: 'eolicaMar',
    texto: 'O cabo que trazia energia do continente se rompeu. A ilha tem só duas turbinas, e ninguém de quem comprar.',
    ajuda: 'O sol some à noite e o vento varia. Baterias guardam o que sobra.',
    metas: [{ texto: 'Prédios sem energia', valor: (c, a) => a.semLuz, alvo: 0, menos: true, ver: inteiros }, { texto: 'Energia limpa', valor: (c, a) => energiaLimpa(a), alvo: 80, ver: pct }, { texto: 'Moradores', valor: (c, a) => a.pop, alvo: 700, ver: inteiros }],
    montar: () => {
      const c = cidadePronta(71, { nome: 'Ilha do Farol', colunas: 4, linhas: 6, x0: 31, y0: 31, nivel: 3, luz: '', lixo: false, esgoto: false });
      for (let i = 0; i < TAM * TAM; i++) { const x = i % TAM, y = (i - x) / TAM, r = Math.hypot((x - 41) / 1.15, y - 40) + Math.sin(x * 0.7) * 0.6 + Math.sin(y * 0.9) * 0.6; if (r > 15.5) { c.terreno[i] = MAR; c.cel[i] = null; } else if (ehAgua(c.terreno[i])) c.terreno[i] = GRAMA; }
      quarteiroes(c, 31, 31, 4, 6, (x, y) => { const p = c.cel[idx(x, y)]; return p && !ehChao(p) ? [p.t, p.n] : null; });
      [['eolica', 30, 32], ['eolica', 30, 34], ['caixa', 52, 33, 4], ['caixa', 52, 36, 4], ['caixa', 52, 39, 4], ['farol', 41, 26]].forEach(q => porPredio(c, ...q)); abastecer(c, { luz: '' }); c.cel.forEach((p, i) => { if (p && p.t === 'caixa' && i % TAM === 52) c.cel[i] = null; });
      c.dinheiro = 22000; c.semLinha = 1; return c;
    } },
  lixo: { nome: 'Montanha de lixo', dica: 'Limpeza', dificuldade: 1, dias: 3, cor: '#23744a', foto: 'aterroLixo',
    texto: 'A prefeitura anterior nunca construiu um aterro. Os sacos tomaram as calçadas e os moradores estão indo embora.',
    ajuda: 'O aterro alcança só uma parte da cidade. Uma central de coleta busca o lixo dos bairros distantes.',
    metas: [{ texto: 'Prédios com lixo na porta', valor: (c, a) => a.lixo.sacos, alvo: 0, menos: true, ver: inteiros }, { texto: 'Satisfação', valor: (c, a) => a.felicidade, alvo: 65, ver: pct }],
    montar: () => { const c = cidadePronta(29, { nome: 'Vila Encardida', colunas: 6, linhas: 7, x0: 27, y0: 28, nivel: 3, lixo: false }); c.cel.forEach(p => { if (p && TIPOS[p.t].zona && p.n) p.lx = 3 + p.v % 3; }); c.dinheiro = 9000; c.prazoLixo = 0; return c; } },
  transito: { nome: 'Metrópole engarrafada', dica: 'Trânsito', dificuldade: 2, dias: 4, cor: '#a83232', foto: 'metro',
    texto: 'Milhares de pessoas, ruas de duas pistas e uma buzina que não para. Ninguém chega ao trabalho na hora.',
    ajuda: 'Abra o mapa de trânsito e alargue primeiro o que está vermelho. Metrô e ônibus tiram carros da rua.',
    metas: [{ texto: 'Uso das ruas', valor: (c, a) => a.transito * 100, alvo: 75, menos: true, ver: pct }, { texto: 'Satisfação', valor: (c, a) => a.felicidade, alvo: 65, ver: pct }, { texto: 'Moradores', valor: (c, a) => a.pop, alvo: 3000, ver: inteiros }],
    montar: () => { const c = cidadePronta(53, { nome: 'Buzinópolis', colunas: 7, linhas: 8, x0: 23, y0: 27, nivel: 5, tira: ['hospital'] }); c.dinheiro = 45000; return c; } },
  rio: { nome: 'Salvem o rio', dica: 'Esgoto', dificuldade: 2, dias: 5, cor: '#7a6a2c', foto: 'esgoto',
    texto: 'Anos de esgoto sem tratamento deixaram a água marrom. Os peixes sumiram, e a praia está vazia.',
    ajuda: 'A água leva uns dois dias para se recuperar depois que o esgoto é tratado. Comece logo.',
    metas: [{ texto: 'Sujeira da água', valor: c => c.sujeira * 100, alvo: 10, menos: true, ver: pct }, { texto: 'Turismo por dia', valor: (c, a) => a.turismo, alvo: 900, ver: v => 'R$ ' + inteiros(v) }],
    montar: () => { const c = cidadePronta(17, { nome: 'Rio Pardo', colunas: 6, linhas: 7, x0: 27, y0: 28, nivel: 4, esgoto: false }); praiaNaMargem(c, 16); c.sujeira = 1; c.prazoEsgoto = 0; c.dinheiro = 14000; return c; } },
  divida: { nome: 'Cofre vazio', dica: 'Dinheiro', dificuldade: 2, dias: 7, cor: '#5a4a8c', foto: 'prefeitura',
    texto: 'O antigo prefeito gastou o que tinha e o que não tinha. A cidade deve dinheiro e perde mais a cada dia.',
    ajuda: 'Veja no orçamento o que pesa mais. Demolir um serviço caro pode doer menos do que parece.',
    metas: [{ texto: 'Dinheiro em caixa', valor: c => c.dinheiro, alvo: 15000, ver: v => 'R$ ' + inteiros(v) }, { texto: 'Satisfação', valor: (c, a) => a.felicidade, alvo: 50, ver: pct }],
    montar: () => { const c = cidadePronta(97, { nome: 'Gastança', colunas: 5, linhas: 6, x0: 28, y0: 30, nivel: 3, extra: [['hospital', 27, 50, 2], ['hospital', 54, 50, 2], ['universidade', 40, 49, 2], ['museu', 42, 49, 1], ['metro', 36, 49, 1], ['policia', 32, 49, 3], ['bombeiros', 45, 49, 3], ['aquatico', 48, 49, 1]] }); c.dinheiro = -3500; c.impostos = { res: 6, com: 6, ind: 6 }; return c; } },
  fumaca: { nome: 'Adeus, fumaça', dica: 'Energia limpa', dificuldade: 3, dias: 5, segura: 120, cor: '#4d5660', foto: 'carvao',
    texto: 'Três usinas a carvão cobrem a cidade de fuligem. O governo deu um prazo para desligar todas, sem deixar ninguém no escuro.',
    ajuda: 'Construa a energia limpa antes de demolir o carvão. O rio trabalha dia e noite.',
    metas: [{ texto: 'Usinas a carvão', valor: (c, a) => a.conta.carvao || 0, alvo: 0, menos: true, ver: inteiros }, { texto: 'Energia limpa', valor: (c, a) => energiaLimpa(a), alvo: 95, ver: pct }, { texto: 'Prédios sem energia', valor: (c, a) => a.semLuz, alvo: 0, menos: true, ver: inteiros }],
    montar: () => { const c = cidadePronta(41, { nome: 'Fuligem', colunas: 6, linhas: 7, x0: 27, y0: 28, nivel: 4, luz: 'carvao', folga: 1.7 }); c.dinheiro = 30000; return c; } },
  tempestade: { nome: 'Temporada de tempestades', dica: 'Emergência', dificuldade: 3, dias: 5, cor: '#39506b', foto: 'paraRaios',
    texto: 'Vem aí uma semana inteira de temporais. Ruas alagadas prendem as ambulâncias, e cada raio pode apagar um bairro.',
    ajuda: 'Proteja as ruas com galerias e piscinões, e deixe o socorro bem distribuído.',
    metas: [{ texto: 'Ruas protegidas da chuva', valor: ruasProtegidas, alvo: 90, ver: pct }, { texto: 'Chamados atendidos', valor: c => c.atendidos, alvo: 15, ver: inteiros }, { texto: 'Satisfação', valor: (c, a) => a.felicidade, alvo: 60, ver: pct }],
    montar: () => { const c = cidadePronta(83, { nome: 'Trovoada', colunas: 6, linhas: 7, x0: 27, y0: 28, nivel: 4, tira: ['posto', 'hospital'] }); c.dinheiro = 16000; c.temporal = 1; return c; } },
};
// Areia e quiosques nos quadros livres da beira do rio
function praiaNaMargem(c, n) {
  const l = []; for (let y = 22; y < 58; y++) for (let x = 22; x < 58; x++) { const i = idx(x, y); if (!c.cel[i] && !ehAgua(c.terreno[i]) && VIZINHOS[i].some(j => ehAgua(c.terreno[j]))) l.push([x, y]); }
  l.slice(0, n).forEach(([x, y], k) => porPredio(c, k % 5 === 2 ? 'quiosque' : 'praia', x, y, 1));
}
function comecarFase(id) {
  const f = FASES[id], c = atualizarSalvo(f.montar()); naturezaPronta = null; linhasProntas = null; chaveLinhas = '';
  c.dia = c.dia || 1; let a = analisar(c); c.maiorPop = Math.max(a.pop, 1300); c.marco = MARCOS.reduce((m, q, k) => c.maiorPop >= q.pop ? k : m, 0);
  if (c.prazoLixo < 0) c.prazoLixo = c.dia + PASSOS_DIA; if (c.prazoEsgoto < 0) c.prazoEsgoto = c.dia + PASSOS_DIA * (id === 'rio' ? 0 : 3);
  for (const k in c.estoque) c.estoque[k] = Math.max(c.estoque[k], 120);
  c.fase = { id, ini: c.dia, fim: c.dia + f.dias * PASSOS_DIA, firme: 0, estrelas: 0 }; return c;
}
const metaCumprida = (m, c, a) => { const v = m.valor(c, a); return m.menos ? v <= m.alvo + 0.004 : v >= m.alvo - 0.004; };
const metaAndou = (m, c, a) => { const v = m.valor(c, a); return metaCumprida(m, c, a) ? 1 : limitar(m.menos ? m.alvo ? m.alvo / v : 1 / (1 + v / 12) : v / m.alvo, 0, 0.99); };
let aoAcabarFase = () => {};
// As metas precisam se manter por 3 horas do jogo, ou por um dia inteiro nas fases de energia
const segurar = f => FASES[f.id].segura || 15;
function cuidarFase(c, a) {
  const f = c.fase; if (f.estrelas || f.perdeu) return;
  if (c.temporal && !emTempestade(c) && !c.alagadas.length && Math.random() < 0.03) comecarTempestade(c);
  f.firme = FASES[f.id].metas.every(m => metaCumprida(m, c, a)) ? f.firme + 1 : 0;
  if (f.firme >= segurar(f)) { const gasto = (c.dia - f.ini) / (f.fim - f.ini); f.estrelas = gasto <= 0.5 ? 3 : gasto <= 0.75 ? 2 : 1; aoAcabarFase(true); }
  else if (c.dia >= f.fim && !f.firme) { f.perdeu = 1; aoAcabarFase(false); }
}
