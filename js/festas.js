// O calendário da cidade: cinco festas em cada ano de 12 dias, e dia de jogo no estádio.

const DIAS_ANO = 4 * DIAS_ESTACAO;
const diaDoAno = c => (diaDe(c) - 1) % DIAS_ANO + 1;
// Verão nos dias 4 a 6 e inverno nos dias 10 a 12, como no Brasil. ate = horas até acabar a festa
const FESTAS = {
  natal: { nome: 'Natal', dia: 4, ate: 46, verbo: 'O Natal passou' },
  anoNovo: { nome: 'Ano-Novo', dia: 5, ate: 20, verbo: 'A virada do ano passou' },
  carnaval: { nome: 'Carnaval', dia: 6, ate: 21, verbo: 'O Carnaval terminou' },
  aniversario: { nome: 'Aniversário da cidade', dia: 8, ate: 16, verbo: 'O aniversário da cidade passou' },
  saoJoao: { nome: 'São João', dia: 10, ate: 20, verbo: 'O São João terminou' },
};
const festaAgora = c => c.festa && c.festa.ate > c.dia ? c.festa : null;
// No Ano-Novo as luzes de Natal continuam acesas
const enfeiteDe = c => { const f = festaAgora(c); return !f ? '' : f.id === 'anoNovo' ? 'natal' : f.id; };
const proximaFesta = c => { const d = diaDoAno(c), l = Object.entries(FESTAS).map(([id, f]) => ({ id, nome: f.nome, falta: (f.dia - d + DIAS_ANO) % DIAS_ANO })); return l.sort((p, q) => p.falta - q.falta)[c.festaFeita === diaDe(c) || horaDe(c) > 8.5 ? (l[0].falta ? 0 : 1) : 0]; };

const festejar = (c, id, tam) => { c.festa = { id, tam, ate: c.dia + Math.round(FESTAS[id].ate * PASSOS_DIA / 24) }; efeito(c, 'lixo', tam > 1 ? 1.7 : 1.3, 1); if (tam > 1) efeito(c, 'com', 0.3, 1); };
const grande = (id, custo, nome, nota, v, frase) => ({ nome, custo, nota, faz: c => { festejar(c, id, 2); humor(c, v); return frase; } });
const simples = (id, custo, nome, nota, frase) => ({ nome, custo, nota, faz: c => { festejar(c, id, 1); humor(c, 4); return frase; } });
const nada = (nome, frase) => ({ nome, nota: 'Satisfação cai', faz: c => { humor(c, -5); return frase; } });
const nunca = () => false; // estes não são sorteados: têm data marcada
Object.assign(EVENTOS, {
  natal: { titulo: 'Natal na cidade', cor: 'verde', quando: nunca, texto: 'As crianças já escreveram as cartinhas. Falta decidir como a cidade vai se enfeitar.', opcoes: [
    grande('natal', 500, 'Iluminar a cidade toda', 'Luzes nas ruas e árvores gigantes nas praças', 11, 'As luzes se acenderam! Veio gente de longe para ver.'),
    simples('natal', 120, 'Enfeitar o centro', 'Satisfação sobe um pouco', 'O centro ganhou luzes e um coral na praça.'), nada('Economizar este ano', 'As ruas ficaram apagadas. O povo sentiu falta.')] },
  anoNovo: { titulo: 'Virada do ano', cor: 'cidade', quando: nunca, texto: 'Todo mundo quer ver a queima de fogos à meia-noite, de branco e com o pé na areia.', opcoes: [
    grande('anoNovo', 550, 'Grande queima de fogos', 'Fogos à meia-noite e muitos turistas', 11, 'Está tudo pronto. À meia-noite, olhe para o céu!'),
    simples('anoNovo', 130, 'Contagem regressiva na praça', 'Satisfação sobe um pouco', 'Haverá contagem regressiva e alguns fogos.'), nada('Cancelar os fogos', 'A virada foi silenciosa. Só os cachorros gostaram.')] },
  carnaval: { titulo: 'É Carnaval!', cor: 'festa', quando: nunca, texto: 'Os blocos querem sair com trio elétrico, confete e bateria. As ruas vão ficar lotadas, e o lixo também aumenta.', opcoes: [
    grande('carnaval', 600, 'Carnaval de rua completo', 'Trios elétricos, turistas e muito lixo', 12, 'Abram alas! Os trios elétricos já estão na rua.'),
    simples('carnaval', 150, 'Só um bloco pequeno', 'Satisfação sobe um pouco', 'O bloco saiu cedo e voltou feliz.'), nada('Não autorizar', 'Sem bloco na rua. A fantasia ficou no armário.')] },
  aniversario: { titulo: 'Aniversário da cidade', cor: 'cidade', quando: nunca, texto: 'A cidade completa mais um ano. A banda ensaia e a confeitaria pergunta o tamanho do bolo.', opcoes: [
    grande('aniversario', 400, 'Bolo gigante e desfile', 'Satisfação sobe bastante', 10, 'Parabéns! O bolo tinha dez metros e acabou em meia hora.'),
    simples('aniversario', 80, 'Bolo na praça', 'Satisfação sobe um pouco', 'Teve bolo, banda e discurso curto.'), nada('Deixar passar', 'Ninguém cantou parabéns. Pegou mal.')] },
  saoJoao: { titulo: 'São João', cor: 'sol', quando: nunca, texto: 'Chegou a época da quadrilha, da fogueira e do milho assado. O arraial depende do seu sim.', opcoes: [
    grande('saoJoao', 450, 'O maior arraial da região', 'Bandeirinhas, fogueiras e turistas', 11, 'Olha a cobra! É mentira! O arraial está montado.'),
    simples('saoJoao', -150, 'Cobrar taxa das barracas', 'Rende um pouco, e a satisfação sobe', 'O arraial saiu, e as barracas pagaram a taxa.'), nada('Não autorizar', 'Sem fogueira este ano. O povo reclamou.')] },
});

