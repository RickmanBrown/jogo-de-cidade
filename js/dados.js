// Tudo que define o equilíbrio do jogo fica aqui. Mexa à vontade nos números.

const TAM = 80;              // o mapa tem TAM x TAM terrenos
const LADO_REGIAO = 20;      // e é vendido em regiões de 20 x 20
const NIVEL_MAX = 14;
const PASSOS_DIA = 120;      // passos da simulação em um dia de 24 horas (um passo = 12 minutos)
const SEGUNDOS_PASSO = 1.35; // na velocidade normal: um dia dura 2 minutos e 42 segundos
const FECHAMENTOS = 4;       // as contas do dia entram em 4 partes, uma a cada 6 horas
const DINHEIRO_INICIAL = 15000;
const LIMITE_FALENCIA = -8000;
const ALCANCE_RUA = 2;       // distância máxima entre um prédio e a rua

// via = trabalhadores por dia que a rua aguenta | ponte = custo sobre a água
// manut = manutenção por dia | raio = alcance do serviço | libera = população necessária
// cob = necessidade que o serviço atende | alegra = satisfação que dá à cidade toda
// mat = materiais gastos na obra | faz = [item, quantidade por dia] | usa = gasto por unidade feita
// turismo = renda por dia com visitantes | transporte = parte das viagens que continua de carro
// via = movimento que aguenta | pistas = total de pistas | sazonal = rende mais no verão e menos no inverno
// Tudo que não é zona sobe até o nível 5 (veja melhorias em entregas.js)
const TIPOS = {
  rua:        { nome: 'Rua', grupo: 'Vias', custo: 10, manut: 2, modo: 'linha', desc: 'Leva energia e água aos prédios próximos. Sobre a água vira ponte (R$ 80).', via: 120, pistas: 2, ponte: 80 },
  avenida:    { nome: 'Avenida', grupo: 'Vias', custo: 40, manut: 6, modo: 'linha', libera: 100, via: 400, pistas: 4, ponte: 200, desc: 'Quatro pistas: aguenta mais que o triplo do movimento. Pode ser feita por cima de uma rua. Sobre a água vira ponte (R$ 200).' },
  expressa:   { nome: 'Via expressa', grupo: 'Vias', custo: 110, manut: 14, modo: 'linha', libera: 500, via: 900, pistas: 6, ponte: 450, desc: 'Seis pistas para o trânsito pesado. Pode ser feita por cima de uma rua ou avenida. Sobre a água vira ponte (R$ 450).' },
  trilho:     { nome: 'Trilho de trem', grupo: 'Vias', custo: 25, manut: 3, modo: 'linha', trilho: true, libera: 100, ponte: 120, desc: 'Liga as estações de trem. Pode cruzar ruas: a cancela fecha quando o trem passa. Sobre a água vira ponte (R$ 120).' },
  estacaoTrem: { nome: 'Estação de trem', grupo: 'Vias', custo: 1200, mat: { tijolo: 8, madeira: 6 }, manut: 160, raio: 7, libera: 100, transporte: 0.55, desc: 'Encoste nos trilhos e ligue a outra estação. O trem leva materiais e passageiros.' },
  ponto:      { nome: 'Ponto de ônibus', grupo: 'Vias', custo: 300, manut: 100, raio: 5, libera: 200, transporte: 0.5, semRede: true, desc: 'Metade dos trabalhadores em volta deixa o carro em casa.' },
  metro:      { nome: 'Estação de metrô', grupo: 'Vias', custo: 3500, mat: { aco: 16, tijolo: 10 }, manut: 320, raio: 9, libera: 800, transporte: 0.2, desc: 'De cada dez trabalhadores em volta, oito deixam o carro em casa.' },

  res:        { nome: 'Casas', grupo: 'Zonas', custo: 20, manut: 0, modo: 'area', zona: true, desc: 'Onde as pessoas moram. Arraste ao lado da rua para fazer várias de uma vez.' },
  com:        { nome: 'Lojas', grupo: 'Zonas', custo: 30, manut: 0, modo: 'area', zona: true, desc: 'Lojas e escritórios. Dá empregos e precisa de moradores.' },
  ind:        { nome: 'Fábricas', grupo: 'Zonas', custo: 30, manut: 0, modo: 'area', zona: true, polui: [0, 10, 12, 13, 14, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26], desc: 'Muitos empregos, mas polui. Deixe longe das casas.' },

  eolica:     { nome: 'Turbina eólica', grupo: 'Energia e água', custo: 600, manut: 80, energia: 80, desc: 'Energia limpa em pequena quantidade, conforme o vento.' },
  carvao:     { nome: 'Usina a carvão', grupo: 'Energia e água', custo: 3000, mat: { tijolo: 10, aco: 3 }, manut: 520, energia: 600, polui: 40, libera: 150, desc: 'Muita energia, muita fumaça.' },
  solar:      { nome: 'Usina solar', grupo: 'Energia e água', custo: 5500, mat: { vidro: 16, aco: 8 }, manut: 280, energia: 450, libera: 800, desc: 'Muita energia sem poluir, mas só enquanto há sol. Junte com baterias para passar a noite.' },
  hidreletrica: { nome: 'Hidrelétrica', grupo: 'Energia e água', custo: 9000, mat: { tijolo: 20, aco: 16 }, manut: 440, energia: 1000, libera: 1200, beiraAgua: true, desc: 'Barragem com comportas e quatro turbinas: abastece a cidade toda, dia e noite. Rende mais no verão. Precisa encostar no rio.' },
  caixa:      { nome: "Caixa d'água", grupo: 'Energia e água', custo: 500, manut: 60, agua: 100, desc: 'Abastece um bairro pequeno.' },
  tratamento: { nome: 'Estação de água', grupo: 'Energia e água', custo: 2500, mat: { tijolo: 8, aco: 3 }, manut: 320, agua: 600, libera: 200, beiraAgua: true, desc: 'Muita água. Só pode ficar encostada no rio.' },
  pch:        { nome: 'Pequena hidrelétrica', grupo: 'Energia e água', custo: 2200, mat: { tijolo: 8, aco: 4 }, manut: 170, energia: 260, libera: 150, beiraAgua: true, desc: 'Turbina de rio: energia limpa dia e noite, mais forte no verão. Precisa encostar no rio.' },
  biomassa:   { nome: 'Usina de bagaço', grupo: 'Energia e água', custo: 1700, mat: { tijolo: 8, aco: 2 }, manut: 260, energia: 280, polui: 10, vagas: 10, libera: 150, desc: 'Queima bagaço de cana e restos de madeira. Polui bem menos que o carvão.' },
  gas:        { nome: 'Usina a gás', grupo: 'Energia e água', custo: 6000, mat: { aco: 14, tijolo: 10 }, manut: 760, energia: 1000, polui: 20, libera: 500, desc: 'Energia firme a qualquer hora, com metade da fumaça do carvão.' },
  bateria:    { nome: 'Banco de baterias', grupo: 'Energia e água', custo: 2800, mat: { aco: 10, vidro: 4 }, manut: 90, guardaLuz: 14000, potLuz: 300, libera: 300, semRede: true, desc: 'Guarda a energia que sobra de dia e devolve à noite. Par perfeito para sol e vento.' },
  subestacao: { nome: 'Subestação', grupo: 'Energia e água', custo: 2400, mat: { aco: 10 }, manut: 120, libera: 300, unico: true, semRede: true, desc: 'Liga a cidade à rede do país: vende a energia que sobra e compra mais barato a que falta.' },
  nuclear:    { nome: 'Usina nuclear', grupo: 'Energia e água', custo: 36000, mat: { aco: 60, tijolo: 60, vidro: 10 }, manut: 2700, energia: 4500, vagas: 40, pertoAgua: 2, libera: 3000, unico: true, desc: 'Abastece uma metrópole sem fumaça. Precisa de água por perto para resfriar o reator.' },

  aterroLixo: { nome: 'Aterro sanitário', grupo: 'Limpeza', custo: 900, manut: 120, raio: 14, coleta: true, enche: 1000, recebe: 60, polui: 14, vagas: 6, semRede: true, libera: 80, desc: 'Os caminhões recolhem o lixo em volta e enterram aqui, com proteção no solo. Um dia ele enche. Deixe longe das casas.' },
  coleta:     { nome: 'Central de coleta', grupo: 'Limpeza', custo: 700, mat: { tijolo: 6 }, manut: 130, raio: 16, coleta: true, vagas: 8, semRede: true, libera: 150, desc: 'Garagem de caminhões para bairros distantes. O lixo segue para o aterro, a reciclagem ou a usina de lixo.' },
  reciclagem: { nome: 'Reciclagem', grupo: 'Limpeza', custo: 2200, mat: { aco: 6, tijolo: 6 }, manut: 240, raio: 7, limpa: 26, recicla: 28, vagas: 12, libera: 400, desc: 'Separa e vende parte do lixo, e o aterro demora mais a encher. Também limpa o ar em volta.' },
  incinerador: { nome: 'Usina de lixo', grupo: 'Limpeza', custo: 5200, mat: { aco: 14, tijolo: 14 }, manut: 420, energia: 380, queima: 75, polui: 20, vagas: 14, libera: 600, desc: 'Queima o lixo e gera energia com o calor. Quanto mais lixo chega, mais luz ela faz.' },
  fossa:      { nome: 'Fossa coletiva', grupo: 'Limpeza', custo: 450, mat: { tijolo: 5 }, manut: 50, trata: 110, semLuz: true, semRede: true, libera: 150, desc: 'Trata o esgoto de um bairro pequeno. Barata e simples.' },
  esgoto:     { nome: 'Estação de esgoto', grupo: 'Limpeza', custo: 2800, mat: { tijolo: 14, aco: 6 }, manut: 300, trata: 800, polui: 6, vagas: 10, pertoAgua: 4, libera: 300, desc: 'Limpa o esgoto antes de devolver a água ao rio ou ao mar. Precisa ficar perto da água.' },

  campo:      { nome: 'Campo de trigo', grupo: 'Produção', custo: 400, manut: 40, faz: ['graos', 44], vagas: 6, desc: 'Planta e colhe grãos, que viram alimento e ração.' },
  fazenda:    { nome: 'Fazenda de gado', grupo: 'Produção', custo: 700, manut: 60, faz: ['leite', 30], usa: { graos: 0.3 }, vagas: 8, desc: 'Vacas no pasto e leite fresco. O gado come grãos.' },
  madeireira: { nome: 'Madeireira', grupo: 'Produção', custo: 500, manut: 60, faz: ['madeira', 42], vagas: 8, desc: 'Corta árvores de reflorestamento e replanta em seguida.' },
  pedreira:   { nome: 'Pedreira', grupo: 'Produção', custo: 700, manut: 80, faz: ['pedra', 42], vagas: 10, polui: 9, desc: 'Tira pedra e areia, base do tijolo e do vidro.' },
  olaria:     { nome: 'Olaria', grupo: 'Produção', custo: 900, manut: 80, faz: ['tijolo', 32], usa: { pedra: 1, madeira: 0.2 }, vagas: 10, polui: 7, desc: 'Transforma pedra e lenha em tijolos.' },
  armazem:    { nome: 'Armazém', grupo: 'Produção', custo: 1000, manut: 40, guarda: 200, vagas: 4, desc: 'Guarda mais 200 unidades de cada material.' },
  mina:       { nome: 'Mina de ferro', grupo: 'Produção', custo: 1200, manut: 120, faz: ['ferro', 36], vagas: 14, polui: 13, libera: 80, desc: 'Tira minério para a metalúrgica.' },
  canteiro:   { nome: 'Canteiro de obras', grupo: 'Produção', custo: 1500, manut: 120, vagas: 14, libera: 100, desc: 'Guindastes e equipes: todas as obras ficam 22% mais rápidas. Vale para até 3 canteiros.' },
  alimentos:  { nome: 'Fábrica de alimentos', grupo: 'Produção', custo: 1600, manut: 140, faz: ['alimentos', 40], usa: { graos: 0.8, leite: 0.3 }, vagas: 16, libera: 120, desc: 'Pão, queijo e biscoito. Cidade bem alimentada fica mais satisfeita.' },
  metalurgica: { nome: 'Metalúrgica', grupo: 'Produção', custo: 2500, manut: 220, faz: ['aco', 24], usa: { ferro: 1.4 }, vagas: 24, polui: 17, libera: 150, desc: 'Funde minério de ferro e faz aço para prédios altos.' },
  vidraria:   { nome: 'Vidraria', grupo: 'Produção', custo: 2200, manut: 180, faz: ['vidro', 24], usa: { pedra: 1.2 }, vagas: 18, polui: 9, libera: 200, desc: 'Derrete areia e faz vidro para janelas e fachadas.' },
  marcenaria: { nome: 'Marcenaria', grupo: 'Produção', custo: 1800, manut: 140, faz: ['moveis', 16], usa: { madeira: 1.8 }, vagas: 14, libera: 250, desc: 'Mesas, portas e armários para os prédios mais altos.' },

  hospital:   { nome: 'Hospital', grupo: 'Emergência', custo: 2500, mat: { tijolo: 14, aco: 6, vidro: 6 }, manut: 640, raio: 11, cob: 'hospital', desc: 'Cuida de uma região grande e tem duas ambulâncias, que atendem os chamados pelas ruas.' },
  posto:      { nome: 'Posto de saúde', grupo: 'Emergência', custo: 600, mat: { tijolo: 6, madeira: 4 }, manut: 140, raio: 6, cob: 'hospital', desc: 'Vacinas e consultas para um bairro, com uma ambulância. Mais barato que o hospital.' },
  policia:    { nome: 'Delegacia', grupo: 'Emergência', custo: 1000, mat: { tijolo: 8, madeira: 4 }, manut: 280, raio: 9, cob: 'policia', desc: 'As viaturas atendem os chamados pelas ruas. Também evita metade dos crimes por perto.' },
  bombeiros:  { nome: 'Corpo de Bombeiros', grupo: 'Emergência', custo: 1000, mat: { tijolo: 8, madeira: 4 }, manut: 280, raio: 10, cob: 'bombeiros', desc: 'Os caminhões saem para apagar incêndios. Também previne o fogo por perto.' },
  galeria:    { nome: 'Galeria de chuva', grupo: 'Emergência', custo: 400, mat: { tijolo: 4 }, manut: 40, raio: 6, libera: 80, drena: true, semRede: true, desc: 'Bueiros e canos que levam a água embora. As ruas em volta não alagam na tempestade.' },
  piscinao:   { nome: 'Piscinão', grupo: 'Emergência', custo: 2400, mat: { tijolo: 16, aco: 4 }, manut: 140, raio: 12, libera: 500, drena: true, semRede: true, desc: 'Reservatório enorme que segura a água da tempestade de uma região inteira.' },
  paraRaios:  { nome: 'Para-raios', grupo: 'Emergência', custo: 700, mat: { aco: 2 }, manut: 30, raio: 8, libera: 100, semRede: true, desc: 'Atrai os raios da tempestade e leva a descarga para o chão. Evita incêndio e apagão em volta.' },
  biblioteca: { nome: 'Biblioteca', grupo: 'Serviços', custo: 700, mat: { tijolo: 6, madeira: 6 }, manut: 140, raio: 6, libera: 150, cob: 'escola', desc: 'Livros, computadores e aulas para um bairro.' },
  escola:     { nome: 'Escola', grupo: 'Serviços', custo: 1200, mat: { tijolo: 8, madeira: 6 }, manut: 320, raio: 8, libera: 60, cob: 'escola', desc: 'Valoriza o bairro e ajuda a indústria a evoluir.' },
  prefeitura: { nome: 'Prefeitura', grupo: 'Serviços', custo: 4000, mat: { tijolo: 16, vidro: 6, moveis: 4 }, manut: 240, libera: 300, unico: true, alegra: 5, desc: 'O seu gabinete. A cidade toda fica mais satisfeita.' },
  universidade: { nome: 'Universidade', grupo: 'Serviços', custo: 8000, mat: { tijolo: 24, aco: 10, vidro: 12, moveis: 10 }, manut: 900, raio: 16, libera: 1000, cob: 'escola', alegra: 2, unico: true, desc: 'Ensino para quase toda a cidade e muita gente jovem nas ruas.' },

  praca:      { nome: 'Praça', grupo: 'Parques', custo: 150, manut: 20, raio: 4, cob: 'praca', semRede: true, desc: 'Valoriza os terrenos em volta e alegra os moradores.' },
  quadra:     { nome: 'Quadra', grupo: 'Parques', custo: 350, mat: { madeira: 4 }, manut: 40, raio: 5, libera: 80, cob: 'praca', semRede: true, desc: 'Futebol, basquete e pista de skate. Alcança mais que a praça.' },
  parque:     { nome: 'Parque', grupo: 'Parques', custo: 900, mat: { madeira: 8 }, manut: 80, raio: 8, libera: 250, cob: 'praca', semRede: true, desc: 'Lago, trilha e muita sombra. Valoriza uma região grande.' },
  parquinho:  { nome: 'Parquinho', grupo: 'Parques', custo: 250, mat: { madeira: 3 }, manut: 30, raio: 4, libera: 40, cob: 'praca', semRede: true, desc: 'Escorregador, balanço e gangorra. As crianças não querem ir embora.' },
  caes:       { nome: 'Parque de cães', grupo: 'Parques', custo: 300, mat: { madeira: 3 }, manut: 30, raio: 5, libera: 80, cob: 'praca', semRede: true, desc: 'Cercado, com rampas e obstáculos para os cachorros correrem soltos.' },
  skate:      { nome: 'Pista de skate', grupo: 'Parques', custo: 500, mat: { tijolo: 4 }, manut: 40, raio: 6, libera: 120, cob: 'praca', semRede: true, desc: 'Rampas, bowl e grafite. Ponto de encontro da juventude.' },
  trilha:     { nome: 'Bosque com trilha', grupo: 'Parques', custo: 700, mat: { madeira: 4 }, manut: 40, raio: 7, libera: 150, cob: 'praca', limpa: 12, semRede: true, desc: 'Mata fechada com caminho de terra. As árvores também limpam o ar.' },
  pedalinho:  { nome: 'Lago dos pedalinhos', grupo: 'Parques', custo: 1400, mat: { madeira: 10 }, manut: 100, raio: 8, libera: 300, cob: 'praca', turismo: 140, semRede: true, desc: 'Pedalinhos em forma de cisne e um deque para o fim da tarde.' },
  jardim:     { nome: 'Jardim botânico', grupo: 'Parques', custo: 2800, mat: { vidro: 8, madeira: 6 }, manut: 180, raio: 9, libera: 500, cob: 'praca', alegra: 1, turismo: 420, semRede: true, desc: 'Estufa de vidro, canteiros coloridos e plantas raras.' },
  aquatico:   { nome: 'Parque aquático', grupo: 'Parques', custo: 6000, mat: { tijolo: 12, aco: 8 }, manut: 420, raio: 8, libera: 800, cob: 'praca', alegra: 2, turismo: 1200, sazonal: true, desc: 'Toboáguas e piscina de ondas. Lota no verão e esvazia no inverno.' },
  zoologico:  { nome: 'Zoológico', grupo: 'Parques', custo: 7500, mat: { madeira: 20, tijolo: 10 }, manut: 480, raio: 9, libera: 1000, cob: 'praca', unico: true, alegra: 3, turismo: 1300, semRede: true, desc: 'Girafa, elefante e onça em áreas amplas e verdes.' },

  igreja:     { nome: 'Igreja matriz', grupo: 'Lazer', custo: 1500, mat: { tijolo: 12, madeira: 8 }, manut: 40, libera: 120, unico: true, alegra: 3, turismo: 80, desc: 'O sino marca as horas e a escadaria vira ponto de encontro.' },
  mercado:    { nome: 'Mercado municipal', grupo: 'Lazer', custo: 3000, mat: { tijolo: 14, madeira: 10, vidro: 4 }, manut: 240, libera: 500, unico: true, alegra: 2, turismo: 640, desc: 'Queijos, temperos e pastel. Atrai visitantes, que deixam dinheiro na cidade.' },
  museu:      { nome: 'Museu', grupo: 'Lazer', custo: 5000, mat: { tijolo: 16, vidro: 12, aco: 8 }, manut: 400, libera: 900, unico: true, alegra: 2, turismo: 1000, desc: 'Guarda a história da cidade e atrai visitantes.' },
  teatro:     { nome: 'Teatro', grupo: 'Lazer', custo: 6500, mat: { tijolo: 18, madeira: 10, moveis: 10 }, manut: 480, libera: 1100, unico: true, alegra: 3, turismo: 1150, desc: 'Peças, concertos e fila na bilheteria.' },
  roda:       { nome: 'Roda-gigante', grupo: 'Lazer', custo: 9000, mat: { aco: 24 }, manut: 600, libera: 1500, unico: true, alegra: 4, turismo: 1800, desc: 'A melhor vista da cidade. Todo turista quer uma foto.' },
  campoFut:   { nome: 'Campo do time', grupo: 'Lazer', custo: 3200, mat: { tijolo: 10, madeira: 10 }, manut: 220, libera: 350, alegra: 2, turismo: 120, unico: true, desc: 'Arquibancada de madeira e torcida de coração. A cada 3 dias tem jogo, com bilheteria e trânsito.' },
  estadio:    { nome: 'Estádio', grupo: 'Lazer', custo: 15000, mat: { aco: 30, tijolo: 40, vidro: 10 }, manut: 1000, libera: 2000, unico: true, alegra: 8, turismo: 1700, desc: 'Orgulho da cidade. A cada 3 dias tem jogo: bilheteria cheia, ruas lotadas e festa quando o time ganha.' },
  aeroporto:  { nome: 'Aeroporto', grupo: 'Lazer', custo: 30000, mat: { aco: 40, vidro: 30, tijolo: 30 }, manut: 2000, libera: 3000, unico: true, polui: 12, turismo: 5200, desc: 'Traz turistas de longe. Faz barulho: deixe longe das casas.' },

  praia:      { nome: 'Praia', grupo: 'Praia', custo: 60, manut: 6, modo: 'area', raio: 3, cob: 'praca', turismo: 28, sazonal: true, pertoAgua: 2, semRede: true, desc: 'Areia, guarda-sóis e banhistas. Arraste perto do mar, do rio ou de um lago. Lota no verão.' },
  calcadao:   { nome: 'Calçadão', grupo: 'Praia', custo: 50, manut: 4, modo: 'linha', raio: 3, cob: 'praca', turismo: 10, pertoAgua: 4, semRede: true, desc: 'Piso de ondas, coqueiros e gente caminhando à beira da água.' },
  quiosque:   { nome: 'Quiosque', grupo: 'Praia', custo: 400, mat: { madeira: 5 }, manut: 50, turismo: 170, sazonal: true, pertoAgua: 3, semRede: true, desc: 'Água de coco, peixe frito e mesas com vista para a água.' },
  volei:      { nome: 'Vôlei de praia', grupo: 'Praia', custo: 350, mat: { madeira: 3 }, manut: 30, raio: 5, cob: 'praca', turismo: 60, sazonal: true, pertoAgua: 3, semRede: true, desc: 'Rede na areia e torneio todo domingo.' },
  salvaVidas: { nome: 'Posto salva-vidas', grupo: 'Praia', custo: 600, mat: { madeira: 6 }, manut: 80, raio: 6, libera: 80, seguro: 0.3, pertoAgua: 2, semRede: true, desc: 'Com gente de olho no mar, a praia em volta recebe 30% mais visitantes.' },
  pier:       { nome: 'Píer', grupo: 'Praia', custo: 900, mat: { madeira: 14 }, manut: 60, libera: 150, turismo: 300, naAgua: true, semRede: true, desc: 'Passarela de madeira sobre a água, com pescadores e pôr do sol. Comece encostado na terra.' },

  aterro:     { nome: 'Aterro no mar', grupo: 'Mar', custo: 80, manut: 0, modo: 'area', aterra: true, desc: 'Transforma mar raso em terreno. Comece encostado na terra.' },
  porto:      { nome: 'Porto pesqueiro', grupo: 'Mar', custo: 1800, mat: { madeira: 12 }, manut: 140, faz: ['peixe', 40], vagas: 14, beiraMar: true, desc: 'Barcos saem cedo e voltam com peixe, que também alimenta a cidade.' },
  farol:      { nome: 'Farol', grupo: 'Mar', custo: 1200, mat: { tijolo: 10 }, manut: 40, beiraMar: true, unico: true, alegra: 2, turismo: 240, desc: 'Guia os barcos e aparece em todo cartão-postal.' },
  eolicaMar:  { nome: 'Eólica marinha', grupo: 'Mar', custo: 2400, mat: { aco: 10 }, manut: 140, energia: 280, noMar: true, libera: 400, desc: 'Fica dentro do mar e pega vento forte. Um cabo submarino a liga à cidade.' },
  marina:     { nome: 'Marina', grupo: 'Mar', custo: 4000, mat: { madeira: 20 }, manut: 280, beiraMar: true, turismo: 850, libera: 500, desc: 'Veleiros e lanchas de visitantes.' },
  resort:     { nome: 'Hotel de praia', grupo: 'Mar', custo: 7000, mat: { tijolo: 20, vidro: 14, moveis: 12 }, manut: 480, beiraMar: true, alegra: 2, turismo: 1500, libera: 900, desc: 'Piscina, coqueiros e vista para o mar.' },
  portoCarga: { nome: 'Porto de carga', grupo: 'Mar', custo: 9000, mat: { aco: 24, tijolo: 20 }, manut: 500, beiraMar: true, unico: true, vagas: 30, polui: 10, libera: 1000, desc: 'Navios levam seus materiais para longe: você vende tudo por 50% a mais.' },
  plataforma: { nome: 'Plataforma de petróleo', grupo: 'Mar', custo: 14000, mat: { aco: 40 }, manut: 900, noMar: true, semRede: true, polui: 14, exporta: 3400, libera: 1500, desc: 'Fica no mar, tira petróleo e vende para fora.' },
};

