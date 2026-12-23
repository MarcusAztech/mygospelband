import type { Aula } from '@mgb/contratos';
import { AFINACAO_VIOLAO as afinacao, formas, golpesDeMao, noBraco, noTempo } from './cordas.js';

type Forma = { nome: string; casas: (number | null)[] };
const escolher = <N extends string>(tabela: Record<N, Forma['casas']>) => (...nomes: N[]): Forma[] => nomes.map((nome) => ({ nome, casas: tabela[nome] }));

const outras = escolher({
  F: [1, 3, 3, 2, 1, 1],
  'F#m': [2, 4, 4, 2, 2, 2],
  D7: [null, null, 0, 2, 1, 2],
  G7: [3, 2, 0, 0, 0, 1],
  E7: [0, 2, 0, 1, 0, 0],
  B7: [null, 2, 1, 2, 0, 2],
  'D/F#': [2, null, 0, 2, 3, 2],
  'G/B': [null, 2, 0, 0, 0, 3],
});
/** Anelar e mínimo ficam na casa 3 das duas cordas finas. */
const presas = escolher({
  G: [3, 2, 0, 0, 3, 3],
  Cadd9: [null, 3, 2, 0, 3, 3],
  Em7: [0, 2, 2, 0, 3, 3],
  Dsus4: [null, null, 0, 2, 3, 3],
});
/** Formas de G, D, Em e C com o capotraste na casa 2; o nome é o do acorde que soa. */
const comCapo = formas('G', 'D', 'Em', 'C').map((f, i) => ({ ...f, nome: ['A', 'E', 'F#m', 'D'][i]! }));

const [G, D, Em, C, Am] = formas('G', 'D', 'Em', 'C', 'Am') as [Forma, Forma, Forma, Forma, Forma];

