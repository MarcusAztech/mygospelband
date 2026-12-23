import type { Aula } from '@mgb/contratos';
import { AFINACAO_VIOLAO as afinacao, formas, golpesDeMao, noBraco, noTempo } from './cordas.js';

/** Tríades nas três cordas finas. */
const PEQUENOS = {
  G: [null, null, null, 4, 3, 3],
  D: [null, null, null, 2, 3, 2],
  Em: [null, null, null, 4, 5, 3],
  C: [null, null, null, 5, 5, 3],
  Am: [null, null, null, 2, 1, 0],
  Bm: [null, null, null, 4, 3, 2],
};
const pequenos = (...nomes: (keyof typeof PEQUENOS)[]) => nomes.map((nome) => ({ nome, casas: PEQUENOS[nome] }));
/** Os do tom de Lá, perto da casa 2. */
const EM_LA = {
  A: [null, null, null, 2, 2, 0],
  E: [null, null, null, 1, 0, 0],
  'F#m': [null, null, null, 2, 2, 2],
  D: PEQUENOS.D,
};
const emLa = (...nomes: (keyof typeof EM_LA)[]) => nomes.map((nome) => ({ nome, casas: EM_LA[nome] }));

/** Uma nota só, para o eco de colcheia pontuada. */
const MI_NA_QUARTA = { nome: '4ª corda na casa 2', casas: [null, null, 2, null, null, null] };
const SEXTA_SOLTA = { nome: '6ª corda solta', casas: [0, null, null, null, null, null] };
const [E5] = formas('E5') as [ReturnType<typeof formas>[number]];

