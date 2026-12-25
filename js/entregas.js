// Níveis de tudo que não é zona, caminhões e trens que levam os materiais.

// ---------- Melhorias: praças, usinas, fábricas e serviços vão do nível 1 ao 5 ----------
const NIVEL_OBRA_MAX = 5, SAZONAL = [1, 1.5, 0.9, 0.4]; // praias por estação
const funciona = p => !p.obra || !!p.obra.para; // quem está só crescendo continua aberto
const forca = p => TIPOS[p.t].zona ? 1 : 1 + 0.5 * p.n; // p.n = 0 é o nível 1
const raioDe = p => (TIPOS[p.t].raio || 0) + (TIPOS[p.t].zona ? 0 : p.n);
const manutDe = p => TIPOS[p.t].manut * (TIPOS[p.t].zona ? 1 : 1 + 0.35 * p.n);
const nivelMaximo = p => TIPOS[p.t].zona ? NIVEL_MAX : NIVEL_OBRA_MAX - 1;
const PROXIMA_VIA = { rua: 'avenida', avenida: 'expressa' }, proximaVia = p => PROXIMA_VIA[p.t];
function custoEvoluir(c, i) {
  const p = c.cel[i], t = TIPOS[p.t]; if (t.via) return proximaVia(p) ? custoDe(c, proximaVia(p), i) : 0;
  return t.zona ? custoNivel(p.n + 1) : Math.round(t.custo * (0.6 + 0.25 * (p.n + 1)) / 10) * 10;
}
function materialEvoluir(p) {
  const t = TIPOS[p.t], n = p.n + 1; if (t.via) return {}; if (t.zona) return materialNivel(n);
  const m = {}; for (const [k, v] of Object.entries(t.mat || { madeira: t.custo < 500 ? 2 : 5 })) m[k] = Math.ceil(v * (0.4 + 0.2 * n));
  if (n > 1 && t.custo >= 400) m.tijolo = (m.tijolo || 0) + 2 * n; if (n > 2 && t.custo >= 1000) m.aco = (m.aco || 0) + n;
  return m;
}
function atenderMais(mapa, i, raio, valor) { const x = i % TAM, y = (i - x) / TAM; for (let b = Math.max(0, y - raio); b <= Math.min(TAM - 1, y + raio); b++) for (let a = Math.max(0, x - raio); a <= Math.min(TAM - 1, x + raio); a++) if (Math.hypot(a - x, b - y) <= raio + 0.3) mapa[idx(a, b)] = Math.max(mapa[idx(a, b)], valor); }

// ---------- Caminhos ----------
let ultimaAnalise = null;
function viaPerto(c, i) {
  if (ehVia(c.cel[i])) return i;
  const x = i % TAM, y = (i - x) / TAM; let melhor = 99, via = -1;
  for (let dy = -ALCANCE_RUA; dy <= ALCANCE_RUA; dy++) for (let dx = -ALCANCE_RUA; dx <= ALCANCE_RUA; dx++) {
    const d = Math.abs(dx) + Math.abs(dy); if (d > ALCANCE_RUA || d >= melhor || !dentro(x + dx, y + dy)) continue;
    if (ehVia(c.cel[idx(x + dx, y + dy)])) { melhor = d; via = idx(x + dx, y + dy); }
  }
  return via;
}
// Distâncias a partir de um quadro, andando só por ruas (ou só por trilhos)
function espalharCaminho(c, inicio, serve) {
  const dist = new Int16Array(TAM * TAM).fill(-1), volta = new Int16Array(TAM * TAM).fill(-1), fila = [inicio]; dist[inicio] = 0;
  for (let k = 0; k < fila.length; k++) for (const j of VIZINHOS[fila[k]]) if (dist[j] < 0 && serve(c.cel[j])) { dist[j] = dist[fila[k]] + 1; volta[j] = fila[k]; fila.push(j); }
  return { dist, volta, fila };
}
// Do quadro escolhido de volta até o início da busca
function trajeto(m, i) { if (m.dist[i] < 0) return null; const l = [i]; while (m.volta[i] >= 0) l.push(i = m.volta[i]); return l; }

