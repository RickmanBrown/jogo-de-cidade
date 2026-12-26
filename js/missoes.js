// Pedidos dos moradores (missões) e acontecimentos com escolhas.

const arredondar = (v, passo) => Math.ceil(v / passo) * passo;
const contar = (c, f) => c.cel.reduce((s, p) => s + (p && f(p) ? 1 : 0), 0);

// quando = a missão faz sentido agora? | alvo = meta sorteada | valor = progresso atual
const primeiro = (tipo, quem, texto, premio) => ({
  quem, texto: () => texto, premio, dias: 3, ver: tipo,
  quando: (c, a) => faltaFaz(c, tipo) && !a.conta[tipo], alvo: () => 1, valor: (c, a) => a.conta[tipo] || 0,
});
const atracoes = a => Object.keys(a.conta).filter(t => TIPOS[t].turismo).length;
const melhoradas = c => contar(c, p => !TIPOS[p.t].zona && !ehChao(p) && p.n > 0);
const maisAlto = c => c.cel.reduce((m, p) => p && TIPOS[p.t].zona && p.n > m ? p.n : m, 0);
const MISSOES = {
  escola: primeiro('escola', 'Dona Cida, mãe de três', 'Construa a primeira escola', 900),
  policia: primeiro('policia', 'Associação de bairro', 'Construa uma delegacia de polícia', 800),
  bombeiros: primeiro('bombeiros', 'Seu Jorge, da padaria', 'Construa um quartel de bombeiros', 800),
  hospital: primeiro('hospital', 'Doutora Lívia', 'Construa o primeiro hospital', 1800),
  parque: primeiro('parque', 'Corredores da manhã', 'Construa um parque', 900),
  biblioteca: primeiro('biblioteca', 'Clube de leitura', 'Construa uma biblioteca', 600),
  prefeitura: primeiro('prefeitura', 'Câmara de vereadores', 'Construa a sede da prefeitura', 2200),
  reciclagem: primeiro('reciclagem', 'Cooperativa de catadores', 'Construa um centro de reciclagem', 1500),
  aterroLixo: primeiro('aterroLixo', 'Garis da cidade', 'Construa um aterro sanitário', 900),
  esgoto: primeiro('esgoto', 'Pescadores do rio', 'Construa uma estação de esgoto', 2400),
  campoFut: primeiro('campoFut', 'Torcida organizada', 'Construa o campo do time', 2200),
  subestacao: primeiro('subestacao', 'Companhia de energia', 'Construa uma subestação', 1500),
  calcada: { quem: 'Síndicos do bairro', texto: () => 'Tire o lixo acumulado das calçadas', premio: 1400, dias: 3, ver: 'coleta',
    quando: (c, a) => a.lixo.sacos > 5, alvo: () => 1, valor: (c, a) => a.lixo.sacos ? 0 : 1 },
  rioLimpo: { quem: 'Colônia de pescadores', texto: () => 'Deixe a água limpa de novo', premio: 2600, dias: 5, ver: 'esgoto',
    quando: c => c.sujeira > 0.35, alvo: () => 1, valor: c => c.sujeira < 0.1 ? 1 : 0 },
  luzPropria: { quem: 'Secretaria de Energia', texto: () => 'Pare de comprar energia da vizinha', premio: 1800, dias: 3, ver: 'bateria',
    quando: (c, a) => c.mediaLuz < -150, alvo: () => 1, valor: c => c.mediaLuz > -10 ? 1 : 0 },
  galerias: { quem: 'Defesa Civil', texto: n => `Tenha ${n} galerias de chuva`, premio: 1000, dias: 3, ver: 'galeria',
    quando: (c, a) => liberado(c, 'galeria') && (a.conta.galeria || 0) < 8, alvo: (c, a) => (a.conta.galeria || 0) + 2, valor: (c, a) => a.conta.galeria || 0 },
  socorro: { quem: 'Central de emergências', texto: n => `Chegue a ${n} chamados atendidos a tempo`, premio: 1400, dias: 4, ver: 'posto',
    quando: (c, a) => c.maiorPop > 200 && (a.conta.posto || a.conta.hospital) > 0, alvo: c => c.atendidos + 5, valor: c => c.atendidos },
  trem: { quem: 'Ferroviários aposentados', texto: () => 'Ligue duas estações de trem com trilhos', premio: 2200, dias: 4, ver: 'estacaoTrem',
    quando: (c, a) => liberado(c, 'estacaoTrem') && !a.linhas.length, alvo: () => 1, valor: (c, a) => a.linhas.length },
  praia: { quem: 'Vendedores de coco', texto: n => `Tenha ${n} quadros de praia`, premio: 900, dias: 3, ver: 'praia',
    quando: (c, a) => (a.conta.praia || 0) < 20, alvo: (c, a) => (a.conta.praia || 0) + 6, valor: (c, a) => a.conta.praia || 0 },
  melhorias: { quem: 'Conselho da cidade', texto: n => `Tenha ${n} obras da prefeitura no nível 2 ou mais`, premio: 1200, dias: 3, ver: 'evoluir',
    quando: () => true, alvo: c => melhoradas(c) + 3, valor: c => melhoradas(c) },
  pistas: { quem: 'Motoristas de aplicativo', texto: () => 'Acabe com o engarrafamento', premio: 2000, dias: 3, ver: 'avenida',
    quando: (c, a) => a.transito >= 1, alvo: () => 1, valor: (c, a) => a.transito < 0.8 ? 1 : 0 },
  metro: primeiro('metro', 'Quem mora longe', 'Construa uma estação de metrô', 2500),
  turismo: { quem: 'Secretaria de Turismo', texto: n => `Tenha ${n} atrações turísticas`, premio: 2500, dias: 4, ver: 'museu',
    quando: (c, a) => c.maiorPop > 900 && atracoes(a) < 7, alvo: (c, a) => atracoes(a) + 1, valor: (c, a) => atracoes(a) },
  praca: { quem: 'As crianças do bairro', texto: n => `Tenha ${n} praças na cidade`, premio: 400, dias: 3, ver: 'praca',
    quando: (c, a) => (a.conta.praca || 0) < 12, alvo: (c, a) => (a.conta.praca || 0) + 2, valor: (c, a) => a.conta.praca || 0 },
  gente: { quem: 'Jornal da Cidade', texto: n => `Chegue a ${n} moradores`, premio: 700, dias: 3, ver: 'res',
    quando: () => true, alvo: (c, a) => arredondar(a.pop * 1.25 + 20, 10), valor: (c, a) => a.pop },
  vagas: { quem: 'Fila do emprego', texto: n => `Ofereça ${n} vagas de trabalho`, premio: 700, dias: 2, ver: 'ind',
    quando: (c, a) => a.desemprego > 0.05, alvo: (c, a) => arredondar(a.trabalhadores * 1.05, 5), valor: (c, a) => a.vagas },
  sorriso: { quem: 'Rádio Comunitária', texto: n => `Leve a satisfação a ${n}%`, premio: 900, dias: 3, ver: 'praca',
    quando: (c, a) => a.felicidade < 78, alvo: (c, a) => Math.min(85, Math.round(a.felicidade) + 10), valor: (c, a) => Math.round(a.felicidade) },
  lojas: { quem: 'Clube dos Lojistas', texto: n => `Tenha ${n} lojas abertas`, premio: 600, dias: 2, ver: 'com',
    quando: () => true, alvo: c => contar(c, p => p.t === 'com' && p.n) + 4, valor: c => contar(c, p => p.t === 'com' && p.n) },
  onibus: { quem: 'Passageiros', texto: n => `Tenha ${n} pontos de ônibus`, premio: 800, dias: 2, ver: 'ponto',
    quando: (c, a) => liberado(c, 'ponto') && (a.conta.ponto || 0) < 8, alvo: (c, a) => (a.conta.ponto || 0) + 2, valor: (c, a) => a.conta.ponto || 0 },
  limpa: { quem: 'Turma da natureza', texto: n => `Tenha ${n} usinas solares ou eólicas`, premio: 1500, dias: 3, ver: 'eolica',
    quando: c => c.maiorPop > 250, alvo: (c, a) => (a.conta.solar || 0) + (a.conta.eolica || 0) + 2, valor: (c, a) => (a.conta.solar || 0) + (a.conta.eolica || 0) },
  torres: { quem: 'Construtora Horizonte', texto: n => `Veja ${n} torres na cidade`, premio: 2500, dias: 4, ver: 'res',
    quando: c => c.maiorPop > 600, alvo: c => contar(c, p => p.n >= 9) + 3, valor: c => contar(c, p => p.n >= 9) },
  alto: { quem: 'Arquitetos da cidade', texto: n => `Tenha um prédio de nível ${n}`, premio: 1800, dias: 3, ver: 'evoluir',
    quando: c => maisAlto(c) >= 3 && maisAlto(c) < NIVEL_MAX, alvo: c => maisAlto(c) + 1, valor: maisAlto },
  terras: { quem: 'Cartório de imóveis', texto: () => 'Compre mais um terreno', premio: 2500, dias: 4, ver: 'ver',
    quando: c => c.maiorPop > 200 && !c.regioes.every(Boolean), alvo: c => c.regioes.filter(Boolean).length + 1, valor: c => c.regioes.filter(Boolean).length },
  ...Object.fromEntries([['tijolo', 'olaria', 40, 'Sindicato dos pedreiros'], ['aco', 'metalurgica', 24, 'Estaleiro vizinho'], ['vidro', 'vidraria', 24, 'Associação dos vidraceiros'], ['moveis', 'marcenaria', 14, 'Escola da cidade vizinha'], ['alimentos', 'alimentos', 40, 'Banco de alimentos'], ['peixe', 'porto', 40, 'Restaurantes do litoral'], ['madeira', 'madeireira', 60, 'Fábrica de barcos']].map(([item, ver, qtd, quem]) => ['entrega_' + item, {
    quem, texto: n => `Entregue ${n} de ${ITENS[item].nome.toLowerCase()}`, premio: Math.round(qtd * ITENS[item].preco * 1.5 / 50) * 50, dias: 2, ver,
    quando: (c, a) => a.conta[ver] > 0, alvo: () => qtd, valor: c => Math.floor(c.estoque[item]), cumprir: c => gastarMaterial(c, { [item]: qtd }) }])),
};

