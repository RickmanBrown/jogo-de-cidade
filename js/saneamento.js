// Energia hora a hora, lixo e esgoto: o que mantém a cidade funcionando por baixo dela.

// ---------- Energia ----------
// Cada fonte tem o seu ritmo: o sol some à noite, o vento muda, o rio enche no verão.
const FONTES = {
  hidro: { nome: 'Água dos rios', cor: '#257de0', limpa: true, tipos: ['hidreletrica', 'pch'] },
  termica: { nome: 'Carvão, gás e bagaço', cor: '#f47230', tipos: ['carvao', 'gas', 'biomassa'] },
  vento: { nome: 'Vento', cor: '#00b894', limpa: true, tipos: ['eolica', 'eolicaMar'] },
  sol: { nome: 'Sol', cor: '#f2a600', limpa: true, tipos: ['solar'] },
  nuclear: { nome: 'Nuclear', cor: '#ee7fac', tipos: ['nuclear'] },
  lixo: { nome: 'Queima de lixo', cor: '#008a17', tipos: ['incinerador'] },
};
const fonteDe = t => Object.keys(FONTES).find(k => FONTES[k].tipos.includes(t));
const ENERGIA_LIVRE = 150;  // até este tamanho a energia é constante, para aprender com calma
const PRECO_COMPRA = 3.2, PRECO_LIGADA = 2.4, PRECO_VENDA = 0.3; // R$ por dia, por unidade
const realismo = c => limitar((c.maiorPop - ENERGIA_LIVRE) / 250, 0, 1);
const RIO_CHEIO = [1.1, 1.15, 0.95, 0.85]; // por estação
const SOL_FRACO = c => c.tempestade > c.dia ? 0.3 : c.chuva > c.dia ? 0.5 : 1;
const pontos = (l, h) => { for (let k = 1; k < l.length; k++) if (h <= l[k][0]) { const [a, b] = l[k - 1], [x, y] = l[k]; return b + (y - b) * (h - a) / (x - a); } return l.at(-1)[1]; };
// Quanto a cidade gasta em cada hora, em relação à média do dia: o pico é na volta para casa
const PEDIDO = [[0, 0.8], [4, 0.66], [6.5, 0.85], [9, 1.02], [12, 1.08], [15, 1.02], [17.5, 1.16], [19.5, 1.32], [21.5, 1.18], [24, 0.8]];
const pedidoNaHora = h => pontos(PEDIDO, h);
const solNaHora = (c, h) => { const fim = 18.4 + estacaoDe(c).tarde; return h < 6 || h > fim ? 0 : 1.7 * Math.sin((h - 6) / (fim - 6) * Math.PI) ** 0.8; };
const ventoEm = (c, dia = c.dia) => limitar(1 + 0.3 * Math.sin(dia / 23 + 1) + 0.18 * Math.sin(dia / 7.3) + (c.tempestade > dia ? 0.4 : 0), 0.4, 1.6);
// Rendimento de uma usina agora: 1 é o valor escrito no cartão dela
function rendimento(c, tipo, h = horaDe(c), dia = c.dia) {
  const f = fonteDe(tipo), r = realismo(c), real = v => 1 + (v - 1) * r;
  if (f === 'sol') return estacaoDe(c).solar * real(solNaHora(c, h) * SOL_FRACO(c));
  if (f === 'vento') { const v = ventoEm(c, dia); return real(tipo === 'eolicaMar' ? 1 + (v - 1) * 0.5 : v); }
  if (f === 'hidro') return real(RIO_CHEIO[numeroEstacao(c)]);
  if (f === 'lixo') return c.queima; // sem lixo para queimar, não há energia
  return 1;
}
// Fecha a conta de cada rede: primeiro as usinas, depois as baterias, por fim a cidade vizinha
function completarEnergia(c, a, pede) {
  const total = a.redes.reduce((s, r) => s + r.guarda, 0), cheia = total ? c.bateria / total : 0, ligada = (a.conta.subestacao || 0) > 0;
  a.guardaLuz = total; a.fluxoBateria = 0; a.compraLuz = a.vendaLuz = 0; a.ligada = ligada;
  a.podeComprar = !c.semLinha && c.maiorPop >= ENERGIA_LIVRE;
  a.redes.forEach((r, k) => {
    const falta = Math.max(0, pede[k] - r.energia), bat = Math.min(falta, r.pot, cheia * r.guarda), resto = falta - bat, sobra = Math.max(0, r.energia - pede[k]);
    a.fluxoBateria -= bat; r.energia += bat;
    if (a.podeComprar && r.usinas) { const limite = pede[k] * (ligada ? 1 : 0.6) + c.linha, q = Math.min(resto, limite); a.compraLuz += q; r.energia += resto > 0 ? q : 0; }
    const carrega = Math.min(sobra, r.pot, (1 - cheia) * r.guarda); a.fluxoBateria += carrega;
    if (a.podeComprar && ligada) a.vendaLuz += sobra - carrega;
  });
}
const contaDeLuz = a => a.vendaLuz * PRECO_VENDA - a.compraLuz * (a.ligada ? PRECO_LIGADA : PRECO_COMPRA);
// Previsão de um dia como hoje, para o gráfico do painel de energia
function previsaoDeEnergia(c, a) {
  const nominal = {}, usinas = []; c.cel.forEach(p => { if (p && TIPOS[p.t].energia && funciona(p)) usinas.push(p); });
  const meia = a.energiaUso / (1 + (pedidoNaHora(horaDe(c)) - 1) * realismo(c)), horas = [];
  for (let h = 0; h <= 24; h++) {
    const q = { pede: meia * (1 + (pedidoNaHora(h) - 1) * realismo(c)) }, dia = c.dia + (h - horaDe(c)) * PASSOS_DIA / 24;
    for (const k in FONTES) q[k] = 0;
    for (const p of usinas) q[fonteDe(p.t)] += TIPOS[p.t].energia * forca(p) * rendimento(c, p.t, Math.min(h, 23.99), dia) * a.fatorLuz;
    horas.push(q);
  }
  for (const k in FONTES) nominal[k] = horas.reduce((s, q) => s + q[k], 0) / horas.length;
  return { horas, media: nominal };
}
const energiaLimpa = a => { let s = 0, l = 0; for (const k in a.porFonte) { s += a.porFonte[k]; if (FONTES[k].limpa) l += a.porFonte[k]; } return s ? l / s * 100 : 0; };