export const aulasGuitarra: Aula[] = [
  {
    id: 'guitarra-1-1', titulo: 'Afinar a guitarra', minutos: 6,
    teoria: [
      'Da 6ª corda (mais grossa) para a 1ª (mais fina): Mi, Lá, Ré, Sol, Si, Mi. É a mesma afinação do violão.',
      'Use som limpo, sem distorção nem eco, e deixe o amplificador perto do microfone. Assim eu ouço cada nota.',
    ],
    dica: 'Afine com o volume da guitarra aberto e as outras cordas abafadas com a mão.',
    exercicios: [
      { id: 'a', tipo: 'afinar', instrucao: 'Toque uma corda de cada vez e ajuste até o ponteiro parar no meio.', afinacao, toleranciaCents: 10 },
    ],
  },
  {
    id: 'guitarra-1-2', titulo: 'Palhetada alternada', minutos: 6,
    teoria: [
      'Segure a palheta entre o polegar e o lado do indicador, com só a pontinha para fora.',
      'Alterne sempre: uma para baixo, uma para cima. O movimento vem do punho, não do braço.',
    ],
    dica: 'Palheta apertada demais trava a mão. Segure como se fosse um passarinho.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Na 6ª corda solta: baixo, cima, baixo, cima.', bpm: 70, ...golpesDeMao('BCBCBCBC', 2), acordes: noTempo([0, SEXTA_SOLTA]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Um dedo por casa na 6ª corda: casas 1, 2, 3 e 4.', afinacao, notas: noBraco([6, 1], [6, 2], [6, 3], [6, 4]) },
    ],
  },
  {
    id: 'guitarra-1-3', titulo: 'As notas da 6ª e da 5ª corda', minutos: 8,
    teoria: [
      'Quem sabe as notas das duas cordas grossas acha qualquer acorde no braço.',
      'Na 6ª corda: Mi (solta), Fá (1), Sol (3) e Lá (5). Na 5ª: Lá (solta), Si (2), Dó (3) e Ré (5).',
    ],
    dica: 'As bolinhas do braço ficam nas casas 3, 5, 7 e 9. São suas placas de rua.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Na 6ª corda: Mi, Fá, Sol, Lá.', afinacao, notas: noBraco([6, 0], [6, 1], [6, 3], [6, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Na 5ª corda: Lá, Si, Dó, Ré.', afinacao, notas: noBraco([5, 0], [5, 2], [5, 3], [5, 5]) },
    ],
  },
  {
    id: 'guitarra-2-1', titulo: 'O primeiro power chord', minutos: 7,
    teoria: [
      'O power chord tem só duas notas diferentes: a que dá nome ao acorde e a quinta. Na cifra ele leva um 5: E5, A5.',
      'Como não tem terça, ele não é maior nem menor. Por isso combina com quase tudo e aguenta distorção.',
    ],
    dica: 'Abafe as cordas finas com o indicador deitado de leve. Power chord sujo é só barulho.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque o E5 nas três cordas grossas.', afinacao, acordes: formas('E5') },
      { id: 'b', tipo: 'cifras', instrucao: 'Toque o A5, começando na 5ª corda.', afinacao, acordes: formas('A5') },
    ],
  },
  {
    id: 'guitarra-2-2', titulo: 'A forma que anda', minutos: 9,
    teoria: [
      'Com o indicador apertando a primeira nota, a mesma forma anda pelo braço inteiro. Na casa 3 é G5; na casa 1 é F5.',
      'Na 5ª corda vale a mesma ideia: casa 3 é C5 e casa 5 é D5.',
    ],
    dica: 'Deslize sem desmontar a mão. A forma é a mesma; só o endereço muda.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Na 6ª corda: F5 e depois G5.', afinacao, acordes: formas('F5', 'G5') },
      { id: 'b', tipo: 'cifras', instrucao: 'Na 5ª corda: C5 e depois D5.', afinacao, acordes: formas('C5', 'D5') },
    ],
  },
  {
    id: 'guitarra-2-3', titulo: 'A sequência do louvor em power chords', minutos: 9,
    teoria: [
      'Em, C, G e D viram E5, C5, G5 e D5. O violão ou o teclado faz o acorde completo e você dá o peso.',
      'Se o violão já está cheio, toque menos. Uma batida longa por compasso costuma bastar.',
    ],
    dica: 'Guitarrista maduro é o que sabe a hora de não tocar.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque E5, C5, G5, D5.', afinacao, acordes: formas('E5', 'C5', 'G5', 'D5') },
    ],
  },
  {
    id: 'guitarra-3-1', titulo: 'Base em colcheias', minutos: 8,
    teoria: [
      'Para crescer no refrão, use só palhetadas para baixo, em colcheias: um e dois e três e quatro e.',
      'Apoie o lado da mão direita perto da ponte para abafar um pouco. É o "palm mute".',
    ],
    dica: 'Comece abafado na estrofe e abra no refrão. A congregação sente a diferença.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Em E5, só para baixo.', bpm: 70, ...golpesDeMao('BBBBBBBB', 2), acordes: noTempo([0, E5]) },
      { id: 'b', tipo: 'batida', instrucao: 'Agora com pausa: toque só onde a grade marca.', bpm: 84, ...golpesDeMao('B.BB.BB.', 4), acordes: noTempo([0, E5]) },
    ],
  },
  {
    id: 'guitarra-3-2', titulo: 'Pentatônica de Lá menor', minutos: 10,
    teoria: [
      'A pentatônica tem cinco notas e é o ponto de partida dos solos. Em Lá menor: Lá, Dó, Ré, Mi e Sol.',
      'O desenho começa na casa 5. Indicador na casa 5, anelar na 7 e mínimo na 8.',
    ],
    dica: 'Decore com o som, não só com o desenho. Cante a nota enquanto toca.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Nas três cordas grossas, subindo.', afinacao, notas: noBraco([6, 5], [6, 8], [5, 5], [5, 7], [4, 5], [4, 7]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Nas três cordas finas, subindo.', afinacao, notas: noBraco([3, 5], [3, 7], [2, 5], [2, 8], [1, 5], [1, 8]) },
    ],
  },
  {
    id: 'guitarra-3-3', titulo: 'Frase para a introdução', minutos: 9,
    teoria: [
      'Uma boa introdução tem poucas notas e se repete. Esta frase usa a pentatônica que você acabou de aprender.',
      'Deixe a última nota soar. O espaço depois dela é da banda.',
    ],
    dica: 'Toque três vezes igual antes de inventar. Repetir também é tocar bem.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'A frase: Lá, Dó, Lá, Sol, Mi.', afinacao, notas: noBraco([1, 5], [1, 8], [1, 5], [2, 8], [2, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'A resposta: Ré, Mi, Sol, Lá.', afinacao, notas: noBraco([3, 7], [2, 5], [2, 8], [1, 5]) },
    ],
  },
  {
    id: 'guitarra-4-1', titulo: 'Acordes pequenos nas cordas finas', minutos: 10,
    teoria: [
      'Com violão e teclado na banda, o acorde de seis cordas sobra. Três notas nas cordas finas aparecem mais e embolam menos.',
      'São as mesmas notas do acorde, em outra ordem. Repare como a mão quase não anda de um para o outro.',
    ],
    dica: 'Toque uma vez por compasso e deixe soar. O espaço faz parte do arranjo.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque G e D nas três cordas finas.', afinacao, acordes: pequenos('G', 'D') },
      { id: 'b', tipo: 'cifras', instrucao: 'A sequência: G, D, Em, C.', afinacao, acordes: pequenos('G', 'D', 'Em', 'C') },
    ],
  },
  {
    id: 'guitarra-4-2', titulo: 'Nota por nota do acorde', minutos: 8,
    teoria: [
      'Em vez de bater o acorde pequeno, toque as notas dele uma de cada vez. Isso preenche a estrofe sem cobrir a voz.',
      'Segure a forma inteira com a mão esquerda e palhete corda por corda.',
    ],
    dica: 'Com um pouco de eco, essas poucas notas enchem o templo. Sem eco também funciona.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Em G: 3ª, 2ª, 1ª e 2ª corda.', afinacao, notas: noBraco([3, 4], [2, 3], [1, 3], [2, 3]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Em D, com a mesma palhetada.', afinacao, notas: noBraco([3, 2], [2, 3], [1, 2], [2, 3]) },
    ],
  },
  {
    id: 'guitarra-4-3', titulo: 'A pentatônica muda de lugar', minutos: 10,
    teoria: [
      'O desenho da pentatônica é o mesmo em todo tom: só muda a casa em que ele começa. Em Lá menor é a casa 5.',
      'Para música em Ré maior, comece na casa 7, a pentatônica de Si menor. Ela tem as mesmas notas da pentatônica de Ré.',
    ],
    dica: 'Para achar a casa de um tom maior, procure a tônica na 6ª corda e volte três casas.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Na casa 7, três cordas grossas, subindo.', afinacao, notas: noBraco([6, 7], [6, 10], [5, 7], [5, 9], [4, 7], [4, 9]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Nas três cordas finas, subindo.', afinacao, notas: noBraco([3, 7], [3, 9], [2, 7], [2, 10], [1, 7], [1, 10]) },
    ],
  },
  {
    id: 'guitarra-4-4', titulo: 'Guitarra no 6/8', minutos: 8,
    teoria: [
      'Em 6/8 o apoio é no 1 e no 4. Na estrofe, uma palhetada longa em cada apoio já basta.',
      'No refrão, junte o 3 e o 6: eles empurram para o apoio seguinte.',
    ],
    dica: 'Se o violão já toca todas as colcheias, você não precisa repetir. Marque só os apoios.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Só os apoios: 1 e 4.', compasso: '6/8', bpm: 50, ...golpesDeMao('B..B..', 2, 3), acordes: noTempo([0, E5]) },
      { id: 'b', tipo: 'batida', instrucao: 'Agora 1, 3, 4 e 6.', compasso: '6/8', bpm: 50, ...golpesDeMao('B.CB.C', 4, 3), acordes: noTempo([0, E5]) },
    ],
  },
  {
    id: 'guitarra-5-1', titulo: 'Guitarra no 3/4', minutos: 7,
    teoria: [
      'Em 3/4 cada compasso tem três tempos: UM, dois, três. O violão costuma marcar os três.',
      'A guitarra pode ficar só no 1, deixando soar, e juntar o 3 quando a música cresce.',
    ],
    dica: 'Hino em 3/4 com guitarra cheia vira desfile. Comece pelo 1.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Uma palhetada no 1 de cada compasso.', compasso: '3/4', bpm: 80, ...golpesDeMao('B.....', 4), acordes: noTempo([0, E5]) },
      { id: 'b', tipo: 'batida', instrucao: 'Agora no 1 e no 3, com a volta para cima no fim.', compasso: '3/4', bpm: 80, ...golpesDeMao('B...BC', 4), acordes: noTempo([0, E5]) },
    ],
  },
  {
    id: 'guitarra-5-2', titulo: 'O tom de Lá nas cordas finas', minutos: 9,
    teoria: [
      'Os acordes pequenos de A, E, F#m e D ficam todos perto da casa 2, nas três cordas finas.',
      'Quando a banda sobe de Sol para Lá, a sua mão quase não sai do lugar.',
    ],
    dica: 'No F#m, um dedo só deitado na casa 2 resolve as três cordas.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Toque A e E nas três cordas finas.', afinacao, acordes: emLa('A', 'E') },
      { id: 'b', tipo: 'cifras', instrucao: 'A sequência: A, E, F#m, D.', afinacao, acordes: emLa('A', 'E', 'F#m', 'D') },
    ],
  },
  {
    id: 'guitarra-5-3', titulo: 'Responder a voz', minutos: 9,
    teoria: [
      'A guitarra fala quando a voz respira. Espere a frase cantada acabar, toque poucas notas e saia.',
      'Estas duas respostas são em Lá maior e começam na casa 2.',
    ],
    dica: 'Se a pessoa que canta olhou feio, você entrou antes de ela terminar.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'A primeira resposta: Lá, Si, Dó#, Si, Lá.', afinacao, notas: noBraco([3, 2], [3, 4], [2, 2], [3, 4], [3, 2]) },
      { id: 'b', tipo: 'cordas', instrucao: 'A segunda, descendo: Mi, Dó#, Si, Lá.', afinacao, notas: noBraco([2, 5], [2, 2], [3, 4], [3, 2]) },
    ],
  },
  {
    id: 'guitarra-5-4', titulo: 'Estrofe abafada, refrão aberto', minutos: 8,
    teoria: [
      'Na estrofe, encoste a lateral da mão da palheta perto da ponte: o som fica curto e deixa espaço para a voz.',
      'No refrão, tire a mão e deixe cada acorde soar dois tempos. O app confere o tempo, não o abafado.',
    ],
    dica: 'A mão encosta de leve. Se a nota sumiu, encostou demais.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Colcheias abafadas, todas para baixo.', bpm: 76, ...golpesDeMao('BBBBBBBB', 2), acordes: noTempo([0, E5]) },
      { id: 'b', tipo: 'batida', instrucao: 'Dois compassos abafados e dois abertos, no 1 e no 3.', bpm: 76, ...golpesDeMao('BBBBBBBBBBBBBBBBB...B...B...B...', 1), acordes: noTempo([0, E5]) },
    ],
  },
  {
    id: 'guitarra-6-1', titulo: 'Palhetada de ida e volta', minutos: 8,
    teoria: [
      'A semicolcheia divide o tempo em quatro. Conte em voz alta, bem igual: um i e a, dois i e a.',
      'A palheta desce no número e no "e", e sobe no "i" e no "a". Abafe as cordas com a mão esquerda e treine só o ritmo.',
    ],
    dica: 'Segure a palheta com a pontinha para fora. Palheta funda engancha na volta.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Uma no 1, quatro no 2, uma no 3, quatro no 4.', bpm: 60, ...golpesDeMao('B...BCBCB...BCBC', 2, 4) },
      { id: 'b', tipo: 'batida', instrucao: 'Quatro por tempo, sem parar.', bpm: 60, ...golpesDeMao('BCBCBCBCBCBCBCBC', 2, 4) },
    ],
  },
  {
    id: 'guitarra-6-2', titulo: 'O galope', minutos: 8,
    teoria: [
      'O galope é o número, o "e" e o "a": baixo, baixo, cima. Abafado com a mão da palheta, ele empurra o refrão.',
      'Entre o número e o "e" a mão sobe sem tocar. É ela que segura o tempo.',
    ],
    dica: 'Se virou tercina, você perdeu o tamanho do primeiro. Ele dura o dobro dos outros dois.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Galope no 1 e no 3. No 2 e no 4, uma só.', bpm: 62, ...golpesDeMao('B.BCB...B.BCB...', 2, 4), acordes: noTempo([0, E5]) },
      { id: 'b', tipo: 'batida', instrucao: 'Galope em todos os tempos.', bpm: 68, ...golpesDeMao('B.BCB.BCB.BCB.BC', 2, 4), acordes: noTempo([0, E5]) },
    ],
  },
  {
    id: 'guitarra-6-3', titulo: 'A colcheia pontuada', minutos: 10,
    teoria: [
      'Uma nota a cada três semicolcheias: ela passa por cima dos tempos e volta a encontrar o 1. É a colcheia pontuada.',
      'Muita guitarra de louvor usa esse desenho, com ou sem pedal de eco. Sem pedal, quem conta é você.',
    ],
    dica: 'Conte até três bem rápido, repetindo. A nota sai sempre no um.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Em dois tempos: 1, "a" do 1, "e" do 2. Repita no 3 e no 4.', bpm: 62, ...golpesDeMao('B..C..B.B..C..B.', 2, 4), acordes: noTempo([0, MI_NA_QUARTA]) },
      { id: 'b', tipo: 'batida', instrucao: 'Atravessando o compasso: 1, "a" do 1, "e" do 2, "i" do 3, 4 e "e" do 4.', bpm: 68, ...golpesDeMao('B..C..B..C..B.B.', 2, 4), acordes: noTempo([0, MI_NA_QUARTA]) },
    ],
  },
  {
    id: 'guitarra-7-1', titulo: 'Mi menor nas cordas finas', minutos: 9,
    teoria: [
      'Mi menor usa as mesmas notas de Sol maior. O que muda é onde a música descansa: em Em, e não em G.',
      'Os acordes pequenos de Em, C, G e D você já toca. Faltam os do próprio tom menor: Am e Bm, com a mesma forma, duas casas à frente.',
    ],
    dica: 'Termine no Em e escute. Se deu vontade de parar ali, o tom é menor.',
    exercicios: [
      { id: 'a', tipo: 'cifras', instrucao: 'Em, C, G, D e volte para o Em.', afinacao, acordes: pequenos('Em', 'C', 'G', 'D', 'Em') },
      { id: 'b', tipo: 'cifras', instrucao: 'Am, Bm, Em.', afinacao, acordes: pequenos('Am', 'Bm', 'Em') },
    ],
  },
  {
    id: 'guitarra-7-2', titulo: 'A pentatônica com cordas soltas', minutos: 9,
    teoria: [
      'Em Mi menor a pentatônica começa na corda solta: Mi, Sol, Lá, Si e Ré. É o mesmo desenho que você fez na casa 5, no começo do braço.',
      'As cordas soltas continuam soando e enchem a introdução sem outro instrumento.',
    ],
    dica: 'Corda solta soa até alguém mandar parar. Encoste a mão quando a frase acabar.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Subindo: Mi, Sol, Lá, Si, Ré, Mi.', afinacao, notas: noBraco([6, 0], [6, 3], [5, 0], [5, 2], [4, 0], [4, 2]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Uma frase nas cordas finas: Mi, Ré, Si, Lá, Sol, Mi.', afinacao, notas: noBraco([1, 0], [2, 3], [2, 0], [3, 2], [3, 0], [4, 2]) },
    ],
  },
  {
    id: 'guitarra-7-3', titulo: 'A nota que chama o Mi', minutos: 9,
    teoria: [
      'Antes de voltar para o Em, a banda costuma tocar B7. Esse acorde tem o Ré#, que não está na pentatônica.',
      'Enquanto o B7 soa, troque o Ré pelo Ré#. Ele fica uma casa antes do Mi e quer chegar nele.',
    ],
    dica: 'Ré# fora do B7 parece erro. Dentro dele, parece que você estudou.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Na 4ª corda: Mi, Ré#, Mi.', afinacao, notas: noBraco([4, 2], [4, 1], [4, 2]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Descendo até a nota que chama: Sol, Fá#, Mi, Ré#, Mi.', afinacao, notas: noBraco([3, 0], [4, 4], [4, 2], [4, 1], [4, 2]) },
    ],
  },
];
