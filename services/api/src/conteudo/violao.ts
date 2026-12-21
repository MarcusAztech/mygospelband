import type { Aula } from '@mgb/contratos';
import { AFINACAO_VIOLAO as afinacao, formas, golpesDeMao, noBraco } from './cordas.js';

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
      'Corda solta é a corda tocada sem apertar nenhuma casa. No desenho, ela aparece com o número 0.',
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
      'No Dó maior (C), toque da 5ª corda para baixo. No Sol maior (G), toque as seis cordas.',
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
      'O Lá menor (Am) tem a mesma forma do E, uma corda para baixo.',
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
      { id: 'b', tipo: 'batida', instrucao: 'No andamento de uma música: troque de acorde a cada compasso (Em, C, G, D).', bpm: 80, ...golpesDeMao('B.BC.CBC', 4) },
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
];