// ---------- Lixo ----------
const LIXO_DESDE = 150, LIXO_POR = { morador: 0.02, com: 0.03, ind: 0.04 }; // toneladas por dia
const PRECO_RECICLADO = 9, SACO_MAX = 6;
const cheioDe = p => Math.min(1, (p.cheio || 0) / (TIPOS[p.t].enche * forca(p)));
const lixoDe = p => p.t === 'res' ? MORADORES[p.n] * LIXO_POR.morador : p.t === 'com' ? VAGAS.com[p.n] * LIXO_POR.com : p.t === 'ind' ? VAGAS.ind[p.n] * LIXO_POR.ind : 0;
const valendo = (c, prazo) => prazo >= 0 && c.dia >= prazo; // -1 = a cidade ainda é pequena
// Quem é atendido pelos caminhões, quanto cabe nos destinos e onde os sacos se acumulam
function analisarLixo(c, a, predios) {
  const l = a.lixo = { gera: 0, recolhe: 0, sobra: 0, recicla: 0, queima: 0, enterra: 0, cabe: { recicla: 0, queima: 0, enterra: 0 }, bases: [], semColeta: 0, vida: 0, sacos: 0 };
  a.coleta = new Float32Array(TAM * TAM); a.recolhido = new Uint8Array(TAM * TAM); a.lixeiras = [];
  const festa = fator(c, 'lixo'); let resta = 0;
  for (const i of predios) {
    const p = c.cel[i], t = TIPOS[p.t], f = forca(p); if (a.rede[i] < 0 || p.fogo) continue;
    if (t.coleta) { l.bases.push(i); atenderMais(a.coleta, i, raioDe(p), 1); }
    if (t.enche) { const livre = Math.max(0, t.enche * f - (p.cheio || 0)); resta += livre; l.cabe.enterra += Math.min(t.recebe * f, livre * 4); }
    if (t.queima) l.cabe.queima += t.queima * f;
    if (t.recicla && a.energia[i] && a.agua[i]) l.cabe.recicla += t.recicla * f;
  }
  const cabe = l.cabe.recicla + l.cabe.queima + l.cabe.enterra;
  for (const i of predios) {
    const p = c.cel[i], v = lixoDe(p) * festa; if (!v) continue;
    l.gera += v; if (!a.coleta[i]) l.semColeta++;
    if (a.coleta[i] && l.recolhe + v <= cabe) { l.recolhe += v; a.recolhido[i] = 1; a.lixeiras.push(i); }
    const s = p.lx || 0; if (s > 1) { l.sacos++; espalhar(a.poluicao, i % TAM, Math.floor(i / TAM), 2, Math.min(5, s * 1.2), true); }
  }
  l.sobra = l.gera - l.recolhe; l.recicla = Math.min(l.recolhe, l.cabe.recicla); l.queima = Math.min(l.recolhe - l.recicla, l.cabe.queima); l.enterra = l.recolhe - l.recicla - l.queima;
  l.vida = l.enterra > 0.01 ? resta / l.enterra : resta ? 99 : 0; // dias até o aterro encher
}

