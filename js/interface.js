// Liga o jogo à tela: ferramentas, painéis, mouse, teclado, salvamento e o relógio.

const $ = id => document.getElementById(id);
const mapa = $('mapa'), CHAVE = 'jogo-de-cidade', CHAVE_FASE = 'jogo-de-cidade-fase'; // a fase não ocupa o lugar da cidade de quem joga
const num = v => Math.round(v).toLocaleString('pt-BR');
const reais = v => (v < 0 ? '−' : '') + 'R$ ' + num(Math.abs(v));
const seguro = t => t.replace(/[&<>"]/g, s => `&#${s.charCodeAt(0)};`);
let cidade = null, dados = null, ferramenta = 'ver', velocidade = 1, ultimaVelocidade = 1;
let camadaAtual = '', selecao = null, mouse = null, arrasto = null, acumulado = 0, pendente = null, usaDedo = toque, abaAtual = 'Vias', fogosAte = 0;
const feitasAntes = []; // para o botão Desfazer

// ---------- Celular ----------

// No celular as categorias ficam numa doca de ícones e os itens abrem numa bandeja por cima dela
const telaPequena = matchMedia('(max-width: 640px), (max-height: 520px)');
let celular = telaPequena.matches; document.body.classList.toggle('celular', celular);
telaPequena.addEventListener('change', () => { celular = telaPequena.matches; document.body.classList.toggle('celular', celular); fecharBandeja(); if (cidade) { montarFerramentas(); mostrarAcao(); } });
let emPe = false; try { emPe = localStorage.getItem('jogo-em-pe') === '1'; } catch { /* sem armazenamento */ }
// O Android aceita girar a tela sozinho; no iPhone o jogo pede para virar o aparelho
async function deitar() {
  if (!toque || emPe || !celular) return;
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* o navegador não deixa */ }
  try { await screen.orientation.lock('landscape'); } catch { /* idem */ }
}
function pedirDeitar() { $('deitar').hidden = emPe || !toque || !cidade || innerWidth > 640 || innerWidth >= innerHeight; }
addEventListener('resize', pedirDeitar);
$('ficarEmPe').onclick = () => { emPe = true; try { localStorage.setItem('jogo-em-pe', '1'); } catch { /* sem armazenamento */ } pedirDeitar(); };
// Instalado na tela inicial, o jogo já abre deitado e em tela cheia
if (location.protocol === 'https:' && top === self) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'jogo.webmanifest' }));

// ---------- Salvar ----------

function salvar() {
  if (!cidade || cidade.falida) return;
  try { localStorage.setItem(cidade.fase ? CHAVE_FASE : CHAVE, JSON.stringify(cidade)); } catch { /* sem armazenamento: joga sem salvar */ }
}
function carregar(chave = CHAVE) {
  try {
    const c = JSON.parse(localStorage.getItem(chave));
    return c && c.versao === 1 && (c.cel.length === TAM * TAM || c.cel.length === 1600) ? atualizarSalvo(c) : null;
  } catch { return null; }
}

function comecar(c) {
  document.body.classList.remove('vazio'); chaoMudou = true;
  cidade = c; selecao = null; carros = []; gente = []; barcos = []; camadaAtual = ''; $('legenda').hidden = true; $('camadas').hidden = true; feitasAntes.length = 0;
  acumulado = 0; abaAtual = 'Vias'; $('missoes').classList.toggle('fechada', celular && c.maiorPop >= 60); $('mensagens').innerHTML = '';
  giroAlvo = 0; mudarGiro(0); camera.x = 0; camera.y = TAM * AT / 2; camera.zoom = celular ? 0.95 : 1.15;
  // Abre a câmera no centro da cidade construída
  let sx = 0, sy = 0, n = 0; c.cel.forEach((p, i) => { if (p) { sx += i % TAM; sy += Math.floor(i / TAM); n++; } });
  if (n) [camera.x, camera.y] = centroTela(sx / n, sy / n);
  dados = analisar(c);
  escolher('ver'); mudarVelocidade(1); montarFerramentas(); atualizar();
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  salvar(); setTimeout(pedirDeitar, 900);
}
function abrirMenu() {
  salvar();
  const s = cidade && !cidade.falida ? cidade : carregar(), minha = cidade && cidade.fase ? carregar() : null;
  $('btVoltar').hidden = !minha; if (minha) $('btVoltar').textContent = `Voltar para ${minha.nome}`;
  $('continuar').hidden = !s; $('avisoApagar').hidden = $('btLevar').hidden = !(s && s.fase ? minha : s);
  if (s) $('continuar').textContent = `Continuar em ${s.nome}`;
  $('btFundar').className = s ? 'secundario' : 'principal';
  pintarCapa();
  if (!$('menu').open) $('menu').showModal();
}
$('placa').onclick = abrirMenu; $('btVoltar').onclick = () => { salvar(); const c = carregar(); if (c) comecar(c); };
$('continuar').onclick = () => { deitar(); if (cidade && !cidade.falida) $('menu').close(); else comecar(carregar()); };
$('fundar').onsubmit = e => { e.preventDefault(); deitar(); comecar(novaCidade($('campoNome').value.trim() || 'Nova Esperança')); };
$('menu').addEventListener('cancel', e => { if (!cidade || cidade.falida) e.preventDefault(); });

// ---------- Ferramentas ----------

const ICONES = {
  ver: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>',
  evoluir: '<svg viewBox="0 0 24 24"><path d="M4 21v-8h5v8M9 21V8h6v13M15 21V3h5v18M3 21h18M4 9l3-3 3 3"/></svg>',
  demolir: '<svg viewBox="0 0 24 24"><path d="M3 17h11v3H3zM5 17v-6h6l2 6M11 11l4-7 4 3M19 7v8l-3 3h6l-3-3"/></svg>',
};
const NOME_ABA = { 'Energia e água': 'Energia', Zonas: 'Casas' };
const FOTO_ABA = { Vias: 'rua', Zonas: 'res', 'Energia e água': 'eolica', Limpeza: 'coleta', Produção: 'madeireira', Emergência: 'hospital', Serviços: 'escola', Parques: 'parquinho', Lazer: 'roda', Praia: 'quiosque', Mar: 'farol' };
function montarFerramentas() {
  const grupos = { Ações: celular ? [] : [['ver', 'Ver', toque ? '' : 'Esc'], ['evoluir', 'Aprimorar', 'nível +1'], ['demolir', 'Demolir', toque ? '' : 'tecla B']] };
  for (const t in TIPOS) (grupos[TIPOS[t].grupo] ||= []).push([t, TIPOS[t].nome]);
  const rolagem = $('ferramentas').scrollLeft;
  $('abas').innerHTML = Object.keys(grupos).slice(1).map(g => `<button data-g="${g}">${celular ? '<canvas width="96" height="80"></canvas>' : ''}${NOME_ABA[g] || g}</button>`).join('') + (celular ? [['evoluir', 'Aprimorar'], ['demolir', 'Demolir']].map(([t, nome]) => `<button class="ferramenta" data-t="${t}">${ICONES[t]}${nome}</button>`).join('') : '');
  $('abas').querySelectorAll('[data-g]').forEach(b => { b.onclick = () => tocarAba(b.dataset.g); if (celular) miniatura(b.firstChild, FOTO_ABA[b.dataset.g]); });
  $('abas').querySelectorAll('[data-t]').forEach(b => b.onclick = () => alternar(b.dataset.t));
  $('ferramentas').innerHTML = '';
  for (const g in grupos) {
    const cx = document.createElement('div'); cx.className = 'grupo' + (g === 'Ações' ? ' sempre' : g === abaAtual ? ' aberto' : ''); cx.dataset.g = g;
    cx.innerHTML = `<span class="rotulo">${g}</span><div></div>`;
    for (const [t, nome, nota] of grupos[g]) {
      const b = document.createElement('button'), tipo = TIPOS[t], preso = tipo && !liberado(cidade, t);
      b.className = 'ferramenta' + (preso ? ' presa' : '') + (t === ferramenta ? ' ativo' : ''); b.dataset.t = t;
      b.title = t === 'evoluir' ? 'Clique ou arraste sobre prédios, praças, usinas ou ruas para subir um nível.' : tipo ? `${tipo.desc}${tipo.mat ? ` Material: ${listaMaterial(tipo.mat)}.` : ''}${tipo.manut >= 1 ? ` Manutenção: ${reais(tipo.manut)} por dia.` : ''}` : '';
      if (tipo) { const cv = document.createElement('canvas'); cv.width = 150; cv.height = 132; miniatura(cv, t); b.append(cv); } else b.innerHTML = ICONES[t];
      b.append(nome);
      const s = document.createElement('small');
      s.textContent = !tipo ? nota : preso ? `${num(tipo.libera)} ${celular ? 'moradores' : 'mor.'}` : reais(tipo.custo);
      b.append(s);
      b.onclick = () => preso ? mostrar(`Para liberar ${tipo.nome}, chegue a ${num(tipo.libera)} moradores.`) : alternar(t);
      cx.lastChild.append(b);
    }
    $('ferramentas').append(cx);
  }
  $('ferramentas').scrollLeft = rolagem; pintarAbas(); marcarGuia();
}
// Tocar de novo no que já está escolhido solta a ferramenta
const alternar = t => escolher(t === ferramenta ? 'ver' : t);
const bandejaAberta = () => $('base').classList.contains('aberta');
function fecharBandeja() { if (bandejaAberta()) { $('base').classList.remove('aberta'); pintarAbas(); mostrarAcao(); } }
function tocarAba(g) {
  if (!celular) return abrirAba(g);
  if (bandejaAberta() && g === abaAtual) return fecharBandeja();
  $('base').classList.add('aberta'); $('camadas').hidden = true; selecao = null; mostrarFicha(); abrirAba(g); mostrarAcao();
}
function pintarAbas() {
  const naMao = TIPOS[ferramenta] && TIPOS[ferramenta].grupo;
  $('abas').querySelectorAll('[data-g]').forEach(b => b.classList.toggle('ativo', celular ? bandejaAberta() ? b.dataset.g === abaAtual : b.dataset.g === naMao : b.dataset.g === abaAtual));
}
// Nos primeiros passos, a categoria e o item da vez ficam piscando
let guia = '';
function marcarGuia() {
  const g = guia && ferramenta !== guia ? TIPOS[guia].grupo : '';
  $('abas').querySelectorAll('[data-g]').forEach(b => b.classList.toggle('guia', b.dataset.g === g && !(g === abaAtual && (!celular || bandejaAberta()))));
  document.querySelectorAll('#ferramentas .ferramenta').forEach(b => b.classList.toggle('guia', !!g && b.dataset.t === guia));
}
function abrirAba(g) {
  abaAtual = g;
  document.querySelectorAll('.grupo:not(.sempre)').forEach(x => x.classList.toggle('aberto', x.dataset.g === g));
  $('ferramentas').scrollLeft = 0; pintarAbas(); marcarGuia();
}
let popLiberada = 0;
function escolher(t) {
  ferramenta = t; arrasto = null; pendente = null; fecharBandeja();
  if (TIPOS[t] && TIPOS[t].grupo !== abaAtual) abrirAba(TIPOS[t].grupo);
  $('camadas').hidden = true;
  if (t !== 'ver') { selecao = null; $('ficha').hidden = true; }
  document.querySelectorAll('.ferramenta').forEach(b => b.classList.toggle('ativo', b.dataset.t === t));
  mapa.style.cursor = t === 'ver' ? 'grab' : 'crosshair';
  if (t === 'ver') $('etiqueta').hidden = true;
  pintarAbas(); marcarGuia(); mostrarAcao();
}
// O modo 'mover' leva um prédio pronto para outro terreno.
let movendo = null, certeza = null;
const tipoAtual = () => ferramenta === 'mover' ? cidade.cel[movendo].t : ferramenta;
const custoAqui = i => ferramenta === 'evoluir' ? custoEvoluir(cidade, i) : ferramenta === 'demolir' ? custoDemolir(cidade, i) : ferramenta === 'mover' ? custoMover(cidade, movendo) : custoDe(cidade, ferramenta, i);
const motivoAqui = i => ferramenta === 'evoluir' ? motivoEvoluir(cidade, dados, i) : ferramenta === 'mover' ? impedimentoMover(cidade, movendo, i) : impedimento(cidade, ferramenta, i % TAM, Math.floor(i / TAM));
// Lado da tela onde está um terreno (-1 a 1), ou null se está fora da vista
function naTela(i) {
  const [wx, wy] = centroTela(i % TAM, Math.floor(i / TAM)), x = (wx - camera.x) * camera.zoom / (innerWidth / 2), y = (wy - camera.y) * camera.zoom / (innerHeight / 2);
  return Math.abs(x) < 1 && Math.abs(y) < 1 ? x : null;
}
aoCrescer = i => { const x = naTela(i); if (x !== null) Som.tocar('crescer', 0.6, x, 1.5); };
aoTerminar = (i, p) => { const x = naTela(i); if (x !== null) Som.tocar(TIPOS[p.t].zona ? 'mudar' : 'aviso', 0.4, x, 1); };
function comecarMudanca(i) { movendo = i; escolher('mover'); if (!usaDedo) mostrar('Clique no novo terreno. Esc cancela.'); }

