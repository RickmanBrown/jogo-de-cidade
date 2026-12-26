// Regras do jogo. Nada aqui desenha na tela: só altera o estado da cidade.

const GRAMA = 0, AGUA = 1, ARVORE = 2, MAR = 3;
const ehAgua = t => t === AGUA || t === MAR;
const idx = (x, y) => y * TAM + x;
const dentro = (x, y) => x >= 0 && y >= 0 && x < TAM && y < TAM;
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const ehVia = p => !!p && TIPOS[p.t].via > 0; // rua, avenida ou via expressa
const ehTrilho = p => !!p && (p.t === 'trilho' || !!p.tr); // tr = trilho cruzando uma rua
const ehChao = p => ehVia(p) || (!!p && p.t === 'trilho'); // peças rentes ao chão, que não são prédios
const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// Vizinhos de cada terreno, calculados uma vez só
const VIZINHOS = Array.from({ length: TAM * TAM }, (_, i) => {
  const x = i % TAM, y = (i - x) / TAM;
  return LADOS.filter(([dx, dy]) => dentro(x + dx, y + dy)).map(([dx, dy]) => idx(x + dx, y + dy));
});

// avisar(texto, tipo, indice) é trocada pela interface para mostrar as mensagens.
let avisar = () => {};
// Chamada quando um prédio surge ou cresce sozinho; a interface mostra a obra e toca o som.
let aoCrescer = () => {};

function novaCidade(nome) {
  const T = 40, terreno = new Array(T * T).fill(GRAMA); // o miolo; o resto do mapa nasce em volta dele
  // Bosques: manchas em volta de pontos sorteados
  for (let k = 0; k < 16; k++) {
    const cx = Math.random() * T, cy = Math.random() * T, r = 1.5 + Math.random() * 3;
    if (Math.hypot(cx - T / 2, cy - T / 2) < 7) continue; // deixa o centro livre
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if (Math.hypot(x - cx, y - cy) < r && Math.random() < 0.75) terreno[y * T + x] = ARVORE;
    }
  }
  // Rio sinuoso atravessando o mapa
  const base = T * (Math.random() < 0.5 ? 0.24 : 0.74), fase = Math.random() * 6;
  for (let y = 0; y < T; y++) {
    const c = base + Math.sin(y / 6 + fase) * 2.6 + Math.sin(y / 2.7 + fase) * 0.7;
    for (let x = 0; x < T; x++) if (Math.abs(x - c) < 1.7) terreno[y * T + x] = AGUA;
  }
  return atualizarSalvo({
    versao: 1, modelos: 2, passosDia: PASSOS_DIA, nome, terreno: ampliarTerreno(terreno, true), cel: new Array(TAM * TAM).fill(null),
    dinheiro: DINHEIRO_INICIAL, dia: 0, impostos: { res: 9, com: 9, ind: 9 },
    marco: 0, maiorPop: 0, parcelas: 0, falida: false,
  });
}

// Completa cidades salvas por versões anteriores do jogo.
function atualizarSalvo(c) {
  if (!c.modelos) { c.modelos = 1; c.cel.forEach((p, i) => { if (p) p.v = (i * 7 + (i >> 5)) % 6; }); }
  if (c.modelos < 2) { c.modelos = 2; c.cel.forEach((p, i) => { if (p && p.t === 'res') p.v = (i * 7 + (i >> 5) * 5) % COMBINACOES; }); }
  // O dia ficou mais longo: a hora e a data continuam as mesmas, e os prazos guardam o tempo que faltava.
  const antes = c.passosDia || 30;
  if (antes !== PASSOS_DIA) {
    const muda = c.dia * PASSOS_DIA / antes - c.dia, itens = [c, ...(c.missoes || []), ...(c.efeitos || [])];
    for (const o of itens) for (const k of ['ate', 'chuva', 'proxMissao', 'proxEvento']) if (o[k]) o[k] = Math.round(o[k] + muda);
    c.dia = Math.round(c.dia + muda); c.passosDia = PASSOS_DIA;
  }
  if (c.cel.length < TAM * TAM) ampliarCidade(c);
  c.regioes ??= Array.from({ length: 16 }, (_, r) => [5, 6, 9, 10].includes(r)); c.estoque ??= { ...ESTOQUE_INICIAL };
  c.entregas ??= []; c.chamados ??= []; c.atendidos ??= 0; c.tempestade ??= 0; c.alagadas ??= []; c.apagao ??= null; c.humor ??= 0; c.efeitos ??= [];
  // Quem já tinha usinas solares antes de existir noite ganha uma linha extra com a cidade vizinha
  c.linha ??= Math.round(c.cel.reduce((s, p) => s + (p && p.t === 'solar' ? TIPOS.solar.energia * (1 + 0.5 * p.n) : 0), 0));
  c.bateria ??= 0; c.mediaLuz ??= 0; c.queima ??= 0; c.prazoLixo ??= -1; c.prazoEsgoto ??= -1; c.sujeira ??= 0; c.reciclado ??= 0; c.jogo ??= null; c.time ??= [0, 0, 0]; c.festa ??= null; c.festaFeita ??= 0;
  c.missoes ??= []; c.feitas ??= 0; c.evento ??= null; c.chuva ??= 0;
  c.proxMissao ??= c.dia + 5; c.proxEvento ??= c.dia + 40;
  return c;
}

