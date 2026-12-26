// Terreno gigante, materiais, produção e obras em etapas.

// ---------- Regiões: o mapa tem 4 x 4 e a cidade começa com as 4 do meio ----------
const regiaoDe = i => Math.floor(Math.floor(i / TAM) / LADO_REGIAO) * 4 + Math.floor(i % TAM / LADO_REGIAO);
const liberada = (c, i) => c.regioes[regiaoDe(i)];
const precoRegiao = c => Math.round(4000 * 1.35 ** Math.max(0, c.regioes.filter(Boolean).length - 4) / 100) * 100;
const regiaoVizinha = (c, r) => LADOS.some(([dx, dy]) => { const x = r % 4 + dx, y = (r >> 2) + dy; return x >= 0 && y >= 0 && x < 4 && y < 4 && c.regioes[y * 4 + x]; });
function comprarRegiao(c, r) {
  const preco = precoRegiao(c);
  if (c.regioes[r]) return 'Este terreno já é seu';
  if (!regiaoVizinha(c, r)) return 'Compre primeiro um terreno vizinho';
  if (c.dinheiro < preco) return 'Dinheiro insuficiente';
  c.dinheiro -= preco; c.regioes[r] = true; return null;
}

// ---------- Terreno ----------
// Recebe o miolo de 40 x 40 (sorteado, ou de uma cidade antiga) e cria o resto em volta
function ampliarTerreno(miolo, lagoNoMiolo) {
  const M = 40, B = (TAM - M) / 2, t = new Array(TAM * TAM).fill(GRAMA), pinta = (x, y, v) => { if (dentro(x, y) && (x < B || y < B || x >= B + M || y >= B + M)) t[idx(x, y)] = v; };
  for (let k = 0; k < 46; k++) { const cx = Math.random() * TAM, cy = Math.random() * TAM, r = 1.5 + Math.random() * 3.4; for (let y = Math.floor(cy - r); y < cy + r; y++) for (let x = Math.floor(cx - r); x < cx + r; x++) if (Math.hypot(x - cx, y - cy) < r && Math.random() < 0.75) pinta(x, y, ARVORE); }
  // Mar a leste, com litoral recortado e ilhas
  const fase = Math.random() * 6, costa = y => TAM - 15 + Math.sin(y / 7 + fase) * 2.2 + Math.sin(y / 3.1 + fase * 2) * 0.8;
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) if (x > costa(y)) pinta(x, y, MAR);
  for (const [ix, iy, r] of [[TAM - 6, 14 + Math.random() * 6, 3], [TAM - 5, 58 + Math.random() * 8, 3.6], [TAM - 8, 36 + Math.random() * 5, 1.8]]) for (let y = 0; y < TAM; y++) for (let x = TAM - 14; x < TAM; x++) { const d = Math.hypot(x - ix, y - iy) + Math.sin(x * 1.7 + y) * 0.4; if (d < r) pinta(x, y, d < r * 0.5 && Math.random() < 0.6 ? ARVORE : GRAMA); }
  // O rio do miolo continua para os dois lados
  const centro = y => { let s = 0, n = 0; for (let x = 0; x < M; x++) if (miolo[y * M + x] === AGUA) { s += x; n++; } return n ? B + s / n : TAM / 2 - 10; };
  const cima = centro(0), baixo = centro(M - 1), curso = y => y < B ? cima + Math.sin((B - y) / 5) * 2.4 : baixo + Math.sin((y - B - M + 1) / 5) * -2.4;
  for (let y = 0; y < TAM; y++) if (y < B || y >= B + M) for (let x = 0; x < TAM; x++) if (Math.abs(x - curso(y)) < 1.7) pinta(x, y, AGUA);
  // Um afluente ao sul corre do rio até o mar
  const y0 = TAM - 11; for (let x = Math.round(curso(y0)); x < TAM; x++) for (let y = B + M; y < TAM; y++) if (Math.abs(y - y0 - Math.sin(x / 5) * 2) < 1.3 && t[idx(x, y)] !== MAR) pinta(x, y, AGUA);
  const lago = (cx, cy, r, por) => { for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) { const an = Math.atan2(y - cy, x - cx); if (Math.hypot(x - cx, (y - cy) * 1.15) < r * (1 + Math.sin(an * 3 + cx) * 0.16)) por(x, y, AGUA); } };
  lago(9 + Math.random() * 3, 10, 4.6, pinta); lago(9, 33 + Math.random() * 6, 5.4, pinta); lago(10, 68, 4.2, pinta); lago(48 + Math.random() * 6, 8, 3.8, pinta);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) t[idx(x + B, y + B)] = miolo[y * M + x];
  if (lagoNoMiolo) lago(curso(0) < TAM / 2 ? B + 33 : B + 7, B + 9, 2.7, (x, y, v) => { t[idx(x, y)] = v; });
  return t;
}
// Cidades de versões anteriores: 40 x 40, com 3 níveis por prédio
function ampliarCidade(c) {
  const M = 40, B = (TAM - M) / 2, antes = c.cel;
  c.terreno = ampliarTerreno(c.terreno, false); c.cel = new Array(TAM * TAM).fill(null);
  antes.forEach((p, i) => {
    if (!p) return;
    if (TIPOS[p.t].zona && p.n) {
      if (p.n === 1 && p.t !== 'ind') { const m = p.v % 12; for (let n = 1; n < 5; n++) { const k = GRUPOS[p.t][n].indexOf(m); if (k >= 0) { p.n = n; p.v = k + 3 * (Math.floor(p.v / 12) % 3); break; } } } // a casa continua com a mesma cara
      else p.n = [0, 1, 5, 9][p.n];
    }
    c.cel[idx(i % M + B, Math.floor(i / M) + B)] = p;
  });
}