// Materiais. preco = valor de referência; comprar custa mais e vender rende menos
const ITENS = {
  madeira: { nome: 'Madeira', preco: 8 }, pedra: { nome: 'Pedra', preco: 8 }, ferro: { nome: 'Minério de ferro', preco: 11 }, tijolo: { nome: 'Tijolos', preco: 20 },
  aco: { nome: 'Aço', preco: 40 }, vidro: { nome: 'Vidro', preco: 32 }, moveis: { nome: 'Móveis', preco: 46 }, mercadorias: { nome: 'Mercadorias', preco: 16 },
  graos: { nome: 'Grãos', preco: 5 }, leite: { nome: 'Leite', preco: 9 }, peixe: { nome: 'Peixe', preco: 10 }, alimentos: { nome: 'Alimentos', preco: 16 },
};
const ESTOQUE_INICIAL = { madeira: 40, pedra: 20, ferro: 0, tijolo: 40, aco: 8, vidro: 8, moveis: 0, mercadorias: 10, graos: 0, leite: 0, peixe: 0, alimentos: 0 };
// O que cada nível gasta. As lojas da cidade fabricam as mercadorias.
const MATERIAL_NIVEL = [, , { madeira: 2 }, { madeira: 3, tijolo: 1 }, { madeira: 4, tijolo: 3 }, { tijolo: 6, madeira: 4, mercadorias: 2 }, { tijolo: 8, madeira: 5, mercadorias: 3 }, { tijolo: 10, aco: 2, mercadorias: 4 }, { tijolo: 12, aco: 4, vidro: 3, mercadorias: 5 },
  { tijolo: 12, aco: 7, vidro: 5, mercadorias: 6 }, { tijolo: 12, aco: 9, vidro: 7, moveis: 2, mercadorias: 7 }, { aco: 12, vidro: 9, moveis: 4, mercadorias: 8 }, { aco: 15, vidro: 12, moveis: 6, mercadorias: 9 }, { aco: 18, vidro: 15, moveis: 8, mercadorias: 10 }, { aco: 24, vidro: 20, moveis: 12, mercadorias: 14 }];