// Barra de ajuda para quem joga com o dedo
function mostrarAcao() {
  const t = TIPOS[ferramenta], muda = ferramenta === 'mover'; $('acao').hidden = !(usaDedo || celular) || ferramenta === 'ver' || bandejaAberta();
  if ($('acao').hidden) return;
  $('acaoSim').hidden = !pendente; $('acaoNao').textContent = pendente ? 'Trocar lugar' : 'Pronto';
  const foto = muda ? cidade.cel[movendo] && cidade.cel[movendo].t : t && ferramenta; $('acaoFoto').hidden = !foto;
  if (foto && $('acaoFoto').dataset.t !== foto + estacao) { $('acaoFoto').getContext('2d').clearRect(0, 0, 100, 88); miniatura($('acaoFoto'), foto); $('acaoFoto').dataset.t = foto + estacao; }
  if (pendente) { $('acaoTexto').textContent = muda ? nomePredio(cidade.cel[movendo]) : t.nome; $('acaoSim').textContent = `${muda ? 'Mudar' : 'Construir'} por ${reais(custoAqui(pendente[0]))}${!muda && t.mat ? ' + ' + listaMaterial(t.mat) : ''}`; }
  else if (muda) $('acaoTexto').textContent = 'Toque no novo terreno';
  else $('acaoTexto').textContent = ferramenta === 'evoluir' ? 'Toque ou arraste sobre prédios, praças, usinas ou ruas' : ferramenta === 'demolir' ? 'Arraste sobre o que quer demolir' : t.modo ? `${t.nome}, ${reais(t.custo)} cada: arraste um dedo no mapa` : `${t.nome}, ${reais(t.custo)}: toque onde quer construir`;
}
$('acaoSim').onclick = () => { const l = pendente; pendente = null; if (l) obra(l); mostrarAcao(); };
$('acaoNao').onclick = () => { if (pendente) { pendente = null; mostrarAcao(); } else escolher('ver'); };
$('girar').hidden = !V3.ok; $('girar').onclick = () => virar(1);
// Um quarto de volta por vez; quadro() leva a câmera até lá devagar
function virar(v) { if (V3.ok) giroAlvo = (Math.round(giroAlvo / (Math.PI / 2)) + v) * Math.PI / 2; }

// Terrenos cobertos pelo gesto atual
function alcance() {
  if (!mouse || !dentro(...mouse.tile)) { if (!arrasto || arrasto.tipo !== 'obra') return []; }
  const lim = ([x, y]) => [limitar(x, 0, TAM - 1), limitar(y, 0, TAM - 1)];
  const [x1, y1] = lim(mouse.tile), obra = arrasto && arrasto.tipo === 'obra';
  const [x0, y0] = obra ? arrasto.inicio : [x1, y1];
  const modo = ferramenta === 'demolir' || ferramenta === 'evoluir' ? 'area' : TIPOS[tipoAtual()].modo && ferramenta !== 'mover' ? TIPOS[ferramenta].modo : '', l = [];
  const faixa = (a, b, f) => { const p = a <= b ? 1 : -1; for (let v = a; v !== b + p; v += p) f(v); };
  if (modo === 'linha') {
    // Rua em L: primeiro pelo lado mais comprido
    if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) { faixa(x0, x1, x => l.push(idx(x, y0))); if (y0 !== y1) faixa(y0, y1, y => y !== y0 && l.push(idx(x1, y))); }
    else { faixa(y0, y1, y => l.push(idx(x0, y))); if (x0 !== x1) faixa(x0, x1, x => x !== x0 && l.push(idx(x, y1))); }
  } else if (modo === 'area') faixa(y0, y1, y => faixa(x0, x1, x => l.push(idx(x, y))));
  else l.push(idx(x1, y1));
  // Ao aprimorar uma área com prédios, as ruas ficam de fora; só ruas, ganham pistas
  if (ferramenta === 'evoluir') { const obras = l.filter(i => cidade.cel[i] && !ehChao(cidade.cel[i])); if (obras.length) return obras; }
  return l;
}
const podeNoTerreno = i => ferramenta === 'demolir' ? custoDemolir(cidade, i) > 0 : !motivoAqui(i);

function obra(lista) {
  if (!lista.length) return;
  const usada = ferramenta, mudando = usada === 'mover', antes = (mudando ? [movendo, lista[0]] : lista).map(i => [i, cidade.cel[i], cidade.terreno[i]]), alvo = cidade;
  const r = mudando ? mover(cidade, movendo, lista[0]) : usada === 'evoluir' ? evoluirLista(cidade, dados, lista.slice().sort((p, q) => dados.valor[q] - dados.valor[p])) : usada === 'demolir' ? demolir(cidade, lista) : construir(cidade, ferramenta, lista);
  if (r.motivo && (!r.feitos || r.motivo === 'Dinheiro insuficiente')) mostrar(r.motivo + '.', 'perigo');
  if (!r.feitos && usada === 'evoluir' && !r.motivo) mostrar('Arraste sobre prédios, praças, usinas ou ruas.');
  if (r.feitos && usada === 'evoluir') mostrar(ehVia(cidade.cel[lista[0]]) ? `${r.feitos} ${r.feitos > 1 ? 'quadros de rua ganharam' : 'quadro de rua ganhou'} mais pistas.` : `${r.feitos} ${r.feitos > 1 ? 'obras começaram' : 'obra começou'}.`, 'bom');
  if (r.feitos) {
    const mudou = antes.filter(([i, p, t]) => cidade.cel[i] !== p || cidade.terreno[i] !== t);
    feitasAntes.push({ alvo, mudou, mat: r.mat, gasto: r.gasto, quando: Date.now() }); if (feitasAntes.length > 10) feitasAntes.shift();
    const lado = naTela(lista[lista.length - 1]) || 0, t = TIPOS[usada];
    Som.tocar(mudando ? 'mudar' : usada === 'evoluir' ? 'obra' : usada === 'demolir' ? 'demolir' : t.via || t.trilho ? 'rua' : t.zona ? 'zona' : 'obra', 0.9, lado);
    if (mudando) { escolher('ver'); selecao = lista[0]; }
    chaoMudou = true; dados = analisar(cidade); atualizar(); salvar();
  }
}
const podeDesfazer = () => { while (feitasAntes.length && Date.now() - feitasAntes[0].quando > 30000) feitasAntes.shift(); return feitasAntes.length > 0; };
function desfazer() {
  if (!podeDesfazer()) return;
  const u = feitasAntes.pop(); if (u.alvo !== cidade) return;
  for (const [i, p, t] of u.mudou) { cidade.cel[i] = p; cidade.terreno[i] = t; }
  if (ferramenta === 'mover') escolher('ver');
  cidade.dinheiro += u.gasto; if (u.mat) gastarMaterial(cidade, u.mat, 1); naturezaPronta = null; chaoMudou = true; dados = analisar(cidade); atualizar(); salvar(); mostrar('Última obra desfeita.');
}
$('desfazer').onclick = desfazer;

