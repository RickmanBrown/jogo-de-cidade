// Leva a cidade de um aparelho para outro: a partida vira um código de texto (ou um arquivo) e volta.

const paraTexto = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const paraBytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), s => s.charCodeAt(0));
const LIMITE_CIDADE = 4e6; // letras, já descompactada
async function filtrar(bytes, filtro, limite = Infinity) {
  const leitor = new Blob([bytes]).stream().pipeThrough(filtro).getReader(), partes = []; let total = 0;
  for (;;) { const { done, value } = await leitor.read(); if (done) break; total += value.length; if (total > limite) { leitor.cancel(); throw Error('grande demais'); } partes.push(value); }
  return new Uint8Array(await new Blob(partes).arrayBuffer());
}
// CIDADE1 = compactada; CIDADE0 = navegador antigo, sem compactar
async function criarCodigo(c) {
  const bytes = new TextEncoder().encode(JSON.stringify(c));
  try { return 'CIDADE1.' + paraTexto(await filtrar(bytes, new CompressionStream('deflate-raw'))); } catch { return 'CIDADE0.' + paraTexto(bytes); }
}
async function lerCodigo(texto) {
  const m = texto.replace(/\s+/g, '').match(/CIDADE([01])\.([\w-]+)/);
  if (!m) throw Error('Isto não parece um código de cidade. Ele começa com CIDADE1.');
  let c;
  try {
    let b = paraBytes(m[2]); if (m[1] === '1') b = await filtrar(b, new DecompressionStream('deflate-raw'), LIMITE_CIDADE);
    c = JSON.parse(new TextDecoder().decode(b));
  } catch { throw Error('O código está incompleto. Copie de novo, do começo ao fim.'); }
  try { return conferirCidade(c); } catch { throw Error('Este código não é de uma cidade que o jogo consiga abrir.'); }
}

// O código pode ter vindo de qualquer lugar: só passa o que o jogo conhece.
function conferirCidade(c) {
  const exige = b => { if (!b) throw Error('inválida'); }, tem = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), inteiro = (v, a, b) => limitar(Math.round(Number(v)) || 0, a, b);
  exige(c && typeof c === 'object' && c.versao === 1 && Array.isArray(c.cel) && Array.isArray(c.terreno) && [1600, TAM * TAM].includes(c.cel.length) && c.terreno.length === c.cel.length);
  const nome = String(c.nome || '').slice(0, 18) || 'Minha cidade';
  // Fora o nome, todo texto da partida é uma palavra curta usada pelo próprio jogo
  const olhar = (v, k) => { if (typeof v === 'string') exige(/^\w{0,24}$/.test(v)); else if (typeof v === 'number') exige(Number.isFinite(v)); else if (v && typeof v === 'object') for (const q in v) { exige(/^\w{1,24}$/.test(q)); if (k || q !== 'nome') olhar(v[q], 1); } };
  olhar(c, 0);
  c.nome = nome; c.terreno = c.terreno.map(t => inteiro(t, 0, 3));
  c.cel = c.cel.map(p => {
    if (!p) return null; exige(tem(TIPOS, p.t));
    p.n = inteiro(p.n, 0, TIPOS[p.t].zona ? NIVEL_MAX : NIVEL_OBRA_MAX - 1); p.v = inteiro(p.v, 0, 1e6); p.fogo = inteiro(p.fogo, 0, 1000);
    if (p.lx !== undefined) p.lx = limitar(Number(p.lx) || 0, 0, SACO_MAX); if (p.cheio !== undefined) p.cheio = Math.max(0, Number(p.cheio) || 0);
    if (p.obra && !(Number.isFinite(p.obra.ini) && Number.isFinite(p.obra.fim))) delete p.obra;
    return p;
  });
  for (const k of ['dinheiro', 'dia', 'marco', 'maiorPop', 'parcelas']) { c[k] = Number(c[k]); exige(Number.isFinite(c[k])); }
  c.dia = Math.max(0, Math.round(c.dia)); c.marco = inteiro(c.marco, 0, MARCOS.length - 1); c.falida = false;
  const imp = c.impostos || {}; c.impostos = { res: inteiro(imp.res ?? 9, 0, 20), com: inteiro(imp.com ?? 9, 0, 20), ind: inteiro(imp.ind ?? 9, 0, 20) };
  if (c.estoque) c.estoque = Object.fromEntries(Object.keys(ITENS).map(k => [k, Math.max(0, Number(c.estoque[k]) || 0)]));
  if (c.regioes) { exige(Array.isArray(c.regioes) && c.regioes.length === 16); c.regioes = c.regioes.map(Boolean); }
  for (const [k, ok] of [['missoes', m => m && tem(MISSOES, m.id)], ['efeitos', e => e && Number.isFinite(e.ate)]]) if (c[k]) c[k] = Array.isArray(c[k]) ? c[k].filter(ok) : [];
  if (c.evento && !tem(EVENTOS, c.evento)) c.evento = null;
  for (const k of ['sujeira', 'queima']) if (k in c) c[k] = limitar(Number(c[k]) || 0, 0, 1);
  for (const k of ['bateria', 'linha', 'reciclado', 'mediaLuz', 'prazoLixo', 'prazoEsgoto', 'festaFeita']) if (k in c) c[k] = Number(c[k]) || 0;
  if (!c.festa || !tem(FESTAS, c.festa.id) || !Number.isFinite(c.festa.ate)) c.festa = null;
  if (!c.jogo || !RIVAIS[c.jogo.rival] || !['dia', 'nos', 'eles', 'fase'].every(k => Number.isFinite(c.jogo[k]))) c.jogo = null;
  if (!Array.isArray(c.time) || c.time.length !== 3 || !c.time.every(Number.isFinite)) c.time = [0, 0, 0];
  if (c.fase && !(tem(FASES, c.fase.id) && Number.isFinite(c.fase.fim))) delete c.fase;
  c.entregas = []; c.chamados = []; // quem estava na rua sai de novo
  c = atualizarSalvo(c);
  // Ensaio: roda algumas horas numa cópia, sem avisos, para ter certeza de que a cidade funciona
  const antes = [avisar, aoCrescer, aoTerminar, aoCairRaio, aoGol, aoAcabarFase], copia = JSON.parse(JSON.stringify(c)); avisar = aoCrescer = aoTerminar = aoCairRaio = aoGol = aoAcabarFase = () => {};
  try { let a = analisar(copia); for (let k = 0; k < 4; k++) a = passarDia(copia, a); exige(Number.isFinite(a.pop) && Number.isFinite(copia.dinheiro)); } finally { [avisar, aoCrescer, aoTerminar, aoCairRaio, aoGol, aoAcabarFase] = antes; }
  return c;
}