const VALOR_DO_NIVEL = n => n < 3 ? 0 : n < 5 ? 34 : n < 7 ? 42 : n < 9 ? 48 : n < 11 ? 54 : n < 13 ? 60 : 66; // valor do terreno exigido
const NOMES_REGIAO = ['Vale do Lago', 'Morro Verde', 'Lagoa Norte', 'Praia Norte', 'Sítio do Poente', 'Centro Velho', 'Centro', 'Praia Central', 'Lago Grande', 'Bairro Sul', 'Jardim do Sul', 'Porto Novo', 'Lagoa do Sul', 'Beira Rio', 'Foz do Rio', 'Praia das Ilhas'];

const NOME_NIVEL = {
  res: ['Casa à venda', 'Casa', 'Prédio de apartamentos', 'Torre residencial'],
  com: ['Loja para alugar', 'Loja', 'Galeria', 'Torre de escritórios'],
  ind: ['Oficina vazia', 'Oficina', 'Fábrica', 'Complexo industrial'],
};

// Cada terreno sorteia um número (v) que define o modelo e a combinação de cores.
// São 12 modelos de casa e 12 de loja nos níveis 1 a 4; depois vêm prédios e torres, cada vez mais altos.
const COMBINACOES = 36;
const modeloNovo = i => (Math.imul(i + 7, 2654435761) >>> 9) % COMBINACOES; // o modelo que nasce em cada terreno: o mesmo que aparece antes de construir
// Níveis 1 a 4: três modelos de casa ou de loja em cada um, do mais simples ao mais caprichado
const GRUPOS = { res: [, [0, 6, 9], [3, 10, 11], [4, 5, 8], [1, 2, 7]], com: [, [0, 1, 5], [3, 10, 11], [2, 4, 6], [7, 8, 9]] };
const faixa = n => n < 1 ? 0 : n < 5 ? 1 : n < 9 ? 2 : 3; // casa, prédio médio ou torre
const MODELOS = {
  res: [null, [
    ['Casa colonial', 'Paredes caiadas, barrado colorido e telhas de barro, como nas cidades históricas.'],
    ['Sobrado', 'Dois andares, com varanda em cima para ver o movimento da rua.'],
    ['Casa moderna', 'Linhas retas, muito vidro e piscina na frente.'],
    ['Chalé', 'Telhado alto, madeira e chaminé. Cheira a bolo no forno.'],
    ['Casa com garagem', 'Espaçosa, com jardim e lugar para o carro da família.'],
    ['Casas geminadas', 'Três casinhas coloridas, parede com parede. Todo mundo se conhece.'],
    ['Casa de vila', 'Alpendre com rede, piso de cimento queimado e vaso na janela.'],
    ['Casarão', 'Casa antiga com torre, orgulho da família há gerações.'],
    ['Casa ecológica', 'Telhado verde, painéis solares e horta no quintal.'],
    ['Bangalô', 'Teto de palha e deque de madeira, com clima de praia.'],
    ['Casa contêiner', 'Dois contêineres empilhados viraram um lar cheio de estilo.'],
    ['Casa de tijolinho', 'Tijolo à vista, janelas em arco e um pé de laranja na frente.']],
  [['Prédio de tijolinho', 'Quatro andares com sacadas e vizinhos de longa data.'], ['Edifício Jardim', 'Plantas nas varandas e uma horta coletiva no terraço.'], ['Prédio com lojinha', 'Apartamentos em cima, comércio no térreo.'], ['Edifício Art Déco', 'Cantos arredondados e frisos dos anos 40.'], ['Residencial Cobogó', 'Fachada de elementos vazados que deixa o vento passar.'], ['Condomínio Terraço', 'Andares em degraus, cada um com seu quintal suspenso.']],
  [['Torre das Varandas', 'Uma varanda por andar, todas com vista.'], ['Edifício Horizonte', 'Torre em degraus, com jardins nos terraços.'], ['Residencial Mirante', 'Fachada de vidro e piscina na cobertura.'], ['Torre Gêmea', 'Dois blocos ligados por uma passarela lá em cima.'], ['Torre Bosque', 'Árvores de verdade em todos os andares.'], ['Edifício Onda', 'Varandas em curva, como as do centro de São Paulo.']]],
  com: [null, [
    ['Padaria', 'Pão quentinho às seis da manhã e fila no domingo.'], ['Mercadinho', 'Frutas, verduras e a caderneta do fiado.'], ['Farmácia', 'Remédios, vitaminas e uma balança na entrada.'],
    ['Café', 'Mesinhas na calçada e o melhor pão de queijo da região.'], ['Livraria', 'Estantes até o teto e um gato dormindo na vitrine.'], ['Sorveteria', 'Vinte sabores. O de milho verde acaba primeiro.'],
    ['Restaurante', 'Prato feito no almoço e música ao vivo na sexta.'], ['Banco', 'Colunas na entrada e fila no caixa eletrônico.'], ['Posto de gasolina', 'Combustível, calibrador e lanche na conveniência.'],
    ['Academia', 'Esteiras na vitrine. Lota em janeiro.'], ['Pet shop', 'Banho, tosa e ração. Todos os clientes abanam o rabo.'], ['Floricultura', 'Buquês, vasos e um cheiro bom na calçada.']],
  [['Cinema', 'Duas salas, pipoca na manteiga e letreiro aceso à noite.'], ['Hotel', 'Recebe viajantes e tem café da manhã colonial.'], ['Galeria de lojas', 'Roupas, celulares e conserto de sapato no mesmo lugar.'], ['Supermercado', 'Corredores largos, padaria própria e estacionamento.'], ['Prédio de consultórios', 'Dentista, advogado e contador no mesmo elevador.'], ['Loja de departamentos', 'Quatro andares de vitrine e liquidação em janeiro.']],
  [['Torre Cristal', 'Escritórios com paredes de vidro e antena no topo.'], ['Centro Empresarial', 'Muitas empresas e elevadores sempre cheios.'], ['Torre Aurora', 'Topo inclinado que brilha no pôr do sol.'], ['Banco Central', 'Pedra clara, cobre no topo e muita segurança.'], ['Torre Espiral', 'Cada andar gira um pouco em relação ao de baixo.'], ['Torre Agulha', 'A mais fina da cidade, com luz no alto.']]],
  ind: [null, [['Oficina', 'Consertos, solda e rádio ligado o dia todo.'], ['Depósito', 'Contêineres chegam e saem a toda hora.'], ['Serraria', 'Toras de reflorestamento viram tábuas e móveis.']], [['Fábrica', 'Linha de produção com turnos de dia e de noite.'], ['Cervejaria', 'Tanques de cobre e cheiro de malte no ar.'], ['Tecelagem', 'Fios, tecidos e máquinas que não param.']], [['Complexo industrial', 'Muitos empregos, muita produção e bastante fumaça.']]],
};
const TERRENO_VAZIO = { res: 'Casa nova, esperando a primeira família. Alguém se muda quando há procura, energia e água.', com: 'Loja nova, esperando quem alugue. Precisa de moradores na cidade, energia e água.', ind: 'Oficina nova, esperando quem trabalhe nela. Precisa de moradores na cidade, energia e água.' };
const modeloDe = p => { const m = MODELOS[p.t] && MODELOS[p.t][faixa(p.n)]; return m ? m[p.n < 5 && GRUPOS[p.t] ? GRUPOS[p.t][p.n][p.v % 3] : p.v % m.length] : null; };
const nomePredio = p => { const m = modeloDe(p); return m ? m[0] : NOME_NIVEL[p.t] ? NOME_NIVEL[p.t][faixa(p.n)] : TIPOS[p.t].nome; };
const descricaoPredio = p => { const m = modeloDe(p); return m ? m[1] : TERRENO_VAZIO[p.t] || TIPOS[p.t].desc; };