// ---------- Trens ----------
const VAGAO = 0.74; // distância entre os vagões, em quadros
let linhasProntas = null, chaveLinhas = '';
// Cada trecho de trilho com duas estações ou mais ganha um trem, que vai e volta parando em todas
function linhasDeTrem(c, a) {
  if (a.estacoes.length < 2) return [];
  const chave = a.trilhos.join() + '|' + a.estacoes.map(i => i + '.' + c.cel[i].n).join(); if (chave === chaveLinhas) return linhasProntas;
  const linhas = [], soltas = new Set(a.estacoes), encosto = i => VIZINHOS[i].filter(j => ehTrilho(c.cel[j]));
  for (const e of a.estacoes) {
    if (!soltas.has(e) || !encosto(e).length) continue;
    // Começa pela ponta: a estação mais distante da primeira que aparecer
    let m = espalharCaminho(c, encosto(e)[0], ehTrilho); const longe = i => Math.max(-1, ...encosto(i).map(j => m.dist[j]));
    const juntas = a.estacoes.filter(i => soltas.has(i) && longe(i) >= 0); juntas.forEach(i => soltas.delete(i));
    if (juntas.length < 2) continue;
    const plataforma = i => encosto(i).filter(j => m.dist[j] >= 0).sort((p, q) => m.dist[p] - m.dist[q])[0];
    let atual = juntas.reduce((p, q) => longe(q) > longe(p) ? q : p), rota = null; const paradas = [], falta = juntas.filter(i => i !== atual); let aqui = plataforma(atual);
    rota = [aqui]; paradas.push({ i: atual, s: 0 });
    while (falta.length) {
      m = espalharCaminho(c, aqui, ehTrilho); falta.sort((p, q) => longe(p) - longe(q)); const prox = falta.shift(), ate = plataforma(prox);
      rota.push(...trajeto(m, ate).reverse().slice(1)); paradas.push({ i: prox, s: rota.length - 1 }); aqui = ate;
    }
    if (rota.length < 3) continue;
    const vel = 2.2 + 0.35 * juntas.reduce((s, i) => s + c.cel[i].n, 0) / juntas.length, vagoes = rota.length < 5 ? 2 : rota.length < 9 ? 3 : 5, ponta = Math.min((vagoes - 1) / 2 * VAGAO + 0.3, rota.length / 2 - 0.1), viagens = [];
    for (const q of paradas) q.s = limitar(q.s + 0.5, ponta, rota.length - ponta);
    let t = 0; const ida = [...paradas, ...paradas.slice(1, -1).reverse(), paradas[0]];
    for (let k = 0; k + 1 < ida.length; k++) { t += 3; const dura = Math.max(1, Math.abs(ida[k + 1].s - ida[k].s) / vel); viagens.push({ de: ida[k], ate: ida[k + 1], t0: t, t1: t + dura }); t += dura; }
    linhas.push({ rota, paradas, vagoes, viagens, volta: t });
  }
  chaveLinhas = chave; return linhasProntas = linhas;
}
// Onde está o meio do trem, em quadros desde o começo da rota
function posicaoDoTrem(l, tempo) {
  const t = tempo % l.volta;
  for (const v of l.viagens) if (t < v.t1) { if (t <= v.t0) return v.de.s; const f = (t - v.t0) / (v.t1 - v.t0), d = Math.min(0.25, 1 / (v.t1 - v.t0)), g = f < d ? f * f / (2 * d) : f > 1 - d ? 1 - d - (1 - f) ** 2 / (2 * d) + 0 : f - d / 2; return v.de.s + (v.ate.s - v.de.s) * limitar(g / (1 - d), 0, 1); }
  return l.viagens[0].de.s;
}
// Quando o material sai de uma estação e chega à outra, seguindo o horário do trem
function horarioDoTrem(l, de, ate, pronto) {
  const base = Math.floor(pronto / l.volta) * l.volta; let saiu = 0;
  for (let k = 0; k < 4; k++) for (const v of l.viagens) {
    if (!saiu && v.de.i === de && base + k * l.volta + v.t0 >= pronto) saiu = base + k * l.volta + v.t0;
    if (saiu && v.ate.i === ate && base + k * l.volta + v.t1 > saiu) return [saiu, base + k * l.volta + v.t1];
  }
  return null;
}