// ---------- Dia de jogo ----------
const RIVAIS = ['Porto Velho', 'Serra Azul', 'Unidos do Vale', 'Real Litoral', 'Estrela do Norte', 'Operário', 'Atlético Ribeira', 'Independente'];
const DIAS_JOGO = 3, ESTADIOS = { estadio: 5000, campoFut: 1100 };
const casaDoTime = (c, a) => { let m = -1, v = 0; for (const i of a.arenas) { const q = ESTADIOS[c.cel[i].t] * forca(c.cel[i]); if (q > v) { v = q; m = i; } } return m; };
const publicoDe = (c, a, i) => Math.round(Math.min(ESTADIOS[c.cel[i].t] * forca(c.cel[i]), 150 + a.pop * 0.5 * limitar(a.felicidade / 70, 0.5, 1.2)));
const temJogo = c => !!c.jogo && c.jogo.dia === diaDe(c) && c.jogo.fase < 2;
// Quanto do público está nas ruas em volta: chega antes das 16h e vai embora depois das 18h
const torcidaNaRua = c => { if (!c.jogo || c.jogo.dia !== diaDe(c)) return 0; const h = horaDe(c); return h >= 13.5 && h < 16 ? limitar((h - 13.5) / 1.5, 0.2, 1) : h >= 18 && h < 20.5 ? limitar((20.5 - h) / 1.5, 0.2, 1) : 0; };
function jogoNoTransito(c, a) {
  const f = torcidaNaRua(c), i = f ? casaDoTime(c, a) : -1; if (i < 0) return;
  const x = i % TAM, y = Math.floor(i / TAM), gente = publicoDe(c, a, i) * 0.22 * f * a.onibus[i]; // metrô ou ônibus na porta do estádio aliviam
  for (let v = Math.max(0, y - 8); v <= Math.min(TAM - 1, y + 8); v++) for (let u = Math.max(0, x - 8); u <= Math.min(TAM - 1, x + 8); u++) { const d = Math.hypot(u - x, v - y), j = idx(u, v); if (d < 8.5 && ehVia(c.cel[j])) a.fluxo[j] += gente * (1 - d / 9); }
}
let aoGol = () => {};
function cuidarJogo(c, a) {
  const hoje = diaDe(c), h = horaDe(c), i = casaDoTime(c, a);
  if (i < 0) { if (c.jogo && c.jogo.fase < 2) c.jogo = null; return; }
  if (hoje % DIAS_JOGO === 0 && h >= 9 && h < 14 && (!c.jogo || c.jogo.dia !== hoje)) {
    c.jogo = { dia: hoje, rival: Math.floor(Math.random() * RIVAIS.length), nos: 0, eles: 0, fase: 0 };
    avisar(`Hoje tem jogo! ${c.nome} x ${RIVAIS[c.jogo.rival]}, às 16h. As ruas do estádio vão encher.`, 'missao', i);
  }
  const j = c.jogo; if (!j || j.dia !== hoje || j.fase > 1) return;
  if (j.fase === 0 && h >= 16) { j.fase = 1; avisar(`Começou! ${num0(publicoDe(c, a, i))} torcedores no estádio.`, 'missao', i); }
  if (j.fase === 1 && h < 18) { // dois tempos, um lance a cada 12 minutos
    const nosso = Math.random() < 0.15 + 0.012 * c.cel[i].n, deles = Math.random() < 0.1;
    if (nosso) { j.nos++; aoGol(i, true); } else if (deles) { j.eles++; aoGol(i, false); }
  } else if (j.fase === 1) {
    j.fase = 2; const gente = publicoDe(c, a, i), venceu = j.nos > j.eles, empate = j.nos === j.eles, bilheteria = Math.round(gente * 2 * (venceu ? 1.4 : 1) / 10) * 10;
    c.dinheiro += bilheteria; c.time[venceu ? 0 : empate ? 1 : 2]++; humor(c, venceu ? 6 : empate ? 1 : -2); efeito(c, 'lixo', 1.35, 0.5); if (venceu) efeito(c, 'com', 0.25, 0.5);
    avisar(`Fim de jogo: ${c.nome} ${j.nos} x ${j.eles} ${RIVAIS[j.rival]}. ${venceu ? 'A cidade está em festa!' : empate ? 'Ficou para a próxima.' : 'A torcida voltou calada.'} Bilheteria de R$ ${num0(bilheteria)}.`, venceu ? 'festa' : 'bom');
  }
}
const num0 = v => Math.round(v).toLocaleString('pt-BR');