// ---------- Mouse, toque e teclado ----------

const dedos = new Map();
let pinca = null;
const posicao = e => ({ x: e.clientX, y: e.clientY, tile: telaParaMapa(e.clientX, e.clientY, mapa) });

mapa.addEventListener('pointerdown', e => {
  if (!cidade) return;
  mapa.setPointerCapture(e.pointerId); $('camadas').hidden = true;
  if (usaDedo !== (e.pointerType === 'touch')) { usaDedo = e.pointerType === 'touch'; mostrarAcao(); }
  mouse = posicao(e); dedos.set(e.pointerId, mouse); const soFecha = bandejaAberta(); fecharBandeja();
  if (dedos.size === 2) { arrasto = null; pendente = null; mostrarAcao(); pinca = medirPinca(); return; }
  if (e.button !== 0 || ferramenta === 'ver' || soFecha) { arrasto = { tipo: 'camera', x: e.clientX, y: e.clientY, andou: soFecha ? 99 : 0, botao: e.button }; mapa.classList.add('arrastando'); }
  else if (dentro(...mouse.tile)) arrasto = { tipo: 'obra', inicio: mouse.tile };
});
mapa.addEventListener('pointermove', e => {
  if (!cidade) return;
  mouse = posicao(e);
  if (dedos.has(e.pointerId)) dedos.set(e.pointerId, mouse);
  if (pinca && dedos.size === 2) {
    const n = medirPinca();
    camera.x -= (n.x - pinca.x) / camera.zoom; camera.y -= (n.y - pinca.y) / camera.zoom;
    // Torcer os dois dedos gira o mapa; uma torcida pequena não conta
    const volta = Math.atan2(Math.sin(n.ang - pinca.ang), Math.cos(n.ang - pinca.ang)); n.volta = pinca.volta + volta;
    if (V3.ok && n.d > 50 && (pinca.gira ||= Math.abs(n.volta) > 0.22)) { mudarGiro(giro + volta); giroAlvo = giro; } n.gira = pinca.gira;
    aproximar(n.d / pinca.d, n.x, n.y); pinca = n; return;
  }
  if (arrasto && arrasto.tipo === 'camera') {
    const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
    arrasto.andou += Math.abs(dx) + Math.abs(dy); arrasto.x = e.clientX; arrasto.y = e.clientY;
    camera.x -= dx / camera.zoom; camera.y -= dy / camera.zoom; prenderCamera();
  }
});
function soltar(e) {
  const cancelado = e.type === 'pointercancel';
  dedos.delete(e.pointerId); mapa.classList.remove('arrastando');
  if (pinca) { if (!dedos.size) pinca = null; arrasto = null; return; }
  if (!arrasto || !cidade) return;
  if (arrasto.tipo === 'obra' && !cancelado) { mouse = posicao(e); const l = alcance(); arrasto = null;
    // Tocar num prédio pronto com uma ferramenta na mão abre o cartão dele
    const pronto = l.length === 1 && (TIPOS[ferramenta] || ferramenta === 'evoluir') && cidade.cel[l[0]];
    if (pronto && !podeNoTerreno(l[0]) && !(ehChao(pronto) && TIPOS[ferramenta] && (TIPOS[ferramenta].via || TIPOS[ferramenta].trilho))) { escolher('ver'); selecao = l[0]; mostrarFicha(); }
    else
    // No toque, prédio avulso pede confirmação: o dedo cobre o terreno
    if (e.pointerType === 'touch' && (ferramenta === 'mover' || (TIPOS[ferramenta] && !TIPOS[ferramenta].modo))) { pendente = l.length && podeNoTerreno(l[0]) ? l : null; if (!pendente && l.length) mostrar(motivoAqui(l[0]) + '.', 'perigo'); mostrarAcao(); }
    else obra(l);
  }
  else if (arrasto.tipo === 'camera' && arrasto.andou < (e.pointerType === 'touch' ? 14 : 6) && !cancelado) {
    if (arrasto.botao === 2 && ferramenta !== 'ver') escolher('ver');
    else if (ferramenta === 'ver') { const q = acertar(cidade, e.clientX, e.clientY, mapa); selecao = dentro(...q) && idx(...q) !== selecao ? idx(...q) : null; mostrarFicha(); mostrarAtras(); }
  }
  arrasto = null;
  if (e.pointerType === 'touch') mouse = null;
}
mapa.addEventListener('pointerup', soltar);
mapa.addEventListener('pointercancel', soltar);
mapa.addEventListener('pointerleave', () => { if (!arrasto) mouse = null; });
mapa.addEventListener('contextmenu', e => e.preventDefault());
mapa.addEventListener('wheel', e => { e.preventDefault(); aproximar(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY); }, { passive: false });
// No celular o cartão ocupa a metade de baixo: sobe o mapa para o prédio escolhido continuar à vista
function mostrarAtras() {
  if (selecao == null || innerWidth >= 640) return;
  const y = (centroTela(selecao % TAM, Math.floor(selecao / TAM))[1] - camera.y) * camera.zoom + innerHeight / 2, limite = innerHeight * 0.34;
  if (y > limite) { camera.y += (y - limite) / camera.zoom; prenderCamera(); }
}
function medirPinca() { const [a, b] = [...dedos.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x), volta: 0, gira: false }; }
function aproximar(f, px, py) {
  const antes = camera.zoom, z = limitar(antes * f, 0.17, 3);
  const ox = px - mapa.clientWidth / 2, oy = py - mapa.clientHeight / 2;
  camera.x += ox / antes - ox / z; camera.y += oy / antes - oy / z; camera.zoom = z; prenderCamera();
}
function prenderCamera() { // o centro da tela não sai do mapa, para qualquer lado que ele esteja virado
  const q = noChao(camera.x, camera.y), [x, y] = q.map(v => limitar(v, -2, TAM + 2)); if (x !== q[0] || y !== q[1]) [camera.x, camera.y] = projetar(x, y);
}

// Em celulares lentos o navegador às vezes não transforma o toque em clique.
// Aqui o próprio jogo aciona o botão ao levantar o dedo e ignora o clique repetido.
let botaoTocado = null, ultimoToque = -1e9;
addEventListener('pointerdown', e => {
  const b = e.pointerType === 'touch' && e.isPrimary && e.target.closest('button');
  botaoTocado = b ? { b, id: e.pointerId, x: e.clientX, y: e.clientY } : null;
}, true);
addEventListener('pointercancel', () => { botaoTocado = null; }, true); // o dedo estava rolando a lista
addEventListener('pointerup', e => {
  const q = botaoTocado; botaoTocado = null;
  if (!q || e.pointerId !== q.id || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 14 || !q.b.isConnected || q.b.disabled) return;
  ultimoToque = performance.now(); q.b.click();
}, true);
addEventListener('click', e => { if (e.isTrusted && performance.now() - ultimoToque < 450) { e.preventDefault(); e.stopPropagation(); } }, true);

const teclas = new Set();
addEventListener('keydown', e => {
  if (!cidade || document.querySelector('dialog[open]') || /INPUT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); desfazer(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === ' ') { e.preventDefault(); if (!e.repeat) mudarVelocidade(velocidade ? 0 : ultimaVelocidade); }
  else if ('123'.includes(k)) mudarVelocidade([1, 2, 4][k - 1]);
  else if (k === 'escape') { if (arrasto) arrasto = null; else escolher('ver'); }
  else if (k === 'b') alternar('demolir');
  else if (k === 'q') virar(-1); else if (k === 'e') virar(1);
  else teclas.add(k);
});
addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => teclas.clear());
function moverComTeclas(dt) {
  const v = 700 * dt / camera.zoom, t = (...n) => n.some(k => teclas.has(k));
  if (t('a', 'arrowleft')) camera.x -= v; if (t('d', 'arrowright')) camera.x += v;
  if (t('w', 'arrowup')) camera.y -= v; if (t('s', 'arrowdown')) camera.y += v;
  if (teclas.size) prenderCamera();
}

// ---------- Painéis ----------

function mudarVelocidade(v) {
  velocidade = v; if (v) ultimaVelocidade = v;
  document.querySelectorAll('#velocidades button').forEach(b => b.classList.toggle('ativo', +b.dataset.v === v));
}
document.querySelectorAll('#velocidades button').forEach(b => b.onclick = () => { mudarVelocidade(+b.dataset.v); b.blur(); });