// ---------- Entregas ----------
const PASSO_CAMINHAO = 1.6, ENTREGAS_MAX = 60; // quadros por passo, com a rua livre
const lentidao = lotacao => limitar(lotacao * 1.5, 1, 5); // quantas vezes o engarrafamento atrasa
function tempoDeRua(c, cam) { const l = ultimaAnalise && ultimaAnalise.c === c ? ultimaAnalise.a.lotacao : null; return Math.max(1.5, cam.reduce((s, i) => s + (l ? lentidao(l[i]) : 1), 0) / PASSO_CAMINHAO); }
const ORIGEM = { mercadorias: p => p.t === 'com' && p.n > 0 };
const vende = item => ORIGEM[item] || (p => { const f = TIPOS[p.t].faz; return !!f && f[0] === item && funciona(p); });
// Escolhe de onde sai o material e o melhor caminho: só caminhão, ou caminhão, trem e caminhão
function planejar(c, destino, item, m) {
  const agora = c.dia, serve = vende(item), portas = [], guardas = [];
  for (let i = 0; i < c.cel.length; i++) { const p = c.cel[i]; if (!p || i === destino || ehChao(p)) continue; if (serve(p)) portas.push(i); else if (p.t === 'armazem' && funciona(p)) guardas.push(i); }
  const lista = portas.length ? portas : guardas; let melhor = null;
  for (const i of lista) { const v = viaPerto(c, i); if (v >= 0 && m.dist[v] >= 0 && (!melhor || m.dist[v] < m.dist[melhor.v])) melhor = { i, v }; }
  // Sem fábrica ligada pela rua, o material comprado chega pela ponta da cidade
  let porRua = melhor ? trajeto(m, melhor.v) : null; const origem = melhor ? melhor.i : -1;
  const linhas = ultimaAnalise && ultimaAnalise.c === c ? ultimaAnalise.a.linhas : [];
  let plano = porRua && porRua.length ? { origem, pernas: [{ modo: 'caminhao', cam: porRua, ini: agora, fim: agora + tempoDeRua(c, porRua) }] } : null;
  if (linhas.length && lista.length && (!porRua || porRua.length > 9)) {
    const fonte = melhor ? melhor.i : lista[0], vf = viaPerto(c, fonte);
    if (vf >= 0) {
      const mf = espalharCaminho(c, vf, ehVia);
      for (const l of linhas) {
        let A = null, B = null;
        for (const q of l.paradas) { const v = viaPerto(c, q.i); if (v < 0) continue; if (mf.dist[v] >= 0 && (!A || mf.dist[v] < mf.dist[A.v])) A = { i: q.i, v }; if (m.dist[v] >= 0 && (!B || m.dist[v] < m.dist[B.v])) B = { i: q.i, v }; }
        if (!A || !B || A.i === B.i) continue;
        const ida = trajeto(mf, A.v).reverse(), fim = trajeto(m, B.v), t1 = agora + tempoDeRua(c, ida), h = horarioDoTrem(l, A.i, B.i, t1); if (!h) continue;
        const chega = h[1] + tempoDeRua(c, fim);
        if (!plano || chega < plano.pernas.at(-1).fim + 6) plano = { origem: fonte, pernas: [{ modo: 'caminhao', cam: ida, ini: agora, fim: t1 }, { modo: 'trem', linha: l.rota[0], ini: h[0], fim: h[1] }, { modo: 'caminhao', cam: fim, ini: h[1], fim: chega }] };
      }
    }
  }
  if (!plano) { const ponta = m.fila[Math.min(m.fila.length - 1, 40)]; porRua = trajeto(m, ponta); plano = { origem: -1, pernas: [{ modo: 'caminhao', cam: porRua, ini: agora, fim: agora + tempoDeRua(c, porRua) }] }; }
  return plano;
}
// A obra só começa quando o último caminhão chega. Sem rua por perto, o material vem no braço (ou de barco).
function esperarEntrega(c, destino, mat, obra, maximo) {
  const itens = Object.entries(mat || {}).sort((p, q) => q[1] - p[1]).slice(0, maximo), via = itens.length ? viaPerto(c, destino) : -1;
  if (via < 0) return obra;
  const m = espalharCaminho(c, via, ehVia); let chega = c.dia, porTrem = false;
  for (const [item, qtd] of itens) {
    const plano = planejar(c, destino, item, m); let fim = plano.pernas.at(-1).fim;
    if (fim > c.dia + PASSOS_DIA) continue; // nada demora mais que um dia
    chega = Math.max(chega, fim); porTrem ||= plano.pernas.length > 1;
    if (c.entregas.length < ENTREGAS_MAX) c.entregas.push({ i: destino, item, qtd, obra: 1, ...plano });
  }
  const espera = Math.ceil(chega) - c.dia; obra.ini += espera; obra.fim += espera; if (porTrem) obra.trem = 1;
  return obra;
}
const esperando = (c, p) => !!p.obra && c.dia < p.obra.ini;
// Caminhões do dia a dia: da mina à metalúrgica, da fazenda à fábrica, das fábricas às lojas
function cuidarEntregas(c, a) {
  c.entregas = c.entregas.filter(e => e.pernas.at(-1).fim + 2 > c.dia && (!e.obra || (c.cel[e.i] && c.cel[e.i].obra)));
  if (!a.produtores.length || c.entregas.length > 24 || Math.random() > Math.min(0.3, 0.05 + a.produtores.length * 0.02)) return;
  const de = a.produtores[Math.floor(Math.random() * a.produtores.length)], item = TIPOS[c.cel[de].t].faz[0], usam = [];
  c.cel.forEach((p, i) => { if (p && i !== de && funciona(p) && !ehChao(p) && ((TIPOS[p.t].usa && TIPOS[p.t].usa[item]) || p.t === 'armazem' || p.t === 'portoCarga' || (p.t === 'com' && p.n && ['alimentos', 'peixe', 'moveis', 'leite'].includes(item)))) usam.push(i); });
  if (!usam.length) return;
  const para = usam[Math.floor(Math.random() * usam.length)], via = viaPerto(c, para); if (via < 0) return;
  const plano = planejar(c, para, item, espalharCaminho(c, via, ehVia)); if (plano.origem >= 0 && plano.pernas.at(-1).fim < c.dia + PASSOS_DIA) c.entregas.push({ i: para, item, qtd: 0, ...plano });
}
