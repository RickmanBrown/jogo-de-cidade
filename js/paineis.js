// Painéis de energia, água e lixo, fases prontas e placar do jogo.

const decimal = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const abrirDialogo = (id, html) => { const d = $(id); d.innerHTML = html; if (!d.open) d.showModal(); const t = d.querySelector('h2'); t.tabIndex = -1; t.focus({ preventScroll: true }); d.scrollTop = 0; d.querySelectorAll('[data-fechar]').forEach(b => b.onclick = () => d.close()); d.querySelectorAll('[data-usar]').forEach(b => b.onclick = () => { d.close(); const t = b.dataset.usar; if (liberado(cidade, t)) escolher(t); else mostrar(`Para liberar ${TIPOS[t].nome}, chegue a ${num(TIPOS[t].libera)} moradores.`); }); d.querySelectorAll('[data-camada]').forEach(b => b.onclick = () => { d.close(); if (camadaAtual !== b.dataset.camada) verCamada(b.dataset.camada); }); return d; };
const sugerir = l => `<div class="sugestoes">${l.map(t => `<button data-usar="${t}"><canvas width="110" height="96" data-foto="${t}"></canvas><span>${TIPOS[t].nome}<small>${liberado(cidade, t) ? reais(TIPOS[t].custo) : num(TIPOS[t].libera) + ' moradores'}</small></span></button>`).join('')}</div>`;
const fotos = d => d.querySelectorAll('[data-foto]').forEach(cv => miniatura(cv, cv.dataset.foto));