function mostrar(texto, tipo, i) {
  const caixa = $('mensagens'), igual = [...caixa.children].find(b => b.textContent === texto);
  if (igual) igual.remove();
  const b = document.createElement('button');
  b.textContent = texto; b.className = tipo === 'bom' ? 'tbom' : tipo || '';
  if (i == null) b.style.pointerEvents = 'none'; // deixa o dedo passar para o mapa
  const som = { festa: 'festa', estacao: 'estacao', missao: 'aviso', bom: 'aviso', gol: '', perigo: texto.startsWith('Incêndio') ? 'sirene' : 'erro' }[tipo]; if (som) Som.tocar(som, 0.6, 0, 0.8);
  if (tipo === 'festa') fogosAte = performance.now() + 5000;
  b.onclick = () => { if (i != null) { const x = i % TAM; [camera.x, camera.y] = centroTela(x, (i - x) / TAM); escolher('ver'); selecao = i; mostrarFicha(); } b.remove(); };
  caixa.append(b);
  while (caixa.children.length > (innerHeight < 520 ? 1 : celular ? 2 : 3)) caixa.firstChild.remove();
  setTimeout(() => b.remove(), 7000);
}
avisar = mostrar;

function atualizar() {
  const c = cidade, a = dados, o = a.orcamento;
  $('nome').textContent = c.nome; $('titulo').textContent = MARCOS[c.marco].titulo;
  $('dinheiro').textContent = reais(c.dinheiro); $('dinheiro').className = c.dinheiro < 0 ? 'ruim' : '';
  $('saldo').textContent = `${o.saldo >= 0 ? '+' : ''}${reais(o.saldo)}/dia`; $('saldo').className = o.saldo < 0 ? 'ruim' : 'bom';
  $('pop').textContent = num(a.pop);
  const prox = MARCOS[c.marco + 1]; $('proximo').textContent = prox ? `${prox.titulo}: ${num(prox.pop)}` : 'Título máximo!';
  $('feliz').textContent = a.pop ? `${num(a.felicidade)}%` : '—'; $('feliz').className = !a.pop ? '' : a.felicidade < 40 ? 'ruim' : a.felicidade > 65 ? 'bom' : '';
  $('desemprego').textContent = `Desemprego: ${num(a.desemprego * 100)}%`;
  $('transito').textContent = a.pop && a.vagas ? nomeTransito(a.transito) : '—';
  $('transito').className = !a.pop ? '' : a.transito >= 1.3 ? 'ruim' : a.transito >= 0.8 ? 'atencao' : '';
  $('lotacao').textContent = `${num(a.transito * 100)}% da capacidade`;
  for (const [id, uso, total] of [['Energia', a.energiaUso, a.energiaTotal], ['Agua', a.aguaUso, a.aguaTotal]]) {
    const tudo = id === 'Energia' ? total + a.compraLuz : total; $(id.toLowerCase()).textContent = `${num(uso)} / ${num(total)}`;
    const f = tudo ? uso / tudo : uso ? 1.1 : 0, m = $('m' + id);
    m.style.width = Math.min(100, f * 100) + '%'; m.style.background = f > 1.005 || (id === 'Energia' && a.semLuz) ? '#ff7d6e' : f > 0.85 || (id === 'Energia' && a.compraLuz > 1) ? '#ffc94a' : '';
  }
  for (const [id, v] of [['dRes', a.demanda.res], ['dCom', a.demanda.com], ['dInd', a.demanda.ind]]) {
    const e = $(id); e.style.height = Math.abs(v) * 50 + '%'; e.style.top = v >= 0 ? 50 - v * 50 + '%' : '50%';
  }
  const lib = Object.keys(TIPOS).filter(t => liberado(c, t)).length;
  if (lib !== popLiberada) { popLiberada = lib; montarFerramentas(); }
  $('verRede').classList.toggle('alerta', a.semLuz > 0); $('verRede2').classList.toggle('alerta', a.lixo.sacos > 0 || c.sujeira > 0.35);
  mostrarMissoes(); mostrarPlacar(); $('desfazer').hidden = !podeDesfazer();
  if (c.evento) mostrarEvento();
  if (selecao != null) mostrarFicha();
}

let htmlMissoes = '';
function mostrarMissoes() {
  const c = cidade, a = dados, n = t => a.conta[t] || 0;
  let html, titulo = 'Missões', conta = c.missoes.length;
  if (c.maiorPop < 60) {
    const lista = [
      ['Abra uma rua: escolha Rua e arraste no mapa', n('rua') + n('avenida') + n('expressa') >= 5, 'rua'],
      ['Coloque uma turbina eólica perto da rua', a.redes.some(r => r.energia > 0), 'eolica'],
      ["Coloque uma caixa d'água perto da rua", a.redes.some(r => r.agua > 0), 'caixa'],
      ['Coloque casas ao lado da rua', n('res') > 0, 'res'],
      ['Coloque lojas e fábricas', n('com') > 0 && n('ind') > 0, n('com') ? 'ind' : 'com'],
      ['Chegue a 60 moradores e vire uma Vila', false],
    ];
    const atual = lista.findIndex(p => !p[1]); titulo = 'Primeiros passos'; conta = `${lista.filter(p => p[1]).length}/6`;
    // No celular mostra só o passo atual, para não cobrir o mapa
    guia = lista[atual][2] || ''; const ver = celular ? [lista[atual]] : lista;
    html = `<ol>${ver.map(p => `<li class="${p[1] ? 'feito' : p === lista[atual] ? 'agora' : ''}">${p[2] && !p[1] ? `<button data-t="${p[2]}">${p[0]}</button>` : p[0]}</li>`).join('')}</ol>`;
  } else html = guia = '';
  if (c.fase) ({ titulo, html, conta } = mostrarFase());
  else html += c.missoes.map(m => {
    const d = MISSOES[m.id], v = Math.min(m.alvo, d.valor(c, a)), dias = Math.max(1, Math.ceil((m.ate - c.dia) / PASSOS_DIA));
    return `<button class="missao" data-t="${d.ver}"><small>${d.quem}</small><b>${d.texto(m.alvo)}</b><div class="trilho"><div style="width:${v / m.alvo * 100}%"></div></div><p><span>${num(v)} de ${num(m.alvo)}, ${dias > 1 ? `faltam ${dias} dias` : 'último dia'}</span><strong>${reais(m.premio)}</strong></p></button>`;
  }).join('') || (html ? '' : `<p style="margin:0;color:var(--apagado)">Nenhum pedido agora. Já cumpridas: ${c.feitas}.</p>`);
  if (!c.fase && c.maiorPop >= 60) { const p = proximaFesta(c), f = festaAgora(c); html += `<p class="agenda">${f ? `Hoje é festa: <b>${FESTAS[f.id].nome}</b>` : `Próxima festa: <b>${p.nome}</b>, ${p.falta > 1 ? `em ${p.falta} dias` : p.falta ? 'amanhã' : 'hoje'}`}</p>`; }
  if (html === htmlMissoes) return;
  // Ao virar Vila, recolhe o painel no celular para liberar o mapa
  if (titulo === 'Missões' && $('tituloMissoes').textContent !== titulo && celular) $('missoes').classList.add('fechada');
  $('corpoMissoes').innerHTML = htmlMissoes = html; $('tituloMissoes').textContent = titulo; $('contaMissoes').textContent = conta;
  if ($('verFase')) $('verFase').onclick = () => explicarFase(cidade.fase.id);
  marcarGuia(); $('corpoMissoes').querySelectorAll('li button').forEach(b => b.onclick = () => escolher(b.dataset.t));
  $('corpoMissoes').querySelectorAll('.missao').forEach(b => b.onclick = () => { if (!TIPOS[b.dataset.t] || liberado(cidade, b.dataset.t)) escolher(b.dataset.t); });
}
$('cabMissoes').onclick = () => $('cabMissoes').setAttribute('aria-expanded', !$('missoes').classList.toggle('fechada'));

function mostrarEvento() {
  const d = $('evento'), c = cidade, e = EVENTOS[c.evento]; if (d.open || document.querySelector('dialog[open]')) return;
  if (!e) { c.evento = null; return; }
  if (e.comeca && !c.eventoVisto) e.comeca(c); c.eventoVisto = true; arrasto = null;
  d.innerHTML = `<div class="faixaEvento ${e.cor}"><small>Acontecimento</small><h2>${e.titulo}</h2></div><div class="corpoEvento"><p>${e.texto}</p>${e.opcoes.map((o, k) => {
    const v = custoOpcao(c, dados, o); return `<button class="opcao" data-k="${k}" ${v > 0 && c.dinheiro < v ? 'disabled' : ''}><b>${o.nome}</b><em>${v > 0 ? reais(v) : v < 0 ? '+' + reais(-v) : 'Grátis'}</em>${o.nota ? `<small>${o.nota}</small>` : ''}</button>`; }).join('')}</div>`;
  d.querySelectorAll('.opcao').forEach(b => b.onclick = () => {
    const frase = decidir(c, dados, +b.dataset.k); if (!frase) return;
    c.eventoVisto = false; if (c.fogos) { fogosAte = performance.now() + 9000; c.fogos = false; }
    d.close(); dados = analisar(c); atualizar(); mostrar(frase); salvar();
  });
  d.showModal();
}
$('evento').addEventListener('cancel', e => e.preventDefault());