// O jogo começa às 8 da manhã; as contas entram a cada 6 horas.
const COMECO = PASSOS_DIA / 3;
const horaDe = (c, fracao = 0) => ((c.dia + COMECO + fracao) / PASSOS_DIA * 24) % 24;
const diaDe = c => Math.floor((c.dia + COMECO) / PASSOS_DIA) + 1;

const numeroEstacao = c => Math.floor((diaDe(c) - 1) / DIAS_ESTACAO) % 4;
const estacaoDe = c => ESTACOES[numeroEstacao(c)];

// Efeitos passageiros dos acontecimentos: { tipo, valor, ate }
const fator = (c, tipo) => (c.efeitos || []).reduce((s, e) => e.tipo === tipo ? s * e.valor : s, 1);
const bonus = (c, tipo) => (c.efeitos || []).reduce((s, e) => e.tipo === tipo ? s + e.valor : s, 0);

// ---------- Construção ----------

function custoDe(c, tipo, i) {
  return ehAgua(c.terreno[i]) && TIPOS[tipo].ponte ? TIPOS[tipo].ponte : TIPOS[tipo].custo;
}
const liberado = (c, tipo) => c.maiorPop >= (TIPOS[tipo].libera || 0);
// Hospital, delegacia e bombeiros podem ser comprados desde o começo, mas os moradores só passam a cobrar depois
const COBRAM = { policia: 100, bombeiros: 100, hospital: 300 };
const faltaFaz = (c, tipo) => liberado(c, tipo) && c.maiorPop >= (COBRAM[tipo] || 0);

// Devolve null se pode construir, ou o motivo de não poder.
function impedimento(c, tipo, x, y) {
  if (!dentro(x, y)) return 'Fora do mapa';
  const i = idx(x, y), t = TIPOS[tipo];
  if (!liberada(c, i)) return 'Compre este terreno primeiro: toque nele com a ferramenta Ver';
  const p = c.cel[i], cruza = p && ((t.trilho && ehVia(p) && !p.tr) || (t.via && p.t === 'trilho')), alarga = t.via && ehVia(p) && t.via > TIPOS[p.t].via;
  if (p && !alarga && !cruza) return 'Terreno ocupado';
  if (t.aterra) return c.terreno[i] !== MAR ? 'O aterro só funciona no mar' : c.dinheiro < t.custo ? 'Dinheiro insuficiente' : null;
  if (t.noMar && c.terreno[i] !== MAR) return 'Só pode ficar dentro do mar';
  if (ehAgua(c.terreno[i]) && !t.ponte && !t.noMar && !t.naAgua) return 'Não dá para construir na água';
  const lugar = lugarErrado(c, t, i); if (lugar) return lugar;
  if (!liberado(c, tipo)) return `Precisa de ${t.libera} moradores`;
  if (t.unico && c.cel.some(p => p && p.t === tipo)) return 'Só pode haver um na cidade';
  if (t.beiraAgua && !LADOS.some(([a, b]) => dentro(x + a, y + b) && c.terreno[idx(x + a, y + b)] === AGUA)) return 'Precisa encostar no rio';
  if (t.beiraMar && !VIZINHOS[i].some(j => c.terreno[j] === MAR)) return 'Precisa encostar no mar';
  const falta = t.mat && faltando(c, t.mat); if (falta) return 'Falta material: ' + listaMaterial(falta) + '. Produza ou compre no Estoque';
  return null;
}

// Praias e píeres precisam de água por perto
function lugarErrado(c, t, i) {
  if (t.naAgua) return !ehAgua(c.terreno[i]) ? 'Só pode ficar sobre a água' : VIZINHOS[i].some(j => !ehAgua(c.terreno[j]) || (c.cel[j] && c.cel[j].t === 'pier')) ? null : 'Precisa começar encostado na terra';
  if (!t.pertoAgua) return null;
  const x = i % TAM, y = (i - x) / TAM, r = t.pertoAgua;
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.abs(a) + Math.abs(b) <= r && dentro(x + a, y + b) && ehAgua(c.terreno[idx(x + a, y + b)])) return null;
  return `Precisa ficar a até ${r} quadros da água`;
}