// ---------- Energia ----------
// Áreas empilhadas: o que cada fonte deve gerar em um dia como hoje. Linha: o que a cidade gasta
function graficoDeEnergia(prev) {
  const L = 560, A = 210, x0 = 52, x1 = L - 8, y0 = 12, y1 = A - 24, usadas = Object.keys(FONTES).filter(k => prev.media[k] > 0.5), soma = q => usadas.reduce((s, k) => s + q[k], 0);
  const maximo = Math.max(10, ...prev.horas.map(q => Math.max(q.pede, soma(q)))), bruto = maximo / 4, dez = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].find(v => v * dez >= bruto) * dez, topo = Math.ceil(maximo / passo) * passo;
  const X = h => x0 + (x1 - x0) * h / 24, Y = v => y1 - (y1 - y0) * v / topo, base = prev.horas.map(() => 0); let areas = '', grade = '';
  for (let v = 0; v <= topo + 0.01; v += passo) grade += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${x0 - 7}" y="${Y(v) + 4}" text-anchor="end">${num(v)}</text>`;
  for (const k of usadas) { const de = base.slice(); prev.horas.forEach((q, h) => { base[h] += q[k]; }); areas += `<path fill="${FONTES[k].cor}" d="M${base.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`).join('L')}L${de.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`).reverse().join('L')}Z"/>`; }
  const linha = 'M' + prev.horas.map((q, h) => `${X(h).toFixed(1)},${Y(q.pede).toFixed(1)}`).join('L'), agora = horaDe(cidade);
  const svg = `<svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Previsão de energia nas 24 horas do dia" id="graficoLuz"><g class="grade">${grade}${[0, 6, 12, 18, 24].map(h => `<text x="${X(h)}" y="${A - 6}" text-anchor="${h ? h > 23 ? 'end' : 'middle' : 'start'}">${h}h</text>`).join('')}</g><g class="areas">${areas}</g><path class="halo" d="${linha}"/><path class="gasto" d="${linha}"/><g class="agora"><line x1="${X(agora)}" x2="${X(agora)}" y1="${y0}" y2="${y1}"/></g><g class="mira" visibility="hidden"><line y1="${y0}" y2="${y1}"/><circle r="4.5"/></g></svg><div id="dicaLuz" class="dicaGrafico" hidden></div>`;
  const ligar = () => {
    const s = $('graficoLuz'), d = $('dicaLuz'), mira = s.querySelector('.mira');
    const olhar = e => { const r = s.getBoundingClientRect(), h = limitar(Math.round(((e.clientX - r.left) / r.width * L - x0) / (x1 - x0) * 24), 0, 24), q = prev.horas[h]; mira.setAttribute('visibility', 'visible'); mira.firstChild.setAttribute('x1', X(h)); mira.firstChild.setAttribute('x2', X(h)); mira.lastChild.setAttribute('cx', X(h)); mira.lastChild.setAttribute('cy', Y(q.pede));
      d.hidden = false; d.innerHTML = `<b>${h} horas</b><span>Gasto <strong>${num(q.pede)}</strong></span><span>Usinas <strong>${num(soma(q))}</strong></span>${usadas.map(k => `<span><i style="background:${FONTES[k].cor}"></i>${FONTES[k].nome} <strong>${num(q[k])}</strong></span>`).join('')}`; d.style.left = limitar(X(h) / L * r.width - d.offsetWidth / 2, 0, r.width - d.offsetWidth) + 'px'; };
    s.onpointermove = s.onpointerdown = olhar; s.onpointerleave = () => { d.hidden = true; mira.setAttribute('visibility', 'hidden'); };
  };
  return { svg, ligar, usadas };
}
function abrirEnergia() {
  const c = cidade, a = dados, prev = previsaoDeEnergia(c, a), gr = graficoDeEnergia(prev), total = gr.usadas.reduce((s, k) => s + prev.media[k], 0), luz = c.mediaLuz, noite = Math.max(...prev.horas.map(q => q.pede - gr.usadas.reduce((s, k) => s + q[k], 0)));
  const situacao = a.semLuz ? ['ruim', `${num(a.semLuz)} ${a.semLuz > 1 ? 'prédios estão' : 'prédio está'} sem energia`] : a.compraLuz > 1 ? ['atencao', 'Comprando energia da cidade vizinha'] : a.fluxoBateria < -1 ? ['atencao', 'As baterias estão ajudando agora'] : ['bom', 'As usinas dão conta de tudo agora'];
  const dica = !gr.usadas.length ? 'Construa a primeira usina perto de uma rua.' : noite > 1 ? `Em algum momento do dia vão faltar ${num(noite)}. ${prev.media.sol > total * 0.3 ? 'O sol some à noite: baterias ou uma usina que trabalhe sempre resolvem.' : 'Construa mais uma usina ou um banco de baterias.'}` : 'As usinas cobrem o dia inteiro, até o pico das 19 horas.';
  const d = abrirDialogo('painel', `<h2>Energia</h2><p class="situacao ${situacao[0]}">${situacao[1]}</p>
    <div class="cartoes"><div><span>Gasto agora</span><b>${num(a.energiaUso)}</b></div><div><span>Usinas agora</span><b>${num(a.energiaTotal)}</b></div><div><span>Energia limpa</span><b>${gr.usadas.length ? num(energiaLimpa(a)) + '%' : 'Nenhuma'}</b></div>${Math.abs(luz) > 0.5 ? `<div><span>${luz < 0 ? 'Compra por dia' : 'Venda por dia'}</span><b class="${luz < 0 ? 'ruim' : ''}">${reais(Math.abs(luz))}</b></div>` : ''}${a.guardaLuz ? `<div><span>Baterias</span><b>${num(c.bateria / a.guardaLuz * 100)}%</b></div>` : ''}</div>
    <h3>Um dia como hoje</h3><div class="grafico">${gr.svg}</div>
    <table class="fontes"><thead><tr><th>Fonte</th><th>Agora</th><th>Média do dia</th></tr></thead><tbody><tr><td><i class="risco"></i>Gasto da cidade</td><td>${num(a.energiaUso)}</td><td>${num(prev.horas.reduce((s, q) => s + q.pede, 0) / prev.horas.length)}</td></tr>${gr.usadas.map(k => `<tr><td><i style="background:${FONTES[k].cor}"></i>${FONTES[k].nome}</td><td>${num((a.porFonte[k] || 0) * a.fatorLuz)}</td><td>${num(prev.media[k])}</td></tr>`).join('')}</tbody></table>
    <p class="dica">${dica}${c.semLinha ? ' Esta ilha não tem de quem comprar energia.' : a.ligada ? ' A subestação vende o que sobra.' : ''}</p>
    ${sugerir(['pch', 'biomassa', 'solar', 'bateria', 'hidreletrica', 'gas'].filter(t => !(t === 'solar' && prev.media.sol > total * 0.5)).slice(0, 5))}
    <div class="acoes"><button class="secundario" data-camada="rede">Ver no mapa</button><button class="principal" data-fechar>Fechar</button></div>`);
  gr.ligar(); fotos(d);
}