let htmlFicha = '';
function mostrarFicha() {
  if (certeza !== selecao) certeza = null;
  const f = $('ficha'), i = selecao;
  f.hidden = i == null;
  if (i == null) { htmlFicha = ''; return; }
  if (!liberada(cidade, i)) return fichaTerreno(f, regiaoDe(i));
  const p = cidade.cel[i], a = dados, linhas = [], sim = v => v ? '<span class="bom">Sim</span>' : '<span class="ruim">Não</span>';
  let titulo = ['Gramado', 'Água doce', 'Bosque', 'Mar'][cidade.terreno[i]], desc = '', dica = '';
  if (p) {
    const t = TIPOS[p.t]; titulo = t.zona ? nomePredio(p) : t.via && ehAgua(cidade.terreno[i]) ? 'Ponte' : t.nome; desc = descricaoPredio(p);
    const f = forca(p), epoca = t.sazonal ? SAZONAL[numeroEstacao(cidade)] : 1, cheio = v => num(v * f);
    if (t.zona && p.n) linhas.push(['Nível', `${p.n} de ${NIVEL_MAX}`]); else if (!t.zona && !ehChao(p) && !(p.obra && !p.obra.para)) linhas.push(['Nível', `${p.n + 1} de ${NIVEL_OBRA_MAX}`]);
    if (p.obra) linhas.push(['Obra', esperando(cidade, p) ? `Esperando o ${p.obra.trem ? 'trem' : 'caminhão'}` : etapaDe(andamento(cidade, p))], ...(esperando(cidade, p) ? [['Material chega em', emHoras(p.obra.ini)]] : []), ['Fica pronta em', tempoDeObra(p)]);
    if (p.t === 'res') { linhas.push(['Moradores', MORADORES[p.n]]); if (p.n) linhas.push(['Satisfação', num(a.feliz[i]) + '%'], ['Ida ao trabalho', a.semCaminho[i] ? 'Sem caminho' : a.vagas ? nomeTransito(a.atraso[i]) : 'Sem empregos'], ['Transporte', a.onibus[i] < 0.5 ? 'Metrô' : a.onibus[i] < 1 ? 'Ônibus' : 'Só carro']); }
    if (t.via) linhas.push(['Pistas', `${t.pistas} (${t.pistas / 2} por sentido)`], ['Movimento por dia', `${num(a.fluxo[i])} de ${t.via} pessoas`], ['Trânsito', nomeTransito(a.lotacao[i])], ...(p.tr ? [['Cruzamento', 'Linha de trem']] : []));
    const pedido = chamadoEm(cidade, i), so = baseDe(p.t);
    if (pedido) linhas.unshift(['Chamado', SOCORRO[pedido.tipo].pedido], [SOCORRO[pedido.tipo].nome, pedido.cam ? `Chega em ${emHoras(pedido.chega)}` : 'Nenhuma equipe livre']);
    if (so && funciona(p)) linhas.push([so === 'saude' ? 'Ambulâncias livres' : so === 'crime' ? 'Viaturas livres' : 'Caminhões livres', `${Math.max(0, equipes(p) - naRua(cidade, i))} de ${equipes(p)}`]);
    if (t.via && a.alagado[i]) linhas.push(['Água na rua', num(a.alagado[i] * 100) + '%']);
    if (p.t === 'estacaoTrem' && !p.obra) { const l = a.linhas.find(l => l.paradas.some(q => q.i === i)); linhas.push(['Linha', l ? `${l.paradas.length} estações` : 'Sem ligação']); }
    if (VAGAS[p.t]) linhas.push(['Vagas de emprego', VAGAS[p.t][p.n]]);
    if (t.vagas) linhas.push(['Vagas de emprego', cheio(t.vagas)]);
    if (t.faz) { linhas.push(['Fabrica por dia', `${cheio(t.faz[1])} ${ITENS[t.faz[0]].nome.toLowerCase()}`]); if (t.usa) linhas.push(['Gasta por dia', Object.entries(t.usa).map(([k, v]) => `${cheio(v * t.faz[1])} ${ITENS[k].nome.toLowerCase()}`).join(', ')]); }
    if (p.t === 'com' && p.n) linhas.push(['Fabrica', 'Mercadorias']);
    if (t.exporta) linhas.push(['Vende por dia', reais(t.exporta * f)]);
    if (t.energia) { const g = t.energia * f * rendimento(cidade, p.t), k = fonteDe(p.t); linhas.push(['Gera agora', num(g)], [k === 'sol' ? 'Ao meio-dia' : k === 'vento' ? 'Com vento médio' : k === 'lixo' ? 'Com lixo de sobra' : 'Capacidade', k === 'sol' ? num(t.energia * f * estacaoDe(cidade).solar * (1 + 0.7 * realismo(cidade))) : cheio(t.energia)]); }
    if (t.guardaLuz) linhas.push(['Carga', num(a.guardaLuz ? cidade.bateria / a.guardaLuz * 100 : 0) + '%'], ['Devolve até', cheio(t.potLuz) + ' de energia'], ['Agora', a.fluxoBateria > 1 ? 'Carregando' : a.fluxoBateria < -1 ? 'Alimentando a cidade' : 'Em espera']);
    if (p.t === 'subestacao') linhas.push(['Vende agora', num(a.vendaLuz)], ['Compra agora', num(a.compraLuz)], ['Conta por dia', reais(cidade.mediaLuz)]);
    if (t.enche) linhas.push(['Espaço usado', num(cheioDe(p) * 100) + '%'], ['Cabem', cheio(t.enche) + ' toneladas'], ['Recebe por dia', `até ${cheio(t.recebe)} t`]);
    if (t.coleta) linhas.push(['Caminhões', Math.min(4, 1 + Math.ceil(p.n / 2))]); if (t.recicla) linhas.push(['Recicla por dia', `até ${cheio(t.recicla)} t`]); if (t.queima) linhas.push(['Queima por dia', `até ${cheio(t.queima)} t`]);
    if (t.trata) linhas.push(['Trata esgoto', cheio(t.trata)], ['Esgoto da cidade', num(a.esgoto.gera)], ['Água dos rios', nomeAgua(cidade.sujeira)]);
    if (ESTADIOS[p.t] && !p.obra) linhas.push(['Lugares', num(ESTADIOS[p.t] * f)], ['Próximo jogo', temJogo(cidade) ? 'Hoje, 16h' : (d => d === 1 ? 'Amanhã' : `Em ${d} dias`)(DIAS_JOGO - diaDe(cidade) % DIAS_JOGO)], ['Vitórias, empates, derrotas', cidade.time.join(', ')]);
    if (t.zona && p.n && cidade.maiorPop >= LIXO_DESDE) linhas.push(['Lixo', p.lx > 1 ? '<span class="ruim">Acumulado</span>' : a.recolhido[i] ? 'Recolhido' : '<span class="ruim">Sem coleta</span>']); if (t.agua) linhas.push(['Fornece água', cheio(t.agua)]);
    if (t.guarda) linhas.push(['Guarda a mais', cheio(t.guarda) + ' de cada']); if (raioDe(p)) linhas.push(['Alcance', raioDe(p) + ' quadros']);
    if (!t.energia && !t.agua && !ehChao(p) && !t.semRede && (t.zona || funciona(p))) linhas.push(['Tem energia', sim(a.energia[i])], ['Tem água', sim(a.agua[i])]);
    if (t.alegra) linhas.push(['Satisfação da cidade', '+' + (t.alegra * f * epoca).toLocaleString('pt-BR', { maximumFractionDigits: 1 })]); if (t.turismo) linhas.push(['Turismo por dia', reais(t.turismo * f * epoca) + (t.sazonal ? ` (${estacaoDe(cidade).nome.toLowerCase()})` : '')]);
    if (t.manut) linhas.push(['Manutenção por dia', reais(manutDe(p))]);
    dica = p.fogo ? (pedido && pedido.cam ? 'Está pegando fogo! Os bombeiros estão a caminho.' : 'Está pegando fogo! Sem bombeiros que cheguem pela rua, o prédio será danificado.') : conselho(i, p, a);
  }
  if (!ehAgua(cidade.terreno[i])) linhas.push(['Valor do terreno', num(a.valor[i])], ['Poluição', num(a.poluicao[i])]);
  const html = `<button class="x" id="fecharFicha" aria-label="Fechar">×</button><h2>${titulo}</h2>${desc ? `<p>${desc}</p>` : ''}${p && p.obra ? `<div class="trilho obra"><div style="width:${andamento(cidade, p) * 100}%"></div></div>` : ''}${quadroNivel(i, p)}${acoesObra(i, p)}${dica ? `<p class="dica">${dica}</p>` : ''}<dl>${linhas.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${p && p.fogo ? `<button class="principal" id="brigada">Chamar brigada vizinha (${reais(CUSTO_BRIGADA)})</button>` : ''}`;
  if (html === htmlFicha) return;
  f.innerHTML = htmlFicha = html;
  $('fecharFicha').onclick = () => { selecao = null; mostrarFicha(); };
  const agir = (id, f) => { if ($(id)) $(id).onclick = f; }, usarAqui = t => { ferramenta = t; obra([i]); escolher('ver'); selecao = t === 'demolir' ? null : i; mostrarFicha(); };
  agir('btMudar', () => { const m = p.fogo ? 'Apague o incêndio antes' : cidade.dinheiro < custoMover(cidade, i) ? 'Dinheiro insuficiente' : null; if (m) mostrar(m + '.', 'perigo'); else comecarMudanca(i); });
  agir('btSubir', () => { const m = motivoEvoluir(cidade, dados, i); if (m) mostrar(m + '.', 'perigo'); else { ferramenta = 'evoluir'; obra([i]); escolher('ver'); selecao = i; mostrarFicha(); } });
  agir('btComprar', () => { const falta = faltando(cidade, materialEvoluir(p)); for (const k in falta || {}) { const m = negociar(cidade, k, falta[k]); if (m) { mostrar(m + '.', 'perigo'); break; } } atualizar(); mostrarFicha(); });
  // Demolir pede um segundo toque
  agir('btDemolir', () => { if (p && certeza !== i) { certeza = i; mostrarFicha(); } else { usarAqui('demolir'); mostrar('Demolido. O botão amarelo desfaz.'); } });
  if ($('brigada')) $('brigada').onclick = () => { if (chamarBrigada(cidade, i)) { mostrar('A brigada apagou o incêndio.', 'bom'); atualizar(); } else mostrar('Dinheiro insuficiente.', 'perigo'); };
}
const emHoras = passo => { const h = Math.max(1, Math.ceil((passo - cidade.dia) * 24 / PASSOS_DIA)); return h > 1 ? h + ' horas' : 'menos de 1 hora'; }, tempoDeObra = p => emHoras(p.obra.fim);
// O próximo nível: quanto custa, que materiais usa e o que ainda falta
function quadroNivel(i, p) {
  if (!p || p.t === 'trilho' || p.obra || (TIPOS[p.t].zona && !p.n)) return '';
  const t = TIPOS[p.t], prox = proximaVia(p); if (t.via ? !prox : p.n >= nivelMaximo(p)) return '';
  const mat = materialEvoluir(p), falta = faltando(cidade, mat), motivo = motivoEvoluir(cidade, dados, i), n = p.n + 1, z = { res: [MORADORES, 'moradores'], com: [VAGAS.com, 'vagas'], ind: [VAGAS.ind, 'vagas'] }[p.t];
  const titulo = t.via ? `Aumentar para ${TIPOS[prox].pistas} pistas` : `Subir para o nível ${t.zona ? n : n + 1}`;
  const ganho = t.via ? `aguenta ${num(TIPOS[prox].via)} pessoas` : z ? `mais ${z[0][n] - z[0][p.n]} ${z[1]}` : ganhoDaObra(p);
  const itens = Object.entries(mat).map(([k, v]) => `<span class="${cidade.estoque[k] >= v ? 'tem' : 'falta'}">${v} ${ITENS[k].nome.toLowerCase()}</span>`).join('');
  return `<div class="nivel"><button id="btSubir" class="principal" ${motivo ? 'aria-disabled="true"' : ''}>${titulo}<small>${reais(custoEvoluir(cidade, i))}, ${ganho}</small></button>${itens ? `<div class="itens">${itens}</div>` : ''}${falta ? `<button id="btComprar" class="secundario">Comprar o que falta<small>${reais(custoFalta(falta))}</small></button>` : motivo ? `<p>${motivo}.</p>` : ''}</div>`;
}
// O que muda no próximo nível de uma praça, usina, fábrica ou serviço
function ganhoDaObra(p) {
  const t = TIPOS[p.t];
  if (t.energia) return `mais ${num(t.energia * 0.5)} de energia`; if (t.agua) return `mais ${num(t.agua * 0.5)} de água`;
  if (t.guardaLuz) return 'guarda mais 50% de energia'; if (t.enche) return `cabem mais ${num(t.enche * 0.5)} toneladas`; if (t.recicla || t.queima) return `mais ${num((t.recicla || t.queima) * 0.5)} t por dia`; if (t.trata) return `trata mais ${num(t.trata * 0.5)}`; if (ESTADIOS[p.t]) return `mais ${num(ESTADIOS[p.t] * 0.5)} lugares`; if (p.t === 'coleta') return 'mais caminhões e alcance maior';
  if (t.faz) return `mais ${num(t.faz[1] * 0.5)} ${ITENS[t.faz[0]].nome.toLowerCase()} por dia`; if (t.guarda) return `guarda mais ${t.guarda / 2} de cada`;
  if (baseDe(p.t)) return `mais um veículo e alcance de ${raioDe(p) + 1} quadros`; if (p.t === 'canteiro') return 'obras ainda mais rápidas'; if (p.t === 'estacaoTrem') return 'trem mais rápido e alcance maior';
  if (t.raio) return `alcance de ${raioDe(p) + 1} quadros`; if (t.turismo) return `mais ${reais(t.turismo * 0.5)} de turismo`; if (t.exporta) return `mais ${reais(t.exporta * 0.5)} por dia`;
  return t.alegra ? 'moradores mais satisfeitos' : 'mais movimento e empregos';
}
// Cartão de um terreno que ainda não é da cidade
function fichaTerreno(f, r) {
  const preco = precoRegiao(cidade), vizinha = regiaoVizinha(cidade, r), t = [0, 0, 0, 0]; for (let i = 0; i < TAM * TAM; i++) if (regiaoDe(i) === r) t[cidade.terreno[i]]++;
  const html = `<button class="x" id="fecharFicha" aria-label="Fechar">×</button><h2>${NOMES_REGIAO[r]}</h2><p>${vizinha ? 'Este terreno está à venda. Depois da compra, você pode construir nele.' : 'Fica longe demais. Compre primeiro um terreno vizinho ao seu.'}</p><dl><dt>Tamanho</dt><dd>${LADO_REGIAO} × ${LADO_REGIAO} quadros</dd><dt>Terra firme</dt><dd>${num((t[0] + t[2]) / 4)}%</dd>${t[1] ? `<dt>Rio e lagos</dt><dd>${num(t[1] / 4)}%</dd>` : ''}${t[3] ? `<dt>Mar</dt><dd>${num(t[3] / 4)}%</dd>` : ''}</dl>${vizinha ? `<button class="principal" id="btTerreno">Comprar por ${reais(preco)}</button>${cidade.dinheiro < preco ? `<p class="dica">Faltam ${reais(preco - cidade.dinheiro)}.</p>` : ''}` : ''}`;
  if (html === htmlFicha) return; f.innerHTML = htmlFicha = html;
  $('fecharFicha').onclick = () => { selecao = null; mostrarFicha(); };
  if (vizinha) $('btTerreno').onclick = () => { const m = comprarRegiao(cidade, r); if (m) return mostrar(m + '.', 'perigo'); selecao = null; feitasAntes.length = 0; mostrar(`${NOMES_REGIAO[r]} agora faz parte da cidade!`, 'festa'); atualizar(); mostrarFicha(); salvar(); };
}
function acoesObra(i, p) {
  const custo = custoDemolir(cidade, i), l = [];
  if (p && !ehChao(p) && !p.obra) l.push(`<button id="btMudar">Mudar de local<small>${reais(custoMover(cidade, i))}</small></button>`);
  if (custo) l.push(`<button id="btDemolir" class="tirar ${certeza === i ? 'certeza' : ''}">${certeza === i ? 'Demolir mesmo?' : p ? 'Demolir' : 'Derrubar árvores'}<small>${certeza === i ? 'Toque de novo' : reais(custo)}</small></button>`);
  return l.length ? `<div class="acoesObra">${l.join('')}</div>` : '';
}
// Explica por que um prédio não cresce
function conselho(i, p, a) {
  if (TIPOS[p.t].via && a.alagado[i]) return 'Rua alagada: quase ninguém passa. Uma galeria de chuva ou um piscinão por perto evita isso.';
  if (a.escuro[i] && !ehChao(p) && !TIPOS[p.t].semRede) return 'Apagão causado por um raio. A equipe da luz sai da usina mais próxima. Um para-raios por perto evita outro.';
  if (TIPOS[p.t].drena) return emTempestade(cidade) ? 'As ruas dentro do círculo estão protegidas.' : 'Protege as ruas dentro do círculo quando vier uma tempestade.';
  if (TIPOS[p.t].via) return a.lotacao[i] < 0.8 ? '' : p.t === 'expressa' ? 'Via cheia. Abra outro caminho ou coloque ônibus, metrô ou trem perto das casas.' : 'Gente demais para poucas pistas. Aumente as pistas, abra outro caminho ou coloque ônibus, metrô ou trem perto das casas.';
  if (p.t === 'trilho') return a.linhas.length ? 'Os trens param em todas as estações ligadas por este trilho.' : 'Encoste duas estações de trem neste trilho para o trem começar a circular.';
  if (p.obra && esperando(cidade, p)) return `O material está a caminho. Se demorar muito, ${p.obra.trem ? 'melhore a estação de trem' : 'alivie o trânsito, faça a fábrica mais perto ou ligue as duas pontas por trem'}.`;
  if (p.t === 'estacaoTrem' && !p.obra && !a.linhas.some(l => l.paradas.some(q => q.i === i))) return 'Ainda sem trem. Encoste um trilho nesta estação e ligue a outra estação.';
  if (TIPOS[p.t].grupo === 'Praia') return ['', 'Alta temporada: a praia está lotada.', '', 'No inverno pouca gente vai à praia. O movimento volta na primavera.'][numeroEstacao(cidade)];
  if (p.obra) return p.obra.para ? 'O prédio está crescendo. Quem já mora ou trabalha aqui continua normalmente.' : 'Começa a funcionar quando a obra terminar. Canteiros de obras deixam tudo mais rápido.';
  if (TIPOS[p.t].cob === 'praca') return '';
  if (a.rede[i] < 0) return `Longe demais da rua. O limite é de ${ALCANCE_RUA} quadros.`;
  if (p.t === 'solar' && a.energiaTotal < a.energiaUso) return 'Usinas solares não trabalham à noite. Um banco de baterias guarda a sobra do dia.';
  if (p.t === 'incinerador' && cidade.queima < 0.2) return 'Quase não chega lixo aqui. A usina precisa dele para gerar energia.';
  if (TIPOS[p.t].enche) return cheioDe(p) >= 1 ? 'Cheio: não recebe mais nada. Suba o nível ou construa outro.' : a.lixo.enterra > 0.1 && a.lixo.vida < 5 ? `No ritmo de hoje, enche em ${num(Math.max(1, a.lixo.vida))} dias. Reciclagem e usina de lixo fazem durar mais.` : '';
  const t = TIPOS[p.t]; if (t.energia || t.agua || t.semRede) return '';
  if (!a.energia[i]) return 'Falta energia nesta rede de ruas. Construa mais uma usina ligada a ela.';
  if (!a.agua[i]) return "Falta água nesta rede de ruas. Construa mais uma caixa d'água ligada a ela.";
  if (a.semCaminho[i]) return 'Os moradores não conseguem chegar ao trabalho. Ligue esta rua às lojas e fábricas.';
  if (a.atraso[i] >= 1.1) return 'Os moradores perdem tempo no trânsito. Veja o mapa de trânsito para achar o trecho cheio.';
  if (t.usa) { const f = Object.keys(t.usa).find(k => cidade.estoque[k] < 1); if (f) return `Parada por falta de ${ITENS[f].nome.toLowerCase()}. Produza mais ou compre no Estoque.`; }
  if (t.faz && cidade.estoque[t.faz[0]] >= capacidade(cidade)) return 'O estoque está cheio. Venda uma parte ou construa um armazém.';
  if (t.zona && p.lx > 1) return a.coleta[i] ? 'O lixo se acumula porque os destinos estão no limite. Construa outro aterro, reciclagem ou usina de lixo.' : 'Nenhum caminhão de lixo passa aqui. Construa uma central de coleta por perto.';
  if (!t.zona || p.n > 3) return '';
  if (a.demanda[p.t] <= 0) return { res: 'Pouca procura por moradia. Crie empregos, melhore a satisfação ou baixe o imposto.', com: 'Pouca procura por lojas. Atraia mais moradores.', ind: 'Pouca procura por fábricas. Atraia mais moradores.' }[p.t];
  if (p.n === 0) return 'Tudo certo por aqui. Logo alguém se muda.';
  if (p.t === 'ind') return 'Com escola, polícia e bombeiros por perto, cresce sozinha até o nível 4. Depois, use o botão de subir.';
  const alvo = VALOR_DO_NIVEL(p.n + 1) + 4;
  return a.valor[i] >= alvo ? 'O bairro é valorizado. Até o nível 4, o prédio cresce sozinho em breve.' : `Para crescer sozinho, o terreno precisa valer ${alvo}. Praças, escola e hospital ajudam; poluição atrapalha.`;
}