// Estações. consumo multiplica o gasto de energia; solar, o rendimento das usinas solares;
// tarde = horas a mais (ou a menos) de luz no fim do dia.
const DIAS_ESTACAO = 3;
const ESTACOES = [
  { nome: 'Primavera', consumo: 1, solar: 1, humor: 4, chuva: 0.0035, tarde: 0, aviso: 'Chegou a primavera! Os jardins floriram e os moradores estão mais satisfeitos.' },
  { nome: 'Verão', consumo: 1.1, solar: 1.2, humor: 2, chuva: 0.0055, tarde: 0.9, aviso: 'Chegou o verão! Os ventiladores gastam 10% mais energia, mas as usinas solares rendem mais.' },
  { nome: 'Outono', consumo: 1, solar: 1, humor: 0, chuva: 0.0025, tarde: -0.3, aviso: 'Chegou o outono! As folhas estão caindo. Bom momento para reforçar a energia antes do frio.' },
  { nome: 'Inverno', consumo: 1.15, solar: 0.75, humor: -2, chuva: 0.005, tarde: -1.1, aviso: 'Chegou o inverno! O aquecimento gasta 15% mais energia e as usinas solares rendem menos.' },
];

// Índice = nível do prédio (0 = terreno vazio)
const MORADORES = [0, 4, 7, 10, 14, 20, 28, 38, 50, 64, 80, 100, 124, 152, 190];
const VAGAS = { com: [0, 3, 5, 7, 10, 14, 19, 25, 33, 42, 53, 66, 82, 100, 125], ind: [0, 6, 8, 10, 13, 18, 24, 32, 40, 50, 60, 74, 90, 108, 130] };
const CONSUMO = { res: [0, 1, 2, 2, 3, 5, 7, 9, 12, 15, 19, 24, 29, 35, 44], com: [0, 1, 2, 2, 3, 5, 7, 9, 12, 15, 19, 24, 29, 35, 44], ind: [0, 3, 4, 5, 6, 8, 11, 14, 17, 21, 25, 30, 36, 42, 50] };

const IMPOSTO_POR_MORADOR = 0.48;  // R$ por dia, para cada 1% de imposto
const IMPOSTO_POR_VAGA = 0.48;


const EMPRESTIMO = { valor: 10000, parcela: 500, parcelas: 24 }; // uma parcela a cada fechamento
const PARTE_MUDANCA = 0.2; // mudar um prédio de lugar custa 20% do preço dele
const CUSTO_BRIGADA = 200;

const MARCOS = [
  { pop: 0, titulo: 'Povoado', premio: 0 },
  { pop: 60, titulo: 'Vila', premio: 1000 },
  { pop: 300, titulo: 'Distrito', premio: 2500 },
  { pop: 800, titulo: 'Cidade pequena', premio: 5000 },
  { pop: 2000, titulo: 'Cidade', premio: 10000 },
  { pop: 4000, titulo: 'Cidade grande', premio: 20000 },
  { pop: 8000, titulo: 'Metrópole', premio: 50000 },
  { pop: 20000, titulo: 'Megalópole', premio: 150000 },
];