// ---------- Água, esgoto e lixo ----------
const barraDe = (v, cor) => `<div class="trilho"><div style="width:${limitar(v, 0, 1) * 100}%;background:${cor}"></div></div>`;
function abrirSaneamento() {
  const c = cidade, a = dados, l = a.lixo, e = a.esgoto, faltaE = semTratar(a), aterros = c.cel.filter(p => p && p.t === 'aterroLixo'), cheios = aterros.length ? aterros.reduce((s, p) => s + cheioDe(p), 0) / aterros.length : 0;
  const pequena = v => `<p class="nota">A cidade ainda é pequena. Isto passa a contar com ${v} moradores.</p>`;
  const lixo = c.maiorPop < LIXO_DESDE ? pequena(LIXO_DESDE) : `<p class="situacao ${l.sacos ? 'ruim' : l.sobra > 0.3 ? 'atencao' : 'bom'}">${l.sacos ? `Lixo acumulado na porta de ${num(l.sacos)} prédios` : l.sobra > 0.3 ? 'Parte do lixo não está sendo recolhida' : 'Todo o lixo é recolhido'}</p>
    <dl class="contas"><dt>Lixo por dia</dt><dd>${decimal(l.gera)} t</dd><dt>Recolhido</dt><dd class="${l.sobra > 0.3 ? 'ruim' : ''}">${decimal(l.recolhe)} t</dd><dt>Prédios fora da coleta</dt><dd class="${l.semColeta ? 'ruim' : ''}">${num(l.semColeta)}</dd><dt>Reciclado</dt><dd>${decimal(l.recicla)} t</dd><dt>Queimado para gerar energia</dt><dd>${decimal(l.queima)} t</dd><dt>Enterrado no aterro</dt><dd>${decimal(l.enterra)} t</dd></dl>
    ${aterros.length ? `<p class="medida"><span>Aterros cheios</span><b>${num(cheios * 100)}%${l.enterra > 0.1 && l.vida < 90 ? `, ainda duram ${num(Math.max(1, l.vida))} dias` : ''}</b></p>${barraDe(cheios, cheios > 0.8 ? 'var(--vermelho)' : 'var(--azul)')}` : ''}`;
  const esgoto = c.maiorPop < ESGOTO_DESDE ? pequena(ESGOTO_DESDE) : `<p class="situacao ${c.sujeira > 0.35 ? 'ruim' : c.sujeira >= 0.1 || faltaE > 0.02 ? 'atencao' : 'bom'}">Água dos rios e do mar: ${nomeAgua(c.sujeira).toLowerCase()}</p>
    <dl class="contas"><dt>Esgoto por dia</dt><dd>${num(e.gera)}</dd><dt>As estações tratam até</dt><dd class="${faltaE > 0.02 ? 'ruim' : ''}">${num(e.trata)}</dd></dl><p class="medida"><span>Sujeira da água</span><b>${num(c.sujeira * 100)}%</b></p>${barraDe(c.sujeira, '#8a6a3a')}${c.sujeira > 0.1 ? '<p class="nota">Água suja afasta banhistas, diminui a pesca e deixa gente doente. Leva uns dois dias para limpar.</p>' : ''}`;
  const d = abrirDialogo('painel', `<h2>Água e limpeza</h2><h3>Água nas casas</h3><p class="medida"><span>Gasto ${num(a.aguaUso)} de ${num(a.aguaTotal)}</span><b class="${a.aguaUso > a.aguaTotal ? 'ruim' : ''}">${a.aguaUso > a.aguaTotal ? 'Falta água' : 'Tudo certo'}</b></p>${barraDe(a.aguaTotal ? a.aguaUso / a.aguaTotal : 1, a.aguaUso > a.aguaTotal ? 'var(--vermelho)' : 'var(--azul)')}
    <h3>Lixo</h3>${lixo}<h3>Esgoto</h3>${esgoto}${sugerir(['aterroLixo', 'coleta', 'reciclagem', 'fossa', 'esgoto'])}
    <div class="acoes"><button class="secundario" data-camada="lixo">Ver a coleta no mapa</button><button class="principal" data-fechar>Fechar</button></div>`); fotos(d);
}
$('verRede').onclick = abrirEnergia; $('verRede2').onclick = abrirSaneamento;