// Constrói numa lista de índices. Devolve { feitos, gasto, motivo }.
function construir(c, tipo, lista) {
  if (TIPOS[tipo].aterra) return aterrar(c, lista);
  let feitos = 0, gasto = 0, motivo = null; const mat = TIPOS[tipo].mat || {};
  for (const i of lista) {
    const erro = impedimento(c, tipo, i % TAM, Math.floor(i / TAM));
    if (erro) { motivo = erro; continue; }
    const custo = custoDe(c, tipo, i);
    if (c.dinheiro < custo) { motivo = 'Dinheiro insuficiente'; break; }
    c.dinheiro -= custo; gasto += custo; feitos++;
    if (c.terreno[i] === ARVORE) { c.terreno[i] = GRAMA; naturezaPronta = null; }
    gastarMaterial(c, mat);
    const antes = c.cel[i], t = TIPOS[tipo];
    if (t.trilho && antes) { c.cel[i] = { ...antes, tr: 1 }; continue; } // o trilho cruza a rua
    c.cel[i] = { t: tipo, n: 0, v: modeloNovo(i), fogo: 0, ...(t.via && ehTrilho(antes) ? { tr: 1 } : {}) };
    if (!t.via && !t.zona && !t.trilho) c.cel[i].obra = esperarEntrega(c, i, mat, novaObra(c, passosDaObra(tipo)), 3);
  }
  return { feitos, gasto, motivo, mat: feitos ? mat : {} };
}
// Aterro: avança a partir da terra, quadro por quadro
function aterrar(c, lista) {
  const t = TIPOS.aterro; let feitos = 0, gasto = 0, motivo = null, resta = lista.filter(i => c.terreno[i] === MAR && !c.cel[i] && liberada(c, i)), andou = true;
  if (!resta.length) motivo = 'O aterro só funciona no mar, em terreno seu';
  while (andou && resta.length && !motivo) {
    andou = false;
    for (const i of resta) if (VIZINHOS[i].some(j => !ehAgua(c.terreno[j]))) { if (c.dinheiro < t.custo) { motivo = 'Dinheiro insuficiente'; break; } c.dinheiro -= t.custo; gasto += t.custo; feitos++; c.terreno[i] = GRAMA; andou = true; }
    resta = resta.filter(i => c.terreno[i] === MAR);
  }
  if (feitos) naturezaPronta = null; else motivo ||= 'O aterro precisa começar encostado na terra';
  return { feitos, gasto, motivo };
}

const custoDemolir = (c, i) => (!liberada(c, i) ? 0 : c.cel[i] ? 5 : c.terreno[i] === ARVORE ? 2 : 0);

function demolir(c, lista) {
  let feitos = 0, gasto = 0, motivo = null;
  for (const i of lista) {
    const custo = custoDemolir(c, i);
    if (!custo) continue;
    // Com a cidade no vermelho ainda se pode demolir, para cortar gastos.
    c.dinheiro -= custo; gasto += custo; feitos++;
    if (c.cel[i]) c.cel[i] = null; else { c.terreno[i] = GRAMA; naturezaPronta = null; }
  }
  return { feitos, gasto, motivo };
}

// Mudar de lugar leva o prédio inteiro, com seus moradores e seu nível.
const custoMover = (c, i) => {
  const p = c.cel[i]; if (!p) return 0;
  return Math.max(20, Math.round((TIPOS[p.t].zona ? 20 + 12 * p.n ** 2 : TIPOS[p.t].custo * PARTE_MUDANCA) / 10) * 10);
};
function impedimentoMover(c, de, para) {
  const p = c.cel[de];
  if (!p || ehChao(p)) return 'Ruas e trilhos não mudam de lugar';
  if (p.fogo) return 'Apague o incêndio antes';
  if (p.obra) return 'Espere a obra terminar';
  if (!liberada(c, para)) return 'Compre este terreno primeiro';
  const x = para % TAM, y = Math.floor(para / TAM);
  if (para === de) return 'O prédio já está aqui';
  if (c.cel[para]) return 'Terreno ocupado';
  const lugar = lugarErrado(c, TIPOS[p.t], para); if (lugar) return lugar;
  if (TIPOS[p.t].naAgua) return null;
  if (TIPOS[p.t].noMar ? c.terreno[para] !== MAR : ehAgua(c.terreno[para])) return TIPOS[p.t].noMar ? 'Só pode ficar dentro do mar' : 'Não dá para construir na água';
  if (TIPOS[p.t].beiraMar && !VIZINHOS[para].some(j => c.terreno[j] === MAR)) return 'Precisa encostar no mar';
  if (TIPOS[p.t].beiraAgua && !VIZINHOS[idx(x, y)].some(j => c.terreno[j] === AGUA)) return 'Precisa encostar no rio';
  return null;
}
function mover(c, de, para) {
  const motivo = impedimentoMover(c, de, para), custo = custoMover(c, de);
  if (motivo) return { feitos: 0, gasto: 0, motivo };
  if (c.dinheiro < custo) return { feitos: 0, gasto: 0, motivo: 'Dinheiro insuficiente' };
  c.dinheiro -= custo; c.cel[para] = c.cel[de]; c.cel[de] = null;
  if (c.terreno[para] === ARVORE) { c.terreno[para] = GRAMA; naturezaPronta = null; }
  return { feitos: 1, gasto: custo, motivo: null };
}