// ---------- Esgoto ----------
const ESGOTO_DESDE = 300;
let margemPronta = null, margemDe = null; // terrenos perto da água sentem o mau cheiro
function margem(c) {
  if (margemDe === c.terreno && margemPronta) return margemPronta;
  const m = new Float32Array(TAM * TAM); for (let i = 0; i < m.length; i++) if (ehAgua(c.terreno[i])) atenderMais(m, i, 2, 1);
  margemDe = c.terreno; return margemPronta = m;
}
function analisarEsgoto(c, a, predios) {
  let trata = 0; for (const i of predios) { const p = c.cel[i], t = TIPOS[p.t]; if (t.trata && a.rede[i] >= 0 && !p.fogo && (t.semLuz || a.energia[i])) trata += t.trata * forca(p); }
  a.esgoto = { gera: a.aguaUso, trata, sujeira: c.sujeira };
  if (c.sujeira > 0.03) { const m = margem(c); for (let i = 0; i < m.length; i++) if (m[i]) a.poluicao[i] += 14 * c.sujeira; }
}
const semTratar = a => a.esgoto.gera > 0 ? Math.max(0, 1 - a.esgoto.trata / a.esgoto.gera) : 0;
const nomeAgua = s => s < 0.1 ? 'Limpa' : s < 0.35 ? 'Turva' : s < 0.65 ? 'Suja' : 'Poluída';

// ---------- A cada passo ----------
function cuidarSaneamento(c, a) {
  // Baterias e conta de luz com a cidade vizinha
  c.bateria = limitar(c.bateria + a.fluxoBateria, 0, a.guardaLuz); c.mediaLuz += (contaDeLuz(a) - c.mediaLuz) / PASSOS_DIA;
  if (a.compraLuz > 0 && !c.avisouLuz) { c.avisouLuz = 1; avisar('As usinas não deram conta e a cidade está comprando energia da vizinha, que custa caro. Abra o painel de energia.', 'perigo'); }
  if (a.semLuz > 3 && c.dia % 60 === 0) avisar(`${a.semLuz} prédios estão sem energia. Construa outra usina ou baterias.`, 'perigo');

  const l = a.lixo, reciclado = l.recicla / PASSOS_DIA; c.queima = l.cabe.queima ? l.queima / l.cabe.queima : 0;
  if (c.maiorPop >= LIXO_DESDE && c.prazoLixo < 0) {
    c.prazoLixo = c.dia + PASSOS_DIA * (c.maiorPop > 800 ? 2 : 1);
    if (!l.bases.length || l.sobra > 0.5) avisar(`A cidade já faz ${Math.max(1, Math.round(l.gera))} toneladas de lixo por dia. Construa um aterro sanitário, na aba Limpeza, antes que os sacos se acumulem.`, 'perigo');
  }
  if (l.enterra > 0) { // o lixo do dia vai enchendo os aterros, um depois do outro
    let q = l.enterra / PASSOS_DIA;
    for (const i of l.bases) { const p = c.cel[i], t = TIPOS[p.t]; if (!t.enche || q <= 0) continue; const antes = cheioDe(p), v = Math.min(q, t.enche * forca(p) - (p.cheio || 0)); if (v <= 0) continue; p.cheio = (p.cheio || 0) + v; q -= v;
      if (antes < 0.8 && cheioDe(p) >= 0.8) avisar('Um aterro sanitário está quase cheio. Aprimore-o, construa outro ou aposte na reciclagem.', 'perigo', i); else if (antes < 1 && cheioDe(p) >= 1) avisar('Um aterro sanitário encheu e não recebe mais lixo.', 'perigo', i); }
  }
  c.reciclado += reciclado;
  if (valendo(c, c.prazoLixo) && c.dia % 6 === 0) c.cel.forEach((p, i) => {
    if (!p || !TIPOS[p.t].zona) return; const s = p.lx || 0;
    const novo = a.recolhido[i] || !p.n ? s - 0.3 : Math.min(SACO_MAX, s + 0.05); if (novo > 0) p.lx = Math.round(novo * 100) / 100; else if (p.lx) delete p.lx;
  });
  if (l.sacos > 4 && c.dia % 90 === 0) avisar(l.bases.length ? `Há lixo acumulado na porta de ${l.sacos} prédios. ${l.semColeta > 4 ? 'Falta coleta em alguns bairros.' : 'Os destinos estão no limite.'}` : 'O lixo está se acumulando nas calçadas. Construa um aterro sanitário.', 'perigo');

  // O rio e o mar demoram uns dois dias para sujar ou para se recuperar
  if (c.maiorPop >= ESGOTO_DESDE && c.prazoEsgoto < 0) {
    c.prazoEsgoto = c.dia + PASSOS_DIA * (c.maiorPop > 800 ? 2 : 1);
    if (semTratar(a) > 0) avisar('O esgoto da cidade vai direto para a água. Construa uma fossa coletiva ou uma estação de tratamento, na aba Limpeza.', 'perigo');
  }
  if (valendo(c, c.prazoEsgoto)) {
    const antes = c.sujeira, alvo = semTratar(a) * limitar(a.esgoto.gera / 450, 0.4, 1); c.sujeira = limitar(antes + (alvo - antes) / (PASSOS_DIA * 0.8), 0, 1);
    if (antes < 0.35 && c.sujeira >= 0.35) avisar('A água está ficando suja: menos banhistas, menos peixe e mais gente doente. Trate o esgoto.', 'perigo');
    else if (antes >= 0.1 && c.sujeira < 0.1) avisar('A água voltou a ficar limpa. Já dá para nadar!', 'bom');
  }
}