// ---------- Materiais ----------
const somaForca = (c, t) => c.cel.reduce((s, p) => s + (p && p.t === t && funciona(p) ? forca(p) : 0), 0);
const capacidade = c => 200 + 200 * somaForca(c, 'armazem');
const listaMaterial = m => Object.entries(m).map(([k, v]) => `${v} ${ITENS[k].nome.toLowerCase()}`).join(', ');
function faltando(c, mat) { const f = {}; for (const k in mat) if (Math.floor(c.estoque[k]) < mat[k]) f[k] = mat[k] - Math.floor(c.estoque[k]); return Object.keys(f).length ? f : null; }
const gastarMaterial = (c, mat, sinal = -1) => { for (const k in mat) c.estoque[k] = Math.max(0, c.estoque[k] + sinal * mat[k]); };
const precoCompra = k => Math.round(ITENS[k].preco * 1.7), precoVenda = (c, k) => Math.round(ITENS[k].preco * (contar(c, p => p.t === 'portoCarga' && funciona(p)) ? 0.86 + 0.04 * somaForca(c, 'portoCarga') : 0.6));
const custoFalta = f => Object.entries(f || {}).reduce((s, [k, v]) => s + precoCompra(k) * v, 0);
function negociar(c, k, qtd) { // qtd positiva compra, negativa vende
  if (qtd > 0) { qtd = Math.min(qtd, Math.floor(capacidade(c) - c.estoque[k])); if (qtd <= 0) return 'O armazém está cheio'; if (c.dinheiro < qtd * precoCompra(k)) return 'Dinheiro insuficiente'; c.dinheiro -= qtd * precoCompra(k); }
  else { qtd = -Math.min(-qtd, Math.floor(c.estoque[k])); if (!qtd) return 'Não há nada para vender'; c.dinheiro -= qtd * precoVenda(c, k); }
  c.estoque[k] += qtd; return null;
}
// As lojas fabricam mercadorias; cada loja a mais rende um pouco menos que a anterior
const mercadoriasPorDia = a => 4 * Math.sqrt(a.vagasCom);
// Quanto cada item ganha ou perde por dia, com tudo funcionando
function ritmo(c, a) {
  const r = {}; for (const k in ITENS) r[k] = 0;
  const f = Math.max(0.5, a.vagas ? a.empregados / a.vagas : 0);
  for (const i of a.produtores) { const t = TIPOS[c.cel[i].t], k = t.faz[0], v = t.faz[1] * forca(c.cel[i]); r[k] += v * f; for (const u in t.usa) r[u] -= t.usa[u] * v * f; }
  r.mercadorias += mercadoriasPorDia(a) * f; r.alimentos -= a.pop * 0.02;
  return r;
}
function produzir(c, a) {
  const e = c.estoque, cap = capacidade(c), f = Math.max(0.5, a.vagas ? a.empregados / a.vagas : 0) / PASSOS_DIA;
  for (const i of a.produtores) {
    const t = TIPOS[c.cel[i].t], k = t.faz[0], v = t.faz[1] * forca(c.cel[i]) * (k === 'peixe' ? 1 - 0.6 * c.sujeira : 1); let q = Math.min(v * f, Math.max(0, cap - e[k]));
    for (const u in t.usa) q = Math.min(q, e[u] / t.usa[u]);
    if (q <= 0) continue;
    for (const u in t.usa) e[u] -= t.usa[u] * q; e[k] += q;
  }
  e.mercadorias = Math.min(Math.max(cap, e.mercadorias), e.mercadorias + mercadoriasPorDia(a) * f);
  let fome = a.pop * 0.02 / PASSOS_DIA; for (const k of ['alimentos', 'peixe']) { const q = Math.min(fome, e[k]); e[k] -= q; fome -= q; }
}