// ---------- Análise: tudo que se deduz do mapa ----------

function espalhar(mapa, x, y, raio, valor, somar) {
  for (let b = Math.max(0, y - raio); b <= Math.min(TAM - 1, y + raio); b++) {
    for (let a = Math.max(0, x - raio); a <= Math.min(TAM - 1, x + raio); a++) {
      const d = Math.hypot(a - x, b - y);
      if (d > raio + 0.3) continue;
      const v = valor * (1 - (d / (raio + 1)) * (somar ? 1 : 0.5)), i = idx(a, b);
      mapa[i] = somar ? mapa[i] + v : Math.max(mapa[i], v);
    }
  }
}

// Transporte: em cada quadro vale a melhor opção ao alcance
function atender(mapa, x, y, raio, valor) {
  for (let b = Math.max(0, y - raio); b <= Math.min(TAM - 1, y + raio); b++) for (let a = Math.max(0, x - raio); a <= Math.min(TAM - 1, x + raio); a++) {
    if (Math.hypot(a - x, b - y) <= raio + 0.3) mapa[idx(a, b)] = Math.min(mapa[idx(a, b)], valor);
  }
}

// Bônus de rio e árvores por perto. Só é refeito quando o terreno muda.
let naturezaPronta = null, naturezaDe = null;
function natureza(c) {
  if (naturezaPronta && naturezaDe === c.terreno) return naturezaPronta;
  const n = new Float32Array(TAM * TAM);
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) {
    let soma = 0;
    for (let b = Math.max(0, y - 2); b <= Math.min(TAM - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(TAM - 1, x + 2); a++) {
      const t = c.terreno[idx(a, b)];
      if (ehAgua(t)) soma += 1.2; else if (t === ARVORE) soma += 0.8;
    }
    n[idx(x, y)] = Math.min(8, soma);
  }
  naturezaDe = c.terreno;
  return naturezaPronta = n;
}