export const aulasViolao: Aula[] = [
  {
    id: 'violao-1-1', titulo: 'Afinar as seis cordas', minutos: 6,
    teoria: [
      'As cordas são contadas de baixo para cima: a 1ª é a mais fina e a 6ª é a mais grossa. Da 6ª para a 1ª: Mi, Lá, Ré, Sol, Si, Mi.',
      'Aperte a tarraxa para subir o som e afrouxe para descer. Se passou do ponto, desça um pouco e suba de novo: a corda segura melhor.',
    ],
    dica: 'Violão desafinado faz músico bom parecer ruim. Afine toda vez, mesmo que tenha afinado ontem.',
    exercicios: [
      { id: 'a', tipo: 'afinar', instrucao: 'Toque uma corda de cada vez e ajuste até o ponteiro parar no meio.', afinacao, toleranciaCents: 10 },
    ],
  },
  {
    id: 'violao-1-2', titulo: 'Cordas soltas', minutos: 5,
    teoria: [
      'Corda solta é a corda tocada sem apertar nenhuma casa. No desenho, ela fica na coluna "solta".',
      'No desenho, a corda mais fina fica em cima e a mais grossa embaixo, ao contrário do que você vê no violão.',
      'Apoie o antebraço na caixa e toque uma corda por vez, deixando a nota soar.',
    ],
    dica: 'Olhe para o desenho, não para o violão. Seus dedos aprendem o caminho sozinhos.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Da mais grossa para a mais fina: Mi, Lá, Ré, Sol, Si, Mi.', afinacao, notas: noBraco([6, 0], [5, 0], [4, 0], [3, 0], [2, 0], [1, 0]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Agora pulando: 6ª, 4ª, 5ª, 3ª.', afinacao, notas: noBraco([6, 0], [4, 0], [5, 0], [3, 0]) },
    ],
  },
  {
    id: 'violao-1-3', titulo: 'As primeiras casas', minutos: 7,
    teoria: [
      'Casa é o espaço entre dois trastes. Cada casa sobe meio tom. Aperte logo atrás do traste, com a ponta do dedo.',
      'Use um dedo por casa: indicador na 1ª, médio na 2ª e anelar na 3ª.',
    ],
    dica: 'Se a corda zumbir, chegue mais perto do traste. Força demais só cansa a mão.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Na 1ª corda: Mi (solta), Fá (casa 1) e Sol (casa 3).', afinacao, notas: noBraco([1, 0], [1, 1], [1, 3]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Na 2ª corda: Si (solta), Dó (casa 1) e Ré (casa 3).', afinacao, notas: noBraco([2, 0], [2, 1], [2, 3]) },
      { id: 'c', tipo: 'cordas', instrucao: 'A escala de Dó, começando na 5ª corda.', afinacao, notas: noBraco([5, 3], [4, 0], [4, 2], [4, 3], [3, 0], [3, 2], [2, 0], [2, 1]) },
    ],
  },
  {
    id: 'violao-2-1', titulo: 'Seu primeiro acorde: Em', minutos: 6,
    teoria: [
      'O Mi menor (Em) usa só dois dedos: médio na 5ª corda e anelar na 4ª, os dois na casa 2. Todas as cordas soam.',
      'Antes de bater, toque corda por corda para conferir se todas soam limpas.',
    ],
    dica: 'Dedo em pé, na pontinha. Dedo deitado abafa a corda do lado.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Monte o Em e toque todas as cordas para baixo.', afinacao, acordes: formas('Em') },
      { id: 'b', tipo: 'cifras', instrucao: 'Solte a mão, monte de novo e toque. Três vezes.', afinacao, acordes: formas('Em', 'Em', 'Em') },
    ],
  },
  {
    id: 'violao-2-2', titulo: 'C e G', minutos: 9,
    teoria: [
      'No Dó maior (C), toque da 5ª corda até a 1ª. No Sol maior (G), toque as seis cordas.',
      'O X no desenho é corda que não se toca.',
    ],
    dica: 'Não tire um dedo de cada vez. Levante a mão e desça com a forma pronta no ar.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o Dó maior (C).', afinacao, acordes: formas('C') },
      { id: 'b', tipo: 'cifras', instrucao: 'Toque o Sol maior (G).', afinacao, acordes: formas('G') },
      { id: 'c', tipo: 'cifras', instrucao: 'Agora troque: C, G, C, G.', afinacao, acordes: formas('C', 'G', 'C', 'G') },
    ],
  },
  {
    id: 'violao-2-3', titulo: 'D e a sequência do louvor', minutos: 10,
    teoria: [
      'O Ré maior (D) usa só as quatro cordas finas.',
      'Em, C, G e D é a sequência vi–IV–I–V no tom de Sol. Muitas músicas congregacionais usam esses quatro acordes, em alguma ordem.',
    ],
    dica: 'Entre G e D, o anelar quase não anda. Procure sempre o dedo que pode ficar.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o Ré maior (D).', afinacao, acordes: formas('D') },
      { id: 'b', tipo: 'cifras', instrucao: 'A sequência: Em, C, G, D.', afinacao, acordes: formas('Em', 'C', 'G', 'D') },
    ],
  },
  {
    id: 'violao-2-4', titulo: 'Am e o Fá sem sofrimento', minutos: 9,
    teoria: [
      'O Lá menor (Am) tem a mesma forma do E, com cada dedo na corda mais fina ao lado.',
      'O Fá com pestana assusta todo mundo. Comece pelo Fá de quatro cordas: o indicador aperta só as duas mais finas.',
    ],
    dica: 'O Fá sai feio nas primeiras vinte vezes. Na vigésima primeira ele sai menos feio.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o Lá menor (Am).', afinacao, acordes: formas('Am') },
      { id: 'b', tipo: 'cifras', instrucao: 'Toque o Fá (F) nas quatro cordas finas.', afinacao, acordes: formas('F') },
      { id: 'c', tipo: 'cifras', instrucao: 'Junte tudo: C, G, Am, F.', afinacao, acordes: formas('C', 'G', 'Am', 'F') },
    ],
  },
  {
    id: 'violao-3-1', titulo: 'Uma batida por tempo', minutos: 6,
    teoria: [
      'A mão direita é o relógio. Escolha um acorde fácil, como o Em, e bata para baixo em cada tempo.',
      'Os cliques marcam a contagem de quatro. Depois siga a grade na tela, sem parar.',
    ],
    dica: 'Errou o acorde? Continue batendo. A congregação perdoa a nota, mas não perdoa o buraco.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Quatro batidas para baixo por compasso, bem iguais.', bpm: 70, ...golpesDeMao('B.B.B.B.', 2) },
      { id: 'b', tipo: 'batida', instrucao: 'O mesmo, um pouco mais rápido.', bpm: 90, ...golpesDeMao('B.B.B.B.', 4) },
    ],
  },
  {
    id: 'violao-3-2', titulo: 'Para baixo e para cima', minutos: 7,
    teoria: [
      'Entre um tempo e outro cabe uma batida para cima. Conte: um e dois e três e quatro e.',
      'No número a mão desce, no "e" a mão sobe. Para cima, basta pegar as cordas finas.',
    ],
    dica: 'O braço nunca para: desce e sobe o tempo todo, mesmo quando não encosta nas cordas.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Todas as colcheias: baixo, cima, baixo, cima.', bpm: 70, ...golpesDeMao('BCBCBCBC', 2) },
    ],
  },
  {
    id: 'violao-3-3', titulo: 'A batida que serve para quase tudo', minutos: 9,
    teoria: [
      'Baixo, baixo-cima, cima-baixo-cima. É a batida mais usada para acompanhar música congregacional.',
      'No tempo três a mão desce sem tocar. Esse silêncio é o que dá o balanço.',
    ],
    dica: 'Fale o ritmo antes de tocar: "tum, tum-tá, tá-tum-tá". Se a boca faz, a mão faz.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Devagar, com um acorde só.', bpm: 66, ...golpesDeMao('B.BC.CBC', 2) },
      { id: 'b', tipo: 'batida', instrucao: 'No andamento de uma música: troque de acorde a cada compasso (Em, C, G, D).', bpm: 80, ...golpesDeMao('B.BC.CBC', 4), acordes: noTempo([0, Em], [4, C], [8, G], [12, D]) },
    ],
  },
  {
    id: 'violao-3-4', titulo: 'O balanço do 6/8', minutos: 8,
    teoria: [
      'Em 6/8 cada compasso tem seis colcheias, com apoio no 1 e no 4: UM, dois, três, QUATRO, cinco, seis.',
      'É o compasso de muita música lenta de adoração. A mão balança, não marcha.',
    ],
    dica: 'Se você contar até quatro, a música escapa. Conte até seis.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Só o apoio: para baixo no 1 e no 4.', compasso: '6/8', bpm: 50, ...golpesDeMao('B..B..', 2, 3) },
      { id: 'b', tipo: 'batida', instrucao: 'A batida completa: baixo, espera, baixo, cima, baixo, cima.', compasso: '6/8', bpm: 44, ...golpesDeMao('B.BCBC', 2, 3) },
    ],
  },
  {
    id: 'violao-4-1', titulo: 'Pestana: F e Bm', minutos: 10,
    teoria: [
      'Pestana é o indicador deitado, apertando várias cordas de uma vez. O Fá inteiro é a forma do E empurrada uma casa para a frente, com o indicador deitado na casa 1.',
      'O Si menor (Bm) é a forma do Am levada para a casa 2. Quem toca em Ré e em Sol encontra esse acorde toda semana.',
    ],
    dica: 'Role o indicador um pouco para o lado do polegar: o osso aperta melhor que a carne. Cansou, descanse.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o Fá com pestana, nas seis cordas.', afinacao, acordes: outras('F') },
      { id: 'b', tipo: 'cifras', instrucao: 'Toque o Si menor (Bm).', afinacao, acordes: formas('Bm') },
      { id: 'c', tipo: 'cifras', instrucao: 'No tom de Ré: D, A, Bm, G.', afinacao, acordes: formas('D', 'A', 'Bm', 'G') },
    ],
  },
  {
    id: 'violao-4-2', titulo: 'O baixo depois da barra', minutos: 8,
    teoria: [
      'Em D/F#, o acorde é Ré e a nota mais grave é Fá#. A letra depois da barra é o baixo.',
      'Esses acordes ligam um ao outro: em G, D/F#, Em a nota grave desce Sol, Fá#, Mi, como uma escada.',
    ],
    dica: 'No D/F#, o indicador pega a 6ª corda na casa 2. Se tiver baixista, deixe que ele faça a escada e toque só o D.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque D/F# e depois G/B.', afinacao, acordes: outras('D/F#', 'G/B') },
      { id: 'b', tipo: 'cifras', instrucao: 'A escada: G, D/F#, Em, e a volta: G/B, C.', afinacao, acordes: [...formas('G'), ...outras('D/F#'), ...formas('Em'), ...outras('G/B'), ...formas('C')] },
    ],
  },
  {
    id: 'violao-4-3', titulo: 'Dois dedos que não saem do lugar', minutos: 9,
    teoria: [
      'Deixe o anelar e o mínimo na casa 3 das duas cordas finas e troque só os outros dedos. É assim que muita música de adoração soa aberta e ligada.',
      'Os nomes mudam um pouco: Em7, Cadd9 e Dsus4 são Em, C e D com uma nota a mais ou trocada.',
    ],
    dica: 'Se a cifra pede só C ou Em, confira com o teclado antes de usar essas formas. Nem toda música quer essa cor.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o G com os dois dedos na casa 3.', afinacao, acordes: presas('G') },
      { id: 'b', tipo: 'cifras', instrucao: 'Troque sem levantar os dois dedos: G, Cadd9, Em7, Dsus4.', afinacao, acordes: presas('G', 'Cadd9', 'Em7', 'Dsus4') },
    ],
  },
  {
    id: 'violao-4-4', titulo: 'Capotraste: o tom muda, a mão não', minutos: 8,
    teoria: [
      'O capotraste aperta todas as cordas numa casa e sobe o som inteiro. Na casa 2, a forma de G soa A.',
      'Use quando o tom do cantor pede acordes difíceis. A coluna "solta" do desenho passa a ser o capotraste.',
    ],
    dica: 'Avise a banda do tom que soa, não da forma que você faz. Dizer "estou em Sol" com capotraste na 2 derruba o baixista.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Capotraste na casa 2. Faça as formas de G, D, Em e C: vão soar A, E, F#m e D.', afinacao: afinacao.map((n) => n + 2), acordes: comCapo },
    ],
  },
  {
    id: 'violao-4-5', titulo: 'Dedilhado para o começo da música', minutos: 10,
    teoria: [
      'No dedilhado, o polegar toca a nota grave e os outros dedos tocam as três cordas finas, uma de cada vez.',
      'Indicador na 3ª corda, médio na 2ª e anelar na 1ª. A mão fica parada; só os dedos mexem.',
    ],
    dica: 'Toque devagar e deixe cada nota terminar de falar. Dedilhado corrido vira nervosismo.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Em Em: grave, 3ª, 2ª, 1ª, 2ª, 3ª.', afinacao, notas: noBraco([6, 0], [3, 0], [2, 0], [1, 0], [2, 0], [3, 0]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Em C, com o mesmo desenho da mão direita.', afinacao, notas: noBraco([5, 3], [3, 0], [2, 1], [1, 0], [2, 1], [3, 0]) },
    ],
  },
  {
    id: 'violao-4-6', titulo: 'Contar até três', minutos: 7,
    teoria: [
      'Em 3/4 cada compasso tem três tempos: UM, dois, três. É o compasso da valsa e de muitos hinos.',
      'O primeiro tempo é o mais forte. Os outros dois respondem mais leves.',
    ],
    dica: 'Sabe contar até quatro? Então pare um antes.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Três batidas para baixo por compasso.', compasso: '3/4', bpm: 80, ...golpesDeMao('B.B.B.', 4) },
      { id: 'b', tipo: 'batida', instrucao: 'Com a mão subindo: baixo, baixo-cima, baixo-cima.', compasso: '3/4', bpm: 80, ...golpesDeMao('B.BCBC', 4) },
    ],
  },
  {
    id: 'violao-5-1', titulo: 'O tom de Lá', minutos: 10,
    teoria: [
      'Os acordes principais de Lá são A, E, F#m e D. O A usa três dedos na mesma casa; o E é o Em com o indicador na 3ª corda, casa 1.',
      'O F#m é a pestana na casa 2, com o desenho do Em na frente.',
    ],
    dica: 'O A aperta os dedos num espaço pequeno. Se não couber, deite um dedo só sobre as três cordas.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque A e E.', afinacao, acordes: formas('A', 'E') },
      { id: 'b', tipo: 'cifras', instrucao: 'A sequência: A, E, F#m, D.', afinacao, acordes: [...formas('A', 'E'), ...outras('F#m'), ...formas('D')] },
    ],
  },
  {
    id: 'violao-5-2', titulo: 'A sétima que puxa de volta', minutos: 9,
    teoria: [
      'O 7 depois da letra acrescenta uma nota que pede para voltar. D7 puxa para G, G7 puxa para C e E7 puxa para A.',
      'São formas abertas, sem pestana.',
    ],
    dica: 'Se a cifra não pede o 7, pergunte antes de colocar. Bem usado, ele avisa; mal usado, ele assusta.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque D7 e descanse em G.', afinacao, acordes: [...outras('D7'), ...formas('G')] },
      { id: 'b', tipo: 'cifras', instrucao: 'G7 e C; depois E7 e A.', afinacao, acordes: [...outras('G7'), ...formas('C'), ...outras('E7'), ...formas('A')] },
    ],
  },
  {
    id: 'violao-5-3', titulo: 'Subir o tom no último refrão', minutos: 10,
    teoria: [
      'Para subir de Sol para Lá, toque antes o acorde que puxa para o tom novo. Para chegar em A, ele é o E7.',
      'Depois dele, G, D, Em, C vira A, E, F#m, D.',
    ],
    dica: 'Treine só a virada até ela sair sem pensar. O resto você já sabe.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'A passagem: G, C, E7, A.', afinacao, acordes: [...formas('G', 'C'), ...outras('E7'), ...formas('A')] },
      { id: 'b', tipo: 'cifras', instrucao: 'Inteira: G, D, Em, C, E7 e, em Lá, A, E, F#m, D.', afinacao, acordes: [...formas('G', 'D', 'Em', 'C'), ...outras('E7'), ...formas('A', 'E'), ...outras('F#m'), ...formas('D')] },
    ],
  },
  {
    id: 'violao-5-4', titulo: 'Estrofe leve, refrão cheio', minutos: 8,
    teoria: [
      'Uma música cresce quando a banda começa com pouco. Na estrofe, bata uma vez por compasso e deixe soar.',
      'No refrão entra a batida inteira. O andamento é o mesmo nos dois.',
    ],
    dica: 'Tocar pouco dá vontade de correr. Continue contando até quatro por dentro.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Dois compassos de estrofe e dois de refrão.', bpm: 72, ...golpesDeMao('B.......B.......B.BC.CBCB.BC.CBC', 1) },
      { id: 'b', tipo: 'batida', instrucao: 'Ida e volta: estrofe, refrão, estrofe, refrão.', bpm: 80, ...golpesDeMao('B.......B.......B.BC.CBCB.BC.CBC', 2) },
    ],
  },
  {
    id: 'violao-6-1', titulo: 'Quatro batidas por tempo', minutos: 8,
    teoria: [
      'A semicolcheia divide o tempo em quatro. Conte em voz alta, bem igual: um i e a, dois i e a.',
      'A mão desce no número e no "e", e sobe no "i" e no "a". Encoste a mão esquerda nas cordas, sem apertar, e treine só o ritmo.',
    ],
    dica: 'O braço mexe pouco: quem faz semicolcheia é o pulso, solto.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Uma batida no 1, quatro no 2, uma no 3, quatro no 4.', bpm: 60, ...golpesDeMao('B...BCBCB...BCBC', 2, 4) },
      { id: 'b', tipo: 'batida', instrucao: 'Desce, desce, sobe: o número, o "e" e o "a", em todos os tempos.', bpm: 60, ...golpesDeMao('B.BCB.BCB.BCB.BC', 2, 4) },
    ],
  },
  {
    id: 'violao-6-2', titulo: 'A batida de música lenta', minutos: 9,
    teoria: [
      'Em música lenta, a batida em colcheias fica vazia. Com semicolcheias ela enche sem acelerar.',
      'No meio do compasso a mão desce no 3 sem tocar e volta no "i". É esse vazio que dá o balanço.',
    ],
    dica: 'A mão nunca para. Quando não toca, ela passa por cima das cordas.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Metade do desenho: 1, depois 2, "e", "a". Repita no 3 e no 4.', bpm: 60, ...golpesDeMao('B...B.BCB...B.BC', 2, 4) },
      { id: 'b', tipo: 'batida', instrucao: 'A batida inteira, com o 3 vazio.', bpm: 66, ...golpesDeMao('B...B.BC.CBCB.BC', 2, 4) },
    ],
  },
  {
    id: 'violao-6-3', titulo: 'Trocar no "a" do 4', minutos: 9,
    teoria: [
      'Aqui o acorde novo chega uma semicolcheia antes do 1, na subida da mão, e o 1 fica só soando.',
      'É mais em cima do que antecipar no "e". Combine com o baixo e a bateria: ou todos empurram, ou ninguém.',
    ],
    dica: 'Conte: quatro i e "A". O "A" já é o acorde seguinte.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Uma por tempo. Nos dois primeiros compassos, mais uma no "a" do 4, e o 1 seguinte fica soando.', bpm: 60, ...golpesDeMao('B...B...B...B..C....B...B...B..C....B...B...B...', 1, 4), acordes: noTempo([0, G], [3.75, C], [7.75, D]) },
      { id: 'b', tipo: 'batida', instrucao: 'Com a batida cheia em volta.', bpm: 66, ...golpesDeMao('B.......B.BCB..C....B.BCB.BCB...', 1, 4), acordes: noTempo([0, G], [3.75, C]) },
    ],
  },
  {
    id: 'violao-7-1', titulo: 'Quando a música descansa em Lá menor', minutos: 9,
    teoria: [
      'Lá menor usa as mesmas notas de Dó maior. O que muda é onde a música descansa: em Am, e não em C.',
      'Am, F, C, G são acordes que você já toca, começando pelo Am. A mesma turma soa mais recolhida.',
    ],
    dica: 'Termine no Am e escute. Se deu vontade de parar ali, o tom é menor.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Am, F, C, G e volte para o Am.', afinacao, acordes: formas('Am', 'F', 'C', 'G', 'Am') },
      { id: 'b', tipo: 'batida', instrucao: 'Segure o Am e bata no 1 e no 3, deixando soar.', bpm: 66, ...golpesDeMao('B...B...', 4), acordes: noTempo([0, Am]) },
    ],
  },
  {
    id: 'violao-7-2', titulo: 'O Ré menor', minutos: 9,
    teoria: [
      'O Dm usa as quatro cordas finas, como o D. Muda a corda mais fina: casa 1, com o indicador.',
      'O médio fica na 3ª corda, casa 2, e o anelar na 2ª corda, casa 3. O Dm aparece em Lá menor e também em Dó maior.',
    ],
    dica: 'O que separa D de Dm é uma casa na corda mais fina. Uma casa muda a cor da música toda.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o Dm. Confira se a corda mais fina soa limpa.', afinacao, acordes: formas('Dm') },
      { id: 'b', tipo: 'cifras', instrucao: 'Am, Dm, G, C.', afinacao, acordes: formas('Am', 'Dm', 'G', 'C') },
    ],
  },
  {
    id: 'violao-7-3', titulo: 'O Mi maior que leva ao Lá menor', minutos: 9,
    teoria: [
      'Para voltar ao Am com força, muita música usa o E maior, ou o E7. Ele traz uma nota que não é do tom: o Sol#, na 3ª corda, casa 1.',
      'O Sol# fica colado no Lá e quer chegar nele. E a mão ajuda: Am é a forma do E, com cada dedo na corda mais fina ao lado.',
    ],
    dica: 'Se na cifra de Lá menor aparecer E em vez de Em, não é erro. É ele chamando o Am.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'E e Am; depois E7 e Am.', afinacao, acordes: [...formas('E', 'Am'), ...outras('E7'), ...formas('Am')] },
      { id: 'b', tipo: 'cifras', instrucao: 'Am, F, E, Am.', afinacao, acordes: formas('Am', 'F', 'E', 'Am') },
    ],
  },
  {
    id: 'violao-7-4', titulo: 'Mi menor, o vizinho de Sol', minutos: 10,
    teoria: [
      'Mi menor usa as mesmas notas de Sol maior. Em, C, G, D são os acordes de Sol começando pelo Em.',
      'Quem chama o Em é o B7. Toque da 5ª corda até a 1ª: casas 2, 1, 2, solta e 2.',
    ],
    dica: 'Do B7 para o Em, o dedo da 5ª corda não sai do lugar. Use ele de apoio.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque B7 e descanse em Em.', afinacao, acordes: [...outras('B7'), ...formas('Em')] },
      { id: 'b', tipo: 'cifras', instrucao: 'Em, Am, B7, Em.', afinacao, acordes: [...formas('Em', 'Am'), ...outras('B7'), ...formas('Em')] },
    ],
  },
];