function abrirOrcamento() {
  const d = $('orcamento'), nomes = { res: 'Residencial', com: 'Comercial', ind: 'Industrial' };
  const contas = () => {
    const o = dados.orcamento, l = (k, v, cl = '') => `<dt class="${cl}">${k}</dt><dd class="${cl} ${v < 0 ? 'ruim' : ''}">${reais(v)}</dd>`;
    $('contas').innerHTML = Object.keys(nomes).map(k => l(`Imposto ${nomes[k].toLowerCase()}`, o[k])).join('') + (o.turismo ? l('Turismo', o.turismo) : '') + (o.exporta ? l('Petróleo', o.exporta) : '') + (o.recicla > 0.5 ? l('Venda de recicláveis', o.recicla) : '') + (o.luz > 0.5 ? l('Venda de energia', o.luz) : o.luz < -0.5 ? l('Compra de energia', o.luz) : '') + Object.entries(o.gastos).map(([k, v]) => l(k, -v)).join('') + (o.parcela ? l(`Empréstimo (${cidade.parcelas} parcelas)`, -o.parcela) : '') + l('Saldo do dia', o.saldo, 'total');
    $('emprestar').disabled = cidade.parcelas > 0;
  };
  d.innerHTML = `<h2>Orçamento da prefeitura</h2><h3>Impostos</h3>${Object.keys(nomes).map(k => `<label class="imposto">${nomes[k]}<input type="range" min="0" max="20" value="${cidade.impostos[k]}" data-k="${k}"><output>${cidade.impostos[k]}%</output></label>`).join('')}
    <h3>Contas do dia</h3><p style="margin:0">O dinheiro entra em ${FECHAMENTOS} partes, uma a cada 6 horas do jogo.</p><dl class="contas" id="contas"></dl><h3>Empréstimo</h3><p style="margin:0 0 8px">Receba ${reais(EMPRESTIMO.valor)} e pague ${EMPRESTIMO.parcelas} parcelas de ${reais(EMPRESTIMO.parcela)}, uma a cada 6 horas do jogo.</p><button class="secundario" id="emprestar">Pegar empréstimo</button>
    <div class="acoes"><button class="principal" id="fecharOrc">Fechar</button></div>`;
  d.querySelectorAll('input').forEach(e => e.oninput = () => { cidade.impostos[e.dataset.k] = +e.value; e.nextElementSibling.textContent = e.value + '%'; dados = analisar(cidade); contas(); atualizar(); });
  $('emprestar').onclick = () => { pegarEmprestimo(cidade); dados = analisar(cidade); contas(); atualizar(); };
  $('fecharOrc').onclick = () => d.close();
  contas(); d.showModal();
}
$('abrirOrcamento').onclick = abrirOrcamento;
$('orcamento').addEventListener('close', salvar);