function analisar(c) {
  const N = TAM * TAM, novo = () => new Float32Array(N);
  const a = {
    rede: new Int16Array(N).fill(-1), redes: [],
    energia: new Uint8Array(N), agua: new Uint8Array(N),
    cob: { praca: novo(), escola: novo(), policia: novo(), bombeiros: novo(), hospital: novo() },
    via: new Int16Array(N).fill(-1), onibus: novo().fill(1), // onibus = parte das viagens feita de carro
    fluxo: novo(), lotacao: novo(), atraso: novo(), semCaminho: new Uint8Array(N), transito: 0,
    poluicao: novo(), valor: novo(), feliz: novo(),
    pop: 0, vagasCom: 0, vagasInd: 0, felicidade: 50,
    energiaTotal: 0, energiaUso: 0, aguaTotal: 0, aguaUso: 0, alegria: 0, turismo: 0, exporta: 0, produtores: [], obras: 0, conta: {}, gastos: {}, porFonte: {}, arenas: [], semLuz: 0, trilhos: [], estacoes: [], linhas: [], comida: c.estoque.alimentos + c.estoque.peixe > 0.5,
  };

  // 1. Ruas conectadas formam uma rede
  for (let s = 0; s < N; s++) {
    if (!ehVia(c.cel[s]) || a.rede[s] >= 0) continue;
    const id = a.redes.length, pilha = [s];
    a.redes.push({ energia: 0, agua: 0, usoE: 0, usoA: 0, tam: 0, usinas: 0, guarda: 0, pot: 0 });
    a.rede[s] = id;
    while (pilha.length) {
      const i = pilha.pop(), x = i % TAM, y = (i - x) / TAM; a.redes[id].tam++;
      for (const [dx, dy] of LADOS) {
        if (!dentro(x + dx, y + dy)) continue;
        const j = idx(x + dx, y + dy);
        if (ehVia(c.cel[j]) && a.rede[j] < 0) { a.rede[j] = id; pilha.push(j); }
      }
    }
  }
  // 2. Cada prédio usa a rede da rua mais próxima
  const predios = [], estacao = estacaoDe(c), maior = a.redes.reduce((m, r, k) => m < 0 || r.tam > a.redes[m].tam ? k : m, -1);
  for (let i = 0; i < N; i++) {
    const p = c.cel[i];
    if (!p) continue;
    if (p.obra) { a.obras++; if (!funciona(p)) continue; } // em obras ainda não funciona nem gasta
    a.conta[p.t] = (a.conta[p.t] || 0) + 1;
    const gasto = manutDe(p); if (gasto) a.gastos[TIPOS[p.t].grupo] = (a.gastos[TIPOS[p.t].grupo] || 0) + gasto;
    if (ehTrilho(p)) { a.trilhos.push(i); if (p.tr) a.gastos.Vias += TIPOS.trilho.manut; }
    if (ehChao(p)) continue;
    if (p.t === 'estacaoTrem') a.estacoes.push(i);
    const x = i % TAM, y = (i - x) / TAM;
    let melhor = 99;
    for (let dy = -ALCANCE_RUA; dy <= ALCANCE_RUA; dy++) for (let dx = -ALCANCE_RUA; dx <= ALCANCE_RUA; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d > ALCANCE_RUA || d >= melhor || !dentro(x + dx, y + dy)) continue;
      const j = idx(x + dx, y + dy);
      if (ehVia(c.cel[j])) { melhor = d; a.rede[i] = a.rede[j]; a.via[i] = j; }
    }
    if (TIPOS[p.t].noMar && maior >= 0) a.rede[i] = maior; // cabo submarino
    predios.push(i);
    const t = TIPOS[p.t], r = a.redes[a.rede[i]];
    const gera = t.energia ? t.energia * rendimento(c, p.t) * forca(p) : 0, fonte = (t.agua || 0) * forca(p) * (t.beiraAgua ? 1 - 0.35 * c.sujeira : 1);
    if (r) { r.energia += gera; r.agua += fonte; if (t.energia) r.usinas++; if (t.guardaLuz) { r.guarda += t.guardaLuz * forca(p); r.pot += t.potLuz * forca(p); } }
    if (gera) { const k = fonteDe(p.t); a.porFonte[k] = (a.porFonte[k] || 0) + gera; }
    if (ESTADIOS[p.t] && r) a.arenas.push(i);
    a.energiaTotal += gera; a.aguaTotal += fonte;
  }
  const fe = fator(c, 'energia'), fa = fator(c, 'agua');
  for (const r of a.redes) { r.energia *= fe; r.agua *= fa; }
  a.energiaTotal *= fe; a.aguaTotal *= fa; a.fatorLuz = fe;
  // O consumo de energia muda com a hora; a água, não
  const hora = estacao.consumo * (1 + (pedidoNaHora(horaDe(c)) - 1) * realismo(c)), pede = new Float32Array(a.redes.length), usoDe = p => TIPOS[p.t].zona ? CONSUMO[p.t][p.n] : TIPOS[p.t].energia || TIPOS[p.t].agua || TIPOS[p.t].semRede ? 0 : 3;
  for (const i of predios) if (a.rede[i] >= 0) pede[a.rede[i]] += usoDe(c.cel[i]) * hora;
  completarEnergia(c, a, pede);
  // 3. Distribui energia e água; quem passa da capacidade fica sem
  for (const i of predios) {
    const p = c.cel[i], t = TIPOS[p.t], r = a.redes[a.rede[i]];
    // Terreno vazio pede um pouquinho, para só brotar prédio onde há sobra.
    const uso = usoDe(p), usoE = uso * hora;
    a.energiaUso += usoE; a.aguaUso += uso;
    if (!r) continue;
    r.usoE += usoE; r.usoA += uso;
    const folga = t.zona && p.n === 0 ? 4 : 0;
    a.energia[i] = r.energia > 0 && r.usoE + folga <= r.energia + 0.01 ? 1 : 0; if (uso && !a.energia[i] && !(t.zona && !p.n)) a.semLuz++;
    a.agua[i] = r.agua > 0 && r.usoA + folga <= r.agua ? 1 : 0;
  }
  analisarTempo(c, a, predios);
  // 4. Serviços e poluição
  a.linhas = linhasDeTrem(c, a); const comTrem = new Set(a.linhas.flatMap(l => l.paradas.map(q => q.i))), cuidadas = novo(), verao = SAZONAL[numeroEstacao(c)];
  for (const i of predios) { const p = c.cel[i], t = TIPOS[p.t]; if (t.seguro) atenderMais(cuidadas, i, raioDe(p), t.seguro * forca(p)); }
  for (const i of predios) {
    const p = c.cel[i], t = TIPOS[p.t], x = i % TAM, y = (i - x) / TAM;
    if (!t.zona && !t.energia && !t.agua && !p.fogo && (t.semRede || (a.energia[i] && a.agua[i]))) {
      const f = forca(p), raio = raioDe(p), epoca = t.sazonal ? verao : 1;
      if (t.transporte && a.rede[i] >= 0 && (p.t !== 'estacaoTrem' || comTrem.has(i))) atender(a.onibus, x, y, raio, t.transporte);
      if (t.cob) espalhar(a.cob[t.cob], x, y, raio, 1 + 0.08 * p.n, false);
      if (t.limpa) espalhar(a.poluicao, x, y, raio, -t.limpa * f, true);
      a.alegria += (t.alegra || 0) * f * epoca; a.turismo += (t.turismo || 0) * f * epoca * (t.grupo === 'Praia' ? 1 + cuidadas[i] : 1) * (t.pertoAgua || t.beiraMar || t.naAgua ? 1 - 0.8 * c.sujeira : 1); a.exporta += (t.exporta || 0) * f; if (t.faz) a.produtores.push(i);
    }
    const polui = Array.isArray(t.polui) ? t.polui[p.n] : (t.polui || 0) * (1 + 0.2 * p.n);
    if (polui) espalhar(a.poluicao, x, y, 5, polui, true);
  }
  a.alegria = Math.min(26, a.alegria);
  analisarLixo(c, a, predios); analisarEsgoto(c, a, predios);
  // 5. Valor do terreno
  const verde = natureza(c);
  for (let i = 0; i < N; i++) {
    a.poluicao[i] = limitar(a.poluicao[i], 0, 100);
    a.valor[i] = limitar(32 + verde[i] + a.cob.praca[i] * 16 + a.cob.escola[i] * 14
      + a.cob.policia[i] * 9 + a.cob.hospital[i] * 12 + a.cob.bombeiros[i] * 6
      + a.alegria * 0.5 - a.poluicao[i] * 0.8, 0, 100);
  }
  // 6. População e empregos
  for (const i of predios) {
    const p = c.cel[i];
    if (p.t === 'res') a.pop += MORADORES[p.n];
    if (p.t === 'com') a.vagasCom += VAGAS.com[p.n];
    if (p.t === 'ind') a.vagasInd += VAGAS.ind[p.n];
    a.vagasInd += Math.round((TIPOS[p.t].vagas || 0) * forca(p));
  }
  a.trabalhadores = Math.round(a.pop * 0.6);
  a.vagas = a.vagasCom + a.vagasInd;
  a.empregados = Math.min(a.trabalhadores, a.vagas);
  a.desemprego = a.trabalhadores ? 1 - a.empregados / a.trabalhadores : 0;
  calcularTransito(c, a, predios);

  // 7. Felicidade de cada casa. Serviços só fazem falta depois de liberados.
  let soma = 0;
  const servico = (tipo, i, peso) => a.cob[tipo][i] > 0 ? peso : faltaFaz(c, tipo) && c.maiorPop > 150 ? -peso * 0.6 : 0;
  for (const i of predios) {
    const p = c.cel[i];
    if (p.t !== 'res') continue;
    a.feliz[i] = limitar(60 + (c.humor || 0) + estacao.humor + servico('praca', i, 8) + servico('escola', i, 9) + servico('policia', i, 8)
      + servico('hospital', i, 9) + servico('bombeiros', i, 4) + a.alegria + (a.comida ? 6 : 0)
      - a.poluicao[i] * 0.9 - (c.impostos.res - 9) * 3 - Math.max(0, a.desemprego - 0.08) * 60
      - 7 * c.sujeira - limitar(((p.lx || 0) - 0.5) * 5, 0, 16) - (a.molhado[i] ? 10 : 0) - (a.semCaminho[i] ? 10 : limitar((a.atraso[i] - 0.8) * 18, 0, 22))
      - (a.energia[i] ? 0 : a.escuro[i] ? 12 : 30) - (a.agua[i] ? 0 : 30), 0, 100);
    soma += a.feliz[i] * MORADORES[p.n];
  }
  a.felicidade = a.pop ? soma / a.pop : 60;

  // 8. Demanda por zona, de -1 a 1
  const sobra = a.vagas - a.trabalhadores;
  a.demanda = {
    res: limitar((30 + sobra) / (25 + a.trabalhadores * 0.2) + (a.felicidade - 55) / 35 - (c.impostos.res - 9) * 0.06 + bonus(c, 'res'), -1, 1),
    com: limitar((a.pop * 0.26 + 3 - a.vagasCom) / (12 + a.pop * 0.05) - (c.impostos.com - 9) * 0.09 + bonus(c, 'com'), -1, 1),
    ind: limitar((a.pop * 0.42 + 14 - a.vagasInd) / (16 + a.pop * 0.07) - (c.impostos.ind - 9) * 0.09 + bonus(c, 'ind'), -1, 1),
  };
  a.orcamento = orcamento(c, a);
  ultimaAnalise = { c, a };
  return a;
}