// ---------- Fases ----------
const CHAVE_ESTRELAS = 'jogo-de-cidade-estrelas';
const estrelasDe = () => { try { const e = JSON.parse(localStorage.getItem(CHAVE_ESTRELAS)); return e && typeof e === 'object' ? e : {}; } catch { return {}; } };
const desenharEstrelas = n => `<span class="estrelas" aria-label="${n} de 3 estrelas">${[1, 2, 3].map(k => `<svg viewBox="0 0 24 24" class="${k <= n ? 'cheia' : ''}"><path d="M12 2.5l2.9 6.2 6.7.8-5 4.6 1.4 6.7L12 17.4l-6 3.4 1.4-6.7-5-4.6 6.7-.8z"/></svg>`).join('')}</span>`;
const jogarFase = id => { deitar(); $('painel').close(); comecar(comecarFase(id)); $('missoes').classList.remove('fechada'); explicarFase(id); };
function abrirFases() {
  const e = estrelasDe(), salva = cidade && cidade.fase ? cidade : carregar(CHAVE_FASE), ativa = salva && salva.fase && !salva.fase.perdeu && !salva.fase.estrelas ? salva.fase.id : '';
  const d = abrirDialogo('painel', `<h2>Fases prontas</h2><p>Cidades com um problema para resolver antes do prazo. A sua cidade fica guardada enquanto você joga.</p><div class="fases">${Object.entries(FASES).map(([id, f]) => `<button data-fase="${id}" style="--cor:${f.cor}"><canvas width="150" height="132" data-foto="${f.foto}"></canvas><span class="textoFase"><small>${f.dica}, ${['', 'fácil', 'média', 'difícil'][f.dificuldade]}</small><b>${f.nome}</b><span>${f.texto}</span><em>${desenharEstrelas(e[id] || 0)}${id === ativa ? 'Em andamento' : `${f.dias} dias`}</em></span></button>`).join('')}</div><div class="acoes"><button class="secundario" data-fechar>Fechar</button></div>`);
  fotos(d); d.classList.add('largo');
  d.querySelectorAll('[data-fase]').forEach(b => b.onclick = () => {
    const id = b.dataset.fase; if (id !== ativa) return jogarFase(id);
    if (cidade && cidade.fase) { d.close(); $('menu').close(); } else { d.close(); deitar(); comecar(salva); }
  });
}
$('btFases').onclick = abrirFases;
$('painel').addEventListener('close', () => $('painel').classList.remove('largo'));
const listaDeMetas = (c, a) => `<ul class="metas">${FASES[c.fase.id].metas.map(m => { const ok = metaCumprida(m, c, a); return `<li class="${ok ? 'feito' : ''}"><span>${m.texto}</span><b>${m.ver(m.valor(c, a))}<small>${m.menos ? m.alvo ? 'até ' : '' : 'chegar a '}${m.menos && !m.alvo ? 'zerar' : m.ver(m.alvo)}</small></b><div class="trilho"><div style="width:${metaAndou(m, c, a) * 100}%"></div></div></li>`; }).join('')}</ul>`;
function explicarFase(id) {
  const f = FASES[id]; abrirDialogo('painel', `<div class="faixaFase" style="background:${f.cor}"><small>${f.dica}</small><h2>${f.nome}</h2></div><p>${f.texto}</p>${listaDeMetas(cidade, dados)}<p class="dica">${f.ajuda}</p><p class="nota">Prazo: ${f.dias} dias. Cumpra todas as metas ao mesmo tempo e ${segurar({ id }) > 60 ? 'segure por um dia inteiro' : 'segure por 3 horas'}. Quanto antes, mais estrelas.</p><div class="acoes"><button class="principal largo" data-fechar>Começar</button></div>`);
}
aoAcabarFase = venceu => {
  const c = cidade, id = c.fase.id, f = FASES[id], n = c.fase.estrelas;
  if (venceu) { const e = estrelasDe(); if (!(e[id] >= n)) { e[id] = n; try { localStorage.setItem(CHAVE_ESTRELAS, JSON.stringify(e)); } catch { /* sem armazenamento */ } } fogosAte = performance.now() + 12000; Som.tocar('festa', 0.8); }
  const outras = Object.keys(FASES), prox = outras[(outras.indexOf(id) + 1) % outras.length];
  setTimeout(() => { if (cidade !== c) return;
    const d = abrirDialogo('painel', `<div class="faixaFase" style="background:${venceu ? f.cor : '#4a5058'}"><small>${f.nome}</small><h2>${venceu ? 'Fase vencida!' : 'O prazo acabou'}</h2>${venceu ? desenharEstrelas(n) : ''}</div><p>${venceu ? `Você resolveu o problema em ${decimal((c.dia - c.fase.ini) / PASSOS_DIA)} dias.${n < 3 ? ' Mais rápido, vale três estrelas.' : ''}` : 'Faltou pouco. Tente de novo ou continue cuidando desta cidade sem prazo.'}</p>${listaDeMetas(c, dados)}<div class="acoes"><button class="secundario" data-fechar>Continuar aqui</button><button class="principal" id="outraFase">${venceu ? 'Próxima fase' : 'Tentar de novo'}</button></div>`);
    d.querySelector('#outraFase').onclick = () => jogarFase(venceu ? prox : id); }, venceu ? 1800 : 400);
};
// Quadro das metas, no lugar das missões
function mostrarFase() {
  const c = cidade, f = c.fase, d = FASES[f.id], falta = (f.fim - c.dia) / PASSOS_DIA;
  const fim = f.estrelas ? `<p class="prazoFase">Fase vencida ${desenharEstrelas(f.estrelas)}</p>` : f.perdeu ? '<p class="prazoFase">O prazo acabou.</p>' : f.firme ? `<p class="prazoFase bom">Metas cumpridas! Segure por mais ${num(Math.max(1, (segurar(f) - f.firme) / 5))} h.</p>` : `<p class="prazoFase ${falta < 1 ? 'ruim' : ''}">${falta >= 1 ? `Faltam ${decimal(falta)} dias` : `Faltam ${num(Math.max(1, falta * 24))} horas`}</p>`;
  return { titulo: d.nome, html: `${fim}${listaDeMetas(c, dados)}<button class="ajudaFase" id="verFase">Ver a dica da fase</button>`, conta: f.estrelas ? '' : falta > 0 ? Math.ceil(falta) + 'd' : '' };
}