const cidadeAqui = () => cidade && !cidade.falida && !cidade.fase ? cidade : carregar(); // fases não viajam, só a cidade de quem joga
async function abrirLevar() {
  const c = cidadeAqui(), d = $('levar'); if (!c) return;
  salvar(); const codigo = await criarCodigo(c), arquivo = () => new File([codigo], `${c.nome.replace(/[^\p{L}\p{N} -]/gu, '') || 'cidade'}.txt`, { type: 'text/plain' });
  const envia = !!(navigator.canShare && navigator.canShare({ files: [arquivo()] }));
  d.innerHTML = `<h2>Levar para outro aparelho</h2><ol class="passos"><li>Copie o código de ${seguro(c.nome)} e mande para você mesmo, por mensagem ou e-mail.</li><li>No outro aparelho, abra o jogo e toque em <b>Trazer uma cidade</b>.</li></ol>
    <textarea id="codigoSai" readonly rows="3" aria-label="Código da cidade">${codigo}</textarea><button class="principal largo" id="copiarCodigo">Copiar código</button>
    <div class="acoes"><button class="secundario" id="arquivoCodigo">${envia ? 'Enviar arquivo' : 'Baixar arquivo'}</button><button class="secundario" id="fecharLevar">Fechar</button></div><p class="nota">É uma cópia do momento. Depois disso, cada aparelho segue com a sua.</p>`;
  $('copiarCodigo').onclick = async () => {
    let foi = false; try { await navigator.clipboard.writeText(codigo); foi = true; } catch { $('codigoSai').select(); try { foi = document.execCommand('copy'); } catch { /* sem permissão */ } }
    $('copiarCodigo').textContent = foi ? 'Código copiado!' : 'Segure o dedo no código e escolha copiar';
  };
  $('arquivoCodigo').onclick = async () => {
    if (envia) { try { await navigator.share({ files: [arquivo()] }); } catch { /* desistiu de enviar */ } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(arquivo()); a.download = arquivo().name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('fecharLevar').onclick = () => d.close();
  d.showModal();
}
function abrirTrazer() {
  const d = $('levar'); let nova = null;
  d.innerHTML = `<h2>Trazer uma cidade</h2><p>Cole aqui o código criado no outro aparelho, em <b>Levar para outro aparelho</b>.</p><textarea id="codigoEntra" rows="3" placeholder="CIDADE1..." aria-label="Código da cidade" autocomplete="off" spellcheck="false"></textarea>
    <button class="secundario largo" id="abrirArquivo">Abrir um arquivo</button><input type="file" id="arquivoEntra" accept=".txt,text/plain" hidden><div id="achada" aria-live="polite"></div><div class="acoes"><button class="secundario" id="fecharLevar">Cancelar</button><button class="principal" id="trazer" disabled>Trazer cidade</button></div>`;
  let vez = 0;
  const olhar = async () => {
    const eu = ++vez, t = $('codigoEntra').value, q = $('achada'); nova = null; $('trazer').disabled = true;
    if (!t.trim()) { q.innerHTML = ''; return; }
    try {
      const c = await lerCodigo(t); if (eu !== vez) return; const atual = cidadeAqui(); nova = c;
      q.innerHTML = `<p class="achou"><b>${seguro(c.nome)}</b>Dia ${diaDe(c)}, ${num(analisar(c).pop)} moradores, ${reais(c.dinheiro)}</p>${atual ? `<p class="ruim">Ela vai ficar no lugar de ${seguro(atual.nome)}, que está neste aparelho.</p>` : ''}`;
      $('trazer').textContent = atual ? 'Trazer e substituir' : 'Trazer cidade'; $('trazer').disabled = false;
    } catch (e) { if (eu === vez) q.innerHTML = `<p class="ruim">${seguro(e.message)}</p>`; }
  };
  $('codigoEntra').oninput = olhar;
  $('abrirArquivo').onclick = () => $('arquivoEntra').click();
  $('arquivoEntra').onchange = async e => { const f = e.target.files[0]; if (f && f.size < 3e6) { $('codigoEntra').value = await f.text(); olhar(); } };
  $('trazer').onclick = () => { if (!nova) return; deitar(); comecar(nova); mostrar(`${nova.nome} chegou! Pode continuar daqui.`, 'festa'); };
  $('fecharLevar').onclick = () => d.close();
  d.showModal();
}
$('btLevar').onclick = abrirLevar; $('btTrazer').onclick = abrirTrazer;