// Materiais guardados: o que entra, o que sai, comprar e vender
function abrirEstoque() {
  const d = $('estoque');
  const linhas = () => {
    const r = ritmo(cidade, dados), cap = capacidade(cidade);
    d.innerHTML = `<h2>Estoque da cidade</h2><p>Fazendas, minas e fábricas da aba Produção enchem o estoque. As obras gastam. Cabem ${num(cap)} de cada item.</p><div class="itensEstoque">${Object.entries(ITENS).map(([k, t]) => { const q = Math.floor(cidade.estoque[k]), v = r[k]; return `<div class="item"><i style="background:${CORES_ITEM[k]}"></i><b>${t.nome}</b><span>${num(q)}<small class="${v > 0.5 ? 'bom' : v < -0.5 ? 'ruim' : ''}">${Math.abs(v) < 0.5 ? 'parado' : (v > 0 ? '+' : '−') + num(Math.abs(v)) + ' por dia'}</small></span><div class="trilho"><div style="width:${Math.min(100, q / cap * 100)}%"></div></div><button data-k="${k}" data-q="10" ${cidade.dinheiro < precoCompra(k) * 10 || q >= cap ? 'disabled' : ''}>Comprar 10<small>${reais(precoCompra(k) * 10)}</small></button><button data-k="${k}" data-q="-10" ${q < 1 ? 'disabled' : ''}>Vender ${q && q < 10 ? q : 10}<small>+${reais(precoVenda(cidade, k) * (q && q < 10 ? q : 10))}</small></button></div>`; }).join('')}</div><div class="acoes"><button class="principal" id="fecharEst">Fechar</button></div>`;
    d.querySelectorAll('.item button').forEach(b => b.onclick = () => { const y = d.scrollTop, m = negociar(cidade, b.dataset.k, +b.dataset.q); if (m) mostrar(m + '.', 'perigo'); dados = analisar(cidade); atualizar(); linhas(); d.scrollTop = y; });
    $('fecharEst').onclick = () => d.close();
  };
  linhas(); d.showModal();
}
const CORES_ITEM = { madeira: '#a8794f', pedra: '#a39c8e', ferro: '#8f4a34', tijolo: '#b8593f', aco: '#8f9aa4', vidro: '#8fd0dc', moveis: '#7d4a3a', mercadorias: '#5f87c4', graos: '#d3ab45', leite: '#eef1ee', peixe: '#6f9fb4', alimentos: '#d08a3c' };
$('btEstoque').onclick = abrirEstoque;
$('estoque').addEventListener('close', salvar);

function decretarFalencia() {
  try { localStorage.removeItem(cidade.fase ? CHAVE_FASE : CHAVE); } catch { /* nada salvo */ }
  $('falencia').innerHTML = `<h2>A prefeitura faliu</h2><p>${seguro(cidade.nome)} acumulou uma dívida grande demais. No auge, chegou a ${num(cidade.maiorPop)} moradores.</p><p>Na próxima, espere os impostos entrarem antes de abrir serviços caros.</p><div class="acoes"><button class="principal" id="recomecar">Começar de novo</button></div>`;
  $('recomecar').onclick = () => { $('falencia').close(); abrirMenu(); };
  $('falencia').addEventListener('cancel', e => e.preventDefault());
  $('falencia').showModal();
}

function verCamada(k) {
  camadaAtual = camadaAtual === k ? '' : k; const c = CAMADAS[camadaAtual];
  $('legenda').hidden = !c; $('btCamadas').classList.toggle('ativo', !!c); $('camadas').hidden = true;
  if (c) $('legenda').innerHTML = `<b>${c.nome}</b><div class="faixa" style="background:linear-gradient(90deg,${c.cores.join(',')})"></div><div class="pontas"><span>${c.de}</span><span>${c.ate}</span></div>`;
}
$('btCamadas').onclick = () => {
  if (camadaAtual) return verCamada('');
  $('camadas').innerHTML = Object.keys(CAMADAS).map(k => `<button data-k="${k}">${CAMADAS[k].nome}</button>`).join('');
  $('camadas').querySelectorAll('button').forEach(b => b.onclick = () => verCamada(b.dataset.k));
  $('camadas').hidden = !$('camadas').hidden;
};
$('verTransito').onclick = () => verCamada('transito');
$('verRede').onclick = $('verRede2').onclick = () => verCamada('rede');
const mostrarSom = () => { document.body.classList.toggle('semSom', !Som.ligado); };
$('som').onclick = () => { Som.alternar(); mostrarSom(); mostrar(Som.ligado ? 'Som ligado.' : 'Som desligado.'); }; mostrarSom();
addEventListener('click', e => { if (e.target.closest && e.target.closest('button') && e.target.closest('button').id !== 'desfazer') Som.tocar('clique', 0.5); });
$('mais').onclick = () => aproximar(1.3, innerWidth / 2, innerHeight / 2);
$('menos').onclick = () => aproximar(1 / 1.3, innerWidth / 2, innerHeight / 2);