function rodarMissoes(c, a) {
  for (const m of [...c.missoes]) {
    const d = MISSOES[m.id];
    if (d && d.valor(c, a) >= m.alvo) {
      if (d.cumprir) d.cumprir(c);
      c.dinheiro += m.premio; c.humor = Math.min(20, c.humor + 4); c.feitas++;
      avisar(`Missão cumprida: ${d.texto(m.alvo)}. A cidade ganhou R$ ${m.premio.toLocaleString('pt-BR')}.`, 'festa');
    } else if (d && c.dia < m.ate) continue;
    else if (d) { c.humor = Math.max(-20, c.humor - 3); avisar(`O prazo acabou: ${d.texto(m.alvo)}.`, 'perigo'); }
    c.missoes.splice(c.missoes.indexOf(m), 1);
    c.ultimaMissao = m.id; c.proxMissao = c.dia + 8;
  }
  if (c.maiorPop >= 40 && c.missoes.length < 2 && c.dia >= c.proxMissao) {
    const livres = Object.keys(MISSOES).filter(id => id !== c.ultimaMissao && !c.missoes.some(m => m.id === id) && MISSOES[id].quando(c, a));
    if (livres.length) {
      const id = livres[Math.floor(Math.random() * livres.length)], d = MISSOES[id];
      const premio = Math.round(d.premio * (1 + a.pop / 1500) / 50) * 50;
      c.missoes.push({ id, alvo: d.alvo(c, a), premio, ate: c.dia + d.dias * PASSOS_DIA });
      c.proxMissao = c.dia + 12;
      avisar(`${d.quem}: “${d.texto(c.missoes.at(-1).alvo)}.”`, 'missao');
    }
  }
  // Um acontecimento espera a decisão do jogador; a interface pausa o jogo enquanto isso.
  if (!c.evento && c.maiorPop >= 60 && c.dia >= c.proxEvento) {
    const livres = Object.keys(EVENTOS).filter(id => id !== c.ultimoEvento && EVENTOS[id].quando(c, a));
    if (livres.length) c.evento = livres[Math.floor(Math.random() * livres.length)];
  }
}