// Cada trabalhador vai de casa ao emprego mais próximo, dividindo-se entre os caminhos mais curtos.
function calcularTransito(c, a, predios) {
  if (!a.vagas || !a.pop) return;
  const vizinhas = i => VIZINHOS[i].filter(j => ehVia(c.cel[j]));
  const casas = predios.filter(i => c.cel[i].t === 'res' && c.cel[i].n > 0);
  const empregados = a.empregados / a.trabalhadores, rotas = [];
  for (const destino of ['com', 'ind']) {
    const parte = (destino === 'com' ? a.vagasCom : a.vagasInd) / a.vagas;
    if (!parte) continue;
    // Distância de cada rua até o emprego mais próximo
    const dist = new Int16Array(TAM * TAM).fill(-1), fila = [], seguintes = new Map();
    for (const i of predios) {
      const p = c.cel[i], v = a.via[i];
      if (((p.t === destino && p.n > 0) || (destino === 'ind' && TIPOS[p.t].vagas)) && v >= 0 && dist[v] < 0) { dist[v] = 0; fila.push(v); }
    }
    for (let k = 0; k < fila.length; k++) {
      const perto = vizinhas(fila[k]);
      for (const j of perto) if (dist[j] < 0) { dist[j] = dist[fila[k]] + 1; fila.push(j); }
      seguintes.set(fila[k], perto.filter(j => dist[j] === dist[fila[k]] - 1));
    }
    // Do mais longe para o mais perto, cada rua passa o movimento adiante
    const carga = new Float32Array(TAM * TAM);
    for (const i of casas) {
      const v = a.via[i];
      if (v < 0 || dist[v] < 0) continue;
      carga[v] += MORADORES[c.cel[i].n] * 0.6 * empregados * parte * a.onibus[i];
    }
    for (let k = fila.length - 1; k >= 0; k--) {
      const i = fila[k], s = seguintes.get(i);
      a.fluxo[i] += carga[i];
      for (const j of s) carga[j] += carga[i] / s.length;
    }
    rotas.push({ parte, dist, fila, seguintes });
  }
  jogoNoTransito(c, a);
  for (let i = 0; i < a.fluxo.length; i++) if (a.fluxo[i]) a.lotacao[i] = a.fluxo[i] / TIPOS[c.cel[i].t].via * (1 + 2.5 * a.alagado[i]) + 0.9 * a.alagado[i]; // rua alagada quase para
  // O atraso de uma casa é o pior trecho do caminho dela
  const alcancada = new Float32Array(TAM * TAM);
  for (const { parte, dist, fila, seguintes } of rotas) {
    const pior = new Float32Array(TAM * TAM);
    for (const i of fila) {
      const s = seguintes.get(i);
      pior[i] = Math.max(a.lotacao[i], s.length ? s.reduce((t, j) => t + pior[j], 0) / s.length : 0);
    }
    for (const i of casas) if (a.via[i] >= 0 && dist[a.via[i]] >= 0) { a.atraso[i] += pior[a.via[i]] * parte; alcancada[i] += parte; }
  }
  let soma = 0, gente = 0;
  for (const i of casas) {
    if (!alcancada[i]) { a.semCaminho[i] = 1; continue; }
    a.atraso[i] /= alcancada[i];
    soma += a.atraso[i] * MORADORES[c.cel[i].n]; gente += MORADORES[c.cel[i].n];
  }
  a.transito = gente ? soma / gente : 0;
}
const nomeTransito = v => v < 0.8 ? 'Livre' : v < 1.3 ? 'Lento' : 'Parado';