// Cena noturna da tela inicial, feita com os próprios prédios do jogo
function pintarCapa() {
  const cv = $('capa'), g = cv.getContext('2d'), ceu = g.createLinearGradient(0, 0, 0, 420);
  g.setTransform(1, 0, 0, 1, 0, 0); ceu.addColorStop(0, '#1b2733'); ceu.addColorStop(0.55, '#5a5560'); ceu.addColorStop(1, '#c98a5e'); g.fillStyle = ceu; g.fillRect(0, 0, 960, 420);
  g.fillStyle = '#fff'; for (let k = 0; k < 50; k++) g.fillRect((k * 197) % 960, (k * 71) % 190, 2, 2);
  g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(790, 80, 30, 0, 7); g.fill();
  const fila = [['res', 9, 0], ['com', 11, 0], ['res', 10, 4], ['com', 10, 3], ['res', 11, 5], ['com', 9, 2]], meio = [['com', 5, 0], ['res', 6, 1], ['com', 5, 1], ['res', 5, 3], ['com', 6, 2], ['res', 6, 2], ['com', 5, 4]], frente = [['res', 1, 0], ['com', 2, 0], ['res', 3, 1], ['com', 1, 0], ['res', 4, 0], ['com', 3, 0], ['res', 4, 2], ['com', 1, 2]];
  [[fila, 1.9, 325, 170, 60], [meio, 1.9, 372, 150, 10], [frente, 1.9, 425, 128, 30]].forEach(([l, e, y, passo, x0]) => l.forEach(([t, n, v], k) => { const img = imagemPredio(t, n, v, true); g.drawImage(img, x0 + k * passo - img.d.cx * e + 20, y - img.d.cy * e, img.d.l * e, img.d.a * e); }));
}

// ---------- Relógio ----------

let qualidade = 2, lentos = 0;
function ajustarTela() {
  const d = Math.min(qualidade, devicePixelRatio || 1);
  mapa.width = Math.round(innerWidth * d); mapa.height = Math.round(innerHeight * d);
}
addEventListener('resize', ajustarTela); ajustarTela();
addEventListener('pagehide', salvar);
document.addEventListener('visibilitychange', () => { if (document.hidden) salvar(); });

let minutoAntes = '';
function mostrarHora(h) {
  const min = Math.floor(h * 6) * 10, t = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  if (t === minutoAntes) return;
  minutoAntes = t; mostrarPlacar(); $('hora').textContent = t; $('data').innerHTML = `<span>Dia ${diaDe(cidade)}, </span>${festaAgora(cidade) ? FESTAS[cidade.festa.id].nome.replace(' da cidade', '') : cidade.chuva <= cidade.dia ? estacaoDe(cidade).nome : estacao === 3 ? 'Neve' : emTempestade(cidade) ? 'Tempestade' : 'Chuva'}`;
  $('astro').innerHTML = h >= 6 && h < 18.5
    ? '<circle cx="12" cy="12" r="5" fill="#ffd02e"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke="#ffd02e" stroke-width="2" stroke-linecap="round"/>'
    : '<path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z" fill="#e8eeff"/>';
}

// Trovoada: primeiro o clarão, depois o trovão, que demora mais quando o raio cai longe
let proximoRaio = 0;
aoCairRaio = i => { // este acertou de verdade: o risco desce até o prédio, se ele estiver na tela
  const [wx, wy] = centroTela(i % TAM, Math.floor(i / TAM)), x = (wx - camera.x) * camera.zoom / innerWidth + 0.5, y = (wy - alturaDe(cidade.cel[i]) - camera.y) * camera.zoom / innerHeight + 0.5;
  trovoada(novoRaio(performance.now() / 1000, x > 0 && x < 1 && y > 0.05 && y < 1 ? [x, y] : undefined)); proximoRaio = performance.now() + 7000;
};
function trovejar(ms) {
  if (!proximoRaio || ms - proximoRaio > 4000) { proximoRaio = ms + 2500 + Math.random() * 3000; return; }
  if (ms < proximoRaio) return;
  proximoRaio = ms + (9000 + Math.random() * 13000) * (emTempestade(cidade) ? 0.5 : 1); trovoada(novoRaio(ms / 1000));
}
function trovoada(r) {
  const longe = r.risco ? 0.25 + Math.random() * 0.6 : 1 + Math.random() * 1.6;
  setTimeout(() => Som.tocar('trovao', r.risco ? 1.5 : 1, r.x * 2 - 1, 1), longe * 1000);
}
let anterior = 0, ultimoSom = 0;
function quadro(ms) {
  requestAnimationFrame(quadro);
  const bruto = (ms - anterior) / 1000, dt = Math.min(0.1, bruto); anterior = ms;
  // Aparelho lento: desenha com menos pontos, para continuar fluido
  if (cidade && bruto < 0.5) { lentos = limitar(lentos + (bruto > 0.034 ? 1 : -0.7), 0, 90); if (lentos >= 90 && qualidade > 1) { qualidade -= 0.5; lentos = 0; ajustarTela(); } else if (lentos >= 90 && qualidade === 1 && bruto > 0.06 && (devicePixelRatio || 1) >= 1) { qualidade = 0.8; ajustarTela(); } }
  if (!cidade) return;
  const parado = velocidade === 0 || !!document.querySelector('dialog[open]') || !$('deitar').hidden;
  if (!parado && !cidade.falida) {
    acumulado += dt * velocidade / SEGUNDOS_PASSO;
    let passou = false;
    while (acumulado >= 1) { acumulado--; dados = passarDia(cidade, dados); passou = true; if (cidade.dia % 10 === 0) salvar(); if (cidade.falida || cidade.evento) break; }
    if (acumulado >= 1) acumulado = 0;
    if (passou) atualizar();
    if (cidade.falida) decretarFalencia();
    moverVida(cidade, dados, dt * [0, 1, 1.5, 0, 2.2][velocidade], horaDe(cidade, acumulado));
    moverBarcos(cidade, dados, dt * [0, 1, 1.5, 0, 2.2][velocidade]);
  }
  moverComTeclas(dt);
  if (giro !== giroAlvo && !pinca) mudarGiro(Math.abs(giroAlvo - giro) < 0.002 ? giroAlvo : giro + (giroAlvo - giro) * Math.min(1, dt * 7));

  if (numeroEstacao(cidade) !== estacao) { mudarEstacao(numeroEstacao(cidade)); chaoMudou = true; montarFerramentas(); minutoAntes = ''; }
  if (ferramenta === 'mover' && !cidade.cel[movendo]) escolher('ver');
  const hora = horaDe(cidade, acumulado); mostrarHora(hora);
  if (cidade.chuva > cidade.dia && estacao !== 3 && !parado) trovejar(ms);
  if (ms - ultimoSom > 250) { ultimoSom = ms; Som.ambiente({ chuva: cidade.chuva > cidade.dia && estacao !== 3, noite: escuridao(hora), hora, estacao, parado, zoom: camera.zoom, tempestade: emTempestade(cidade), socorro: carga.filter(k => k.socorro), festa: enfeiteDe(cidade), jogo: cidade.jogo && cidade.jogo.fase === 1 && temJogo(cidade) ? dados.arenas.map(i => ({ i })) : [], carros, gente, trens, naTela: k => naTela(k.i) }); }
  const extra = { camada: camadaAtual, selecao: ferramenta === 'mover' ? movendo : selecao, fracao: acumulado, regiao: selecao != null && !liberada(cidade, selecao) ? regiaoDe(selecao) : -1, hora, chuva: cidade.chuva > cidade.dia, fogos: Math.max(fogosAte - ms, horaDosFogos(cidade, hora) ? 1 : 0) }, et = $('etiqueta');
  if (selecao != null && cidade.cel[selecao]) { const r = raioDe(cidade.cel[selecao]); if (r) extra.raio = { x: selecao % TAM, y: Math.floor(selecao / TAM), r }; }
  let texto = '';
  if (pendente) { const i = pendente[0]; extra.previa = { lista: pendente, ok: podeNoTerreno, tipo: tipoAtual(), predio: ferramenta === 'mover' ? cidade.cel[movendo] : null }; if (TIPOS[tipoAtual()].raio) extra.raio = { x: i % TAM, y: Math.floor(i / TAM), r: TIPOS[tipoAtual()].raio }; }
  else if (ferramenta !== 'ver' && mouse && !(arrasto && arrasto.tipo === 'camera')) {
    const lista = alcance(), dem = ferramenta === 'demolir', sobe = ferramenta === 'evoluir', bons = lista.filter(podeNoTerreno);
    const custo = bons.reduce((s, i) => s + custoAqui(i), 0);
    extra.previa = { lista, ok: podeNoTerreno, demolir: dem, tipo: dem || sobe ? null : tipoAtual(), predio: ferramenta === 'mover' ? cidade.cel[movendo] : null };
    if (!dem && !sobe && lista.length === 1 && TIPOS[tipoAtual()].raio) extra.raio = { x: lista[0] % TAM, y: Math.floor(lista[0] / TAM), r: TIPOS[tipoAtual()].raio };
    if (bons.length) texto = reais(custo) + (lista.length > 1 ? ` (${bons.length} ${sobe && !ehVia(cidade.cel[bons[0]]) ? 'obras' : 'quadros'})` : sobe ? (m => m ? ' + ' + m : '')(listaMaterial(materialEvoluir(cidade.cel[lista[0]]))) : TIPOS[ferramenta] && TIPOS[ferramenta].mat ? ` + ${listaMaterial(TIPOS[ferramenta].mat)}` : '');
    else if (lista.length === 1 && !dem && (!sobe || cidade.cel[lista[0]])) texto = motivoAqui(lista[0]);
    et.className = (!bons.length || custo > cidade.dinheiro ? 'erro' : '') + (usaDedo ? ' dedo' : '');
    et.style.left = mouse.x + 'px'; et.style.top = mouse.y + 'px';
  }
  et.hidden = !texto; if (texto) et.textContent = texto;
  desenharCena(mapa, cidade, dados, ms / 1000, extra);
}
requestAnimationFrame(quadro);
abrirMenu();