// ---------- Obras em etapas ----------
const ETAPAS = ['Preparando o terreno', 'Fundação', 'Estrutura', 'Acabamento'];
const etapaDe = f => ETAPAS[f < 0.18 ? 0 : f < 0.36 ? 1 : f < 0.72 ? 2 : 3];
const andamento = (c, p, fracao = 0) => limitar((c.dia + fracao - p.obra.ini) / (p.obra.fim - p.obra.ini), 0, 1);
const pressa = c => 1 - 0.22 * Math.min(3, somaForca(c, 'canteiro'));
const novaObra = (c, passos, para) => ({ ini: c.dia, fim: c.dia + Math.max(4, Math.round(passos * pressa(c))), ...(para ? { para } : {}) });
const passosDaObra = tipo => limitar(Math.round(6 + Math.sqrt(TIPOS[tipo].custo) / 2.5), 8, 60);
let aoTerminar = () => {};
function concluir(c, i) { const p = c.cel[i], o = p.obra; delete p.obra; if (o.para) p.n = o.para; aoTerminar(i, p); }

// Subir de nível, de casa a arranha-céu
const custoNivel = n => Math.round(25 * n ** 1.5 / 10) * 10;
const materialNivel = n => MATERIAL_NIVEL[n] || {};
function motivoEvoluir(c, a, i) {
  const p = c.cel[i], t = p && TIPOS[p.t];
  if (!p || p.t === 'trilho') return p ? 'Trilhos não têm níveis: aprimore a estação de trem' : 'Não há nada para aprimorar aqui';
  if (t.via) { const v = proximaVia(p); return v ? impedimento(c, v, i % TAM, Math.floor(i / TAM)) || (c.dinheiro < custoDe(c, v, i) ? 'Dinheiro insuficiente' : null) : 'A via expressa já tem o máximo de pistas'; }
  if (p.obra) return 'Já está em obras';
  if (t.zona && !p.n) return 'Espere surgir um prédio aqui';
  if (p.fogo) return 'Apague o incêndio antes';
  if (p.n >= nivelMaximo(p)) return 'Já está no nível máximo';
  if (t.zona) {
    if (!a.energia[i] || !a.agua[i]) return 'Precisa de energia e água';
    const alvo = VALOR_DO_NIVEL(p.n + 1);
    if (p.t !== 'ind' && a.valor[i] < alvo) return `O terreno precisa valer ${alvo}: faça praças e serviços por perto`;
  }
  if (c.dinheiro < custoEvoluir(c, i)) return 'Dinheiro insuficiente';
  const f = faltando(c, materialEvoluir(p)); return f ? 'Falta material: ' + listaMaterial(f) : null;
}
function evoluirLista(c, a, lista) {
  let feitos = 0, gasto = 0, motivo = null; const mat = {};
  for (const i of lista) {
    const p = c.cel[i]; if (!p) continue;
    const m = motivoEvoluir(c, a, i); if (m) { motivo = m; continue; }
    if (ehVia(p)) { const r = construir(c, proximaVia(p), [i]); feitos += r.feitos; gasto += r.gasto; continue; }
    const n = p.n + 1, usa = materialEvoluir(p), custo = custoEvoluir(c, i); gastarMaterial(c, usa); for (const k in usa) mat[k] = (mat[k] || 0) + usa[k];
    c.dinheiro -= custo; gasto += custo; feitos++;
    c.cel[i] = { ...p, obra: esperarEntrega(c, i, usa, novaObra(c, TIPOS[p.t].zona ? 8 + n * 2.6 : passosDaObra(p.t) * (0.6 + 0.15 * n), n), 1) };
  }
  return { feitos, gasto, motivo, mat };
}