function orcamento(c, a) {
  const uso = a.vagas ? a.empregados / a.vagas : 0;
  const o = {
    res: a.pop * IMPOSTO_POR_MORADOR * c.impostos.res,
    com: a.vagasCom * uso * IMPOSTO_POR_VAGA * c.impostos.com,
    ind: a.vagasInd * uso * IMPOSTO_POR_VAGA * c.impostos.ind,
    turismo: a.turismo * limitar(a.felicidade / 65, 0.4, 1.3),
    exporta: a.exporta, recicla: a.lixo.recicla * PRECO_RECICLADO, luz: c.mediaLuz, gastos: a.gastos, parcela: c.parcelas > 0 ? EMPRESTIMO.parcela * FECHAMENTOS : 0,
  };
  o.receita = o.res + o.com + o.ind + o.turismo + o.exporta + o.recicla + Math.max(0, o.luz);
  o.despesa = Object.values(o.gastos).reduce((s, v) => s + v, 0) + o.parcela + Math.max(0, -o.luz);
  o.saldo = o.receita - o.despesa;
  return o;
}

// ---------- Passagem do tempo ----------

// a = análise do dia anterior, para não calcular tudo duas vezes
function passarDia(c, a = analisar(c)) {
  if (c.falida) return a;
  c.dia++;
  for (let i = 0; i < c.cel.length; i++) {
    const p = c.cel[i];
    if (!p || ehChao(p)) continue;
    if (p.obra) { if (c.dia >= p.obra.fim) concluir(c, i); continue; }
    if (p.fogo) { queimar(c, a, i, p); continue; }
    if (TIPOS[p.t].zona) evoluir(c, a, i, p);
    if (p.n > 0 && TIPOS[p.t].zona && c.maiorPop > 100) {
      const risco = (p.t === 'ind' ? 0.0003 : 0.00012) * (a.cob.bombeiros[i] > 0 ? 0.3 : 1);
      if (Math.random() < risco) {
        p.fogo = 1;
        avisar(`Incêndio em: ${nomePredio(p)}!`, 'perigo', i);
      }
    }
  }
  produzir(c, a); cuidarEntregas(c, a);
  c.humor *= 0.985;
  c.efeitos = c.efeitos.filter(e => e.ate > c.dia);
  cuidarTempo(c, a); cuidarChamados(c, a); cuidarSaneamento(c, a); cuidarFestas(c, a);
  if ((c.dia + COMECO) % (PASSOS_DIA * DIAS_ESTACAO) === 0) avisar(estacaoDe(c).aviso, 'estacao');
  if ((c.dia + COMECO) % (PASSOS_DIA / FECHAMENTOS) === 0) fecharContas(c, a);
  const depois = analisar(c);
  verificarMarcos(c, depois);
  if (c.fase) cuidarFase(c, depois); else rodarMissoes(c, depois);
  return depois;
}