const humor = (c, v) => { c.humor = limitar(c.humor + v, -20, 20); };
const efeito = (c, tipo, valor, dias) => c.efeitos.push({ tipo, valor, ate: c.dia + dias * PASSOS_DIA });
const sorte = p => Math.random() < p;

// custo é multiplicado conforme o tamanho da cidade. faz() devolve a frase do resultado.
const EVENTOS = {
  festa: { titulo: 'Quermesse do bairro', cor: 'festa', quando: () => true,
    texto: 'Os moradores querem fechar a rua para uma quermesse com pescaria, bingo e bolo de fubá.',
    opcoes: [
      { nome: 'Bancar uma festona', custo: 350, nota: 'Satisfação sobe bastante', faz: c => { humor(c, 10); c.fogos = true; return 'A festa foi um sucesso! Teve até fogos.'; } },
      { nome: 'Cobrar taxa das barracas', custo: -200, nota: 'Satisfação sobe um pouco', faz: c => { humor(c, 1); return 'A festa saiu, e as barracas pagaram a taxa.'; } },
      { nome: 'Não autorizar', nota: 'Satisfação cai', faz: c => { humor(c, -5); return 'Sem festa este ano. O povo reclamou.'; } }] },
  enchente: { titulo: 'O rio está subindo', cor: 'agua', quando: c => pertoDoRio(c).length > 0, comeca: comecarTempestade,
    texto: 'Choveu forte na serra e a água chega hoje à noite. Os prédios perto do rio correm risco.',
    opcoes: [
      { nome: 'Erguer barreiras', custo: 500, nota: 'Protege tudo', faz: c => { humor(c, 1); return 'As barreiras seguraram a água.'; } },
      { nome: 'Torcer para não chegar', nota: 'Metade de chance de estragos', faz: c => {
        if (sorte(0.5)) return 'O rio baixou a tempo. Que alívio!';
        const l = pertoDoRio(c).sort(() => Math.random() - 0.5).slice(0, 4); l.forEach(i => { c.cel[i].n--; }); humor(c, -6);
        return `A enchente danificou ${l.length} ${l.length > 1 ? 'prédios' : 'prédio'} na beira do rio.`; } }] },
  fabrica: { titulo: 'Uma empresa quer vir', cor: 'cidade', quando: () => true,
    texto: 'Uma fabricante de bicicletas procura cidade para se instalar e pergunta o que a prefeitura oferece.',
    opcoes: [
      { nome: 'Dar incentivo', custo: 400, nota: 'Muita procura por fábricas e lojas por 1 dia', faz: c => { efeito(c, 'ind', 0.6, 1); efeito(c, 'com', 0.3, 1); return 'A empresa vem! Reserve terrenos para fábricas e lojas.'; } },
      { nome: 'Pedir que ela pague a taxa', nota: 'Pode render ou espantar a empresa', faz: c => { if (sorte(0.5)) { c.dinheiro += 600; return 'Ela aceitou e pagou R$ 600.'; } return 'A empresa escolheu outra cidade.'; } }] },
  calor: { titulo: 'Onda de calor', cor: 'sol', quando: c => c.maiorPop > 100 && numeroEstacao(c) === 1,
    texto: 'Todo mundo ligou o ventilador ao mesmo tempo e a rede elétrica está no limite.',
    opcoes: [
      { nome: 'Reforçar a rede', custo: 300, nota: 'Nada muda', faz: () => 'A rede aguentou firme.' },
      { nome: 'Pedir economia', nota: 'Usinas rendem 20% menos por meio dia', faz: c => { efeito(c, 'energia', 0.8, 0.5); return 'A cidade terá 20% menos energia por meio dia.'; } }] },
  seca: { titulo: 'Semana sem chuva', cor: 'sol', quando: c => c.maiorPop > 150,
    texto: "O nível dos reservatórios caiu. Um caminhão-pipa pode completar as caixas d'água.",
    opcoes: [
      { nome: 'Contratar caminhões-pipa', custo: 300, nota: 'Nada muda', faz: () => 'Os caminhões abasteceram a cidade.' },
      { nome: 'Esperar a chuva', nota: '20% menos água por meio dia', faz: c => { efeito(c, 'agua', 0.8, 0.5); return 'A cidade terá 20% menos água por meio dia.'; } }] },
  show: { titulo: 'Show na cidade', cor: 'festa', quando: c => c.maiorPop > 250,
    texto: 'Uma cantora famosa nasceu aqui e quer voltar para um show ao ar livre.',
    opcoes: [
      { nome: 'Montar um palcão', custo: 600, nota: 'Satisfação sobe e as lojas crescem', faz: c => { humor(c, 12); efeito(c, 'com', 0.4, 1); c.fogos = true; return 'O show lotou! As lojas venderam como nunca.'; } },
      { nome: 'Oferecer a praça', custo: 100, nota: 'Satisfação sobe um pouco', faz: c => { humor(c, 5); return 'Um show simples e bonito na praça.'; } },
      { nome: 'Agradecer e recusar', faz: () => 'O show ficou para outra vez.' }] },
  servidores: { titulo: 'Servidores pedem aumento', cor: 'cidade', quando: (c, a) => (a.conta.escola || 0) + (a.conta.policia || 0) + (a.conta.hospital || 0) > 0,
    texto: 'Professores, policiais e enfermeiros pedem um abono pelo trabalho deste ano.',
    opcoes: [
      { nome: 'Pagar o abono', custo: 400, nota: 'Satisfação sobe', faz: c => { humor(c, 6); return 'Servidores contentes, serviço melhor.'; } },
      { nome: 'Negociar', nota: 'Pode dar certo ou irritar', faz: c => { if (sorte(0.5)) { humor(c, 1); return 'Acordo fechado sem gastar nada.'; } humor(c, -6); return 'A conversa azedou e houve protesto.'; } }] },
  feira: { titulo: 'Feira livre', cor: 'festa', quando: () => true,
    texto: 'Produtores da região querem montar uma feira com pastel, caldo de cana e verduras frescas.',
    opcoes: [
      { nome: 'Ceder o espaço', custo: 100, nota: 'Satisfação sobe e as lojas crescem', faz: c => { humor(c, 5); efeito(c, 'com', 0.25, 1); return 'A feira virou o programa do fim de semana.'; } },
      { nome: 'Alugar o espaço', custo: -250, nota: 'Rende dinheiro', faz: () => 'A feira aconteceu e pagou o aluguel.' }] },
  flores: { titulo: 'Festival das flores', cor: 'verde', quando: c => numeroEstacao(c) === 0,
    texto: 'Com a primavera, os floricultores querem encher as ruas de vasos e fazer um concurso de jardins.',
    opcoes: [
      { nome: 'Patrocinar o festival', custo: 250, nota: 'Satisfação sobe e mais gente quer morar aqui', faz: c => { humor(c, 7); efeito(c, 'res', 0.3, 1); return 'A cidade ficou perfumada e cheia de visitantes!'; } },
      { nome: 'Só dar os parabéns', nota: 'Satisfação sobe um pouco', faz: c => { humor(c, 2); return 'O concurso saiu pequeno, mas bonito.'; } }] },
  frio: { titulo: 'Noite gelada', cor: 'agua', quando: c => numeroEstacao(c) === 3,
    texto: 'A previsão é de frio forte. Voluntários organizam uma campanha do agasalho e pedem apoio.',
    opcoes: [
      { nome: 'Comprar cobertores', custo: 250, nota: 'Satisfação sobe bastante', faz: c => { humor(c, 8); return 'Ninguém passou frio. A cidade se orgulhou.'; } },
      { nome: 'Emprestar o ginásio', custo: 50, nota: 'Satisfação sobe um pouco', faz: c => { humor(c, 1); return 'O ginásio virou ponto de doação.'; } },
      { nome: 'Não participar', nota: 'Satisfação cai', faz: c => { humor(c, -5); return 'A falta de apoio pegou mal.'; } }] },
  gato: { titulo: 'Gato na árvore', cor: 'verde', quando: () => true,
    texto: 'O gato da Dona Cida subiu na árvore mais alta do bairro e não quer descer. Juntou uma multidão.',
    opcoes: [
      { nome: 'Mandar uma escada', custo: 50, nota: 'Satisfação sobe', faz: c => { humor(c, 4); return 'Gato resgatado, com aplausos!'; } },
      { nome: 'Deixar um pratinho de sardinha', nota: 'Quem sabe ele desce', faz: c => { if (sorte(0.6)) { humor(c, 4); return 'A sardinha funcionou. Gênio!'; } return 'O gato comeu, subiu de novo e dormiu.'; } }] },
  corrida: { titulo: 'Corrida de rua', cor: 'verde', quando: c => c.maiorPop > 150,
    texto: 'Um grupo de corredores quer fechar a avenida num domingo de manhã para a primeira maratona da cidade.',
    opcoes: [
      { nome: 'Apoiar com água e medalhas', custo: 250, nota: 'Satisfação sobe bastante', faz: c => { humor(c, 7); return 'Centenas de pessoas correram, e a cidade inteira aplaudiu.'; } },
      { nome: 'Só liberar a rua', nota: 'Satisfação sobe um pouco', faz: c => { humor(c, 2); return 'A corrida aconteceu sem confusão.'; } },
      { nome: 'Não fechar a avenida', nota: 'Satisfação cai um pouco', faz: c => { humor(c, -3); return 'Os corredores foram para a cidade vizinha.'; } }] },
  achado: { titulo: 'Achado histórico', cor: 'cidade', quando: c => c.maiorPop > 200,
    texto: 'Uma escavação encontrou louças e moedas de duzentos anos. Pesquisadores e colecionadores já ligaram.',
    opcoes: [
      { nome: 'Preservar e expor', custo: 200, nota: 'Satisfação sobe e as lojas crescem', faz: c => { humor(c, 6); efeito(c, 'com', 0.3, 1); return 'A exposição atraiu curiosos de toda a região.'; } },
      { nome: 'Vender a coleção', custo: -500, nota: 'Rende dinheiro, mas desagrada', faz: c => { humor(c, -5); return 'O dinheiro entrou. Os historiadores ficaram tristes.'; } }] },
  obra: { titulo: 'Buraco na avenida', cor: 'sol', quando: c => c.maiorPop > 120,
    texto: 'Depois da chuva, abriu um buraco enorme na rua principal. Já tem até bolo de aniversário para ele.',
    opcoes: [
      { nome: 'Consertar hoje', custo: 300, nota: 'Satisfação sobe', faz: c => { humor(c, 5); return 'Asfalto novo em poucas horas. Recorde!'; } },
      { nome: 'Pôr um cone', custo: 50, nota: 'Pode dar certo ou virar piada', faz: c => { if (sorte(0.4)) { humor(c, 1); return 'O cone resolveu por enquanto.'; } humor(c, -5); return 'O buraco cresceu, engoliu o cone e saiu no jornal.'; } }] },
  tv: { titulo: 'Reportagem na TV', cor: 'cidade', quando: (c, a) => a.felicidade > 60 && c.maiorPop > 120,
    texto: 'Um programa de viagens quer mostrar a cidade para o país inteiro.',
    opcoes: [
      { nome: 'Caprichar na recepção', custo: 250, nota: 'Muita procura por moradia por 1 dia', faz: c => { efeito(c, 'res', 0.6, 1); return 'Choveu gente querendo morar aqui!'; } },
      { nome: 'Deixar gravarem à vontade', nota: 'Um pouco mais de procura', faz: c => { efeito(c, 'res', 0.2, 1); return 'A reportagem foi ao ar e agradou.'; } }] },
};
function pertoDoRio(c) {
  const l = [];
  c.cel.forEach((p, i) => {
    if (!p || !TIPOS[p.t].zona || p.n < 1) return;
    const x = i % TAM, y = (i - x) / TAM;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (dentro(x + a, y + b) && c.terreno[idx(x + a, y + b)] === AGUA) { l.push(i); return; }
  });
  return l;
}
// Quem paga menos que zero, recebe
const custoOpcao = (c, a, o) => Math.round((o.custo || 0) * (1 + a.pop / 700) / 50) * 50;
function decidir(c, a, n) {
  const o = EVENTOS[c.evento].opcoes[n], custo = custoOpcao(c, a, o);
  if (custo > 0 && c.dinheiro < custo) return null;
  c.dinheiro -= custo;
  const frase = o.faz(c);
  c.ultimoEvento = c.evento; c.evento = null;
  c.proxEvento = c.dia + 90 + Math.floor(Math.random() * 70);
  return frase;
}