// Animação das ruas: mais gente a pé em festa e em dia de jogo
const animo = c => { const f = festaAgora(c); return 1 + (f ? f.tam * 0.7 : 0) + torcidaNaRua(c) * 1.2; };
function cuidarFestas(c, a) {
  const f = c.festa;
  if (f && c.dia >= f.ate) { // no fim, os visitantes deixaram dinheiro na cidade
    const renda = Math.round((f.tam > 1 ? 150 + a.pop * 0.42 : 40 + a.pop * 0.08) / 10) * 10; c.dinheiro += renda; c.festa = null;
    avisar(`${FESTAS[f.id].verbo}. Barracas e visitantes renderam R$ ${num0(renda)}.`, 'bom');
  }
  if (!c.fase && !c.evento && c.maiorPop >= 60 && horaDe(c) >= 8 && c.festaFeita !== diaDe(c)) {
    const id = Object.keys(FESTAS).find(k => FESTAS[k].dia === diaDoAno(c));
    if (id) { c.festaFeita = diaDe(c); c.evento = id; } else if (horaDe(c) >= 18 && c.lembrou !== diaDe(c)) { const p = proximaFesta(c); if (p.falta === 1) { c.lembrou = diaDe(c); avisar(`Amanhã é ${p.id === 'natal' || p.id === 'anoNovo' || p.id === 'carnaval' || p.id === 'saoJoao' ? p.nome : 'o aniversário da cidade'}.`, 'missao'); } }
  }
  cuidarJogo(c, a);
}
// Fogos: à meia-noite do Ano-Novo e em algumas noites de festa grande
function horaDosFogos(c, h) { const f = festaAgora(c); if (!f) return false; if (f.id === 'anoNovo') return h >= 23.7 || h < (f.tam > 1 ? 1.2 : 0.3); return f.tam > 1 && f.id !== 'natal' && h >= 20 && h < 20.8; }