function evoluir(c, a, i, p) {
  const d = a.demanda[p.t], servido = a.energia[i] && a.agua[i];
  if (servido && d > 0) {
    if (p.n === 0) {
      if (Math.random() < 0.015 + d * 0.045) { p.obra = novaObra(c, 10, 1); aoCrescer(i); }
    } else if (p.n < 4) { // até o nível 4 o bairro melhora sozinho; daí em diante, só com obra da prefeitura
      // A indústria não liga para o valor do terreno: quer serviços por perto.
      const servicos = ['escola', 'policia', 'bombeiros'].filter(s => a.cob[s][i] > 0).length;
      const pronto = p.t === 'ind' ? servicos >= p.n - 1 : a.valor[i] >= VALOR_DO_NIVEL(p.n + 1) + 4;
      if (pronto && Math.random() < 0.003 + d * 0.009) { p.obra = novaObra(c, 10, p.n + 1); aoCrescer(i); }
    }
  } else if (p.n > 0) {
    let chance = 0;
    if (!servido) chance = 0.02;
    else if (d < -0.5) chance = 0.006;
    if (p.t === 'res' && a.feliz[i] < 25) chance += 0.015;
    if (Math.random() < chance * (p.n > 4 ? 0.2 : 1) * (c.fase ? 0.15 : 1)) p.n--; // nas fases prontas dá tempo de consertar
  }
}

function queimar(c, a, i, p) {
  p.fogo++;
  chamar(c, 'fogo', i); // o caminhão sai do quartel mais próximo e enfrenta o trânsito
  if (p.fogo > TEMPO_FOGO) {
    p.fogo = 0; p.n = p.n > 4 ? p.n - 3 : 0;
    avisar(p.n ? 'O fogo danificou um prédio, que perdeu 3 níveis. Bombeiros por perto e ruas livres evitam isso.' : 'Um prédio foi destruído pelo fogo. Bombeiros por perto e ruas livres evitam isso.', 'perigo', i);
  }
}

function chamarBrigada(c, i) {
  if (!c.cel[i] || !c.cel[i].fogo || c.dinheiro < CUSTO_BRIGADA) return false;
  c.dinheiro -= CUSTO_BRIGADA; c.cel[i].fogo = 0;
  return true;
}

function fecharContas(c, a) {
  c.dinheiro += a.orcamento.saldo / FECHAMENTOS;
  if (c.parcelas > 0 && --c.parcelas === 0) avisar('Empréstimo quitado!', 'bom');
  if ((c.dia + COMECO) % PASSOS_DIA === 0 && a.transito >= 1.1) avisar('O trânsito está ruim. Veja o mapa de trânsito, aumente as pistas ou coloque ônibus, metrô e trem.', 'perigo');
  if (c.dinheiro < LIMITE_FALENCIA) c.falida = true;
  else if (c.dinheiro < 0) avisar('A prefeitura está no vermelho. Corte gastos ou ajuste os impostos.', 'perigo');
}

function verificarMarcos(c, a) {
  c.maiorPop = Math.max(c.maiorPop, a.pop);
  while (MARCOS[c.marco + 1] && c.maiorPop >= MARCOS[c.marco + 1].pop) {
    const m = MARCOS[++c.marco];
    c.dinheiro += m.premio;
    avisar(`${c.nome} agora é: ${m.titulo}! Prêmio de R$ ${m.premio.toLocaleString('pt-BR')}.`, 'bom');
  }
}

function pegarEmprestimo(c) {
  if (c.parcelas > 0) return false;
  c.dinheiro += EMPRESTIMO.valor; c.parcelas = EMPRESTIMO.parcelas;
  return true;
}