// ---------- Placar ----------
let placarAntes = '';
function mostrarPlacar() {
  const j = cidade && cidade.jogo, h = cidade ? horaDe(cidade, acumulado) : 0, vale = j && j.dia === diaDe(cidade) && h >= 13 && h < 20;
  const min = !vale ? '' : j.fase === 0 ? 'Hoje, 16h' : j.fase === 2 ? 'Fim de jogo' : h < 16.9 ? `${Math.round((h - 16) / 0.9 * 45)}' do 1º tempo` : h < 17.1 ? 'Intervalo' : `${Math.min(45, Math.round((h - 17.1) / 0.9 * 45))}' do 2º tempo`;
  const t = vale ? `<span>${seguro(cidade.nome)}</span><b>${j.fase ? j.nos : ''} x ${j.fase ? j.eles : ''}</b><span>${RIVAIS[j.rival]}</span><small>${min}</small>` : '';
  if (t === placarAntes) return; placarAntes = t; $('placar').innerHTML = t; $('placar').hidden = !t; document.body.classList.toggle('temPlacar', !!t);
}
aoGol = (i, nosso) => { const x = naTela(i) ?? 0; Som.tocar(nosso ? 'torcida' : 'vaia', 0.7, x, 0.5); mostrarPlacar(); if (nosso) { fogosAte = Math.max(fogosAte, performance.now() + 1600); mostrar(`Gol! ${cidade.nome} ${cidade.jogo.nos} x ${cidade.jogo.eles} ${RIVAIS[cidade.jogo.rival]}.`, 'gol', i); } else mostrar(`Gol do ${RIVAIS[cidade.jogo.rival]}. ${cidade.jogo.nos} x ${cidade.jogo.eles}.`, 'missao', i); };
