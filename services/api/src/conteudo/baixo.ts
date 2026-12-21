import type { Aula } from '@mgb/contratos';
import { AFINACAO_BAIXO as afinacao, golpesDeMao, noBraco } from './cordas.js';

export const aulasBaixo: Aula[] = [
  {
    id: 'baixo-1-1', titulo: 'Afinar o baixo', minutos: 5,
    teoria: [
      'O baixo de quatro cordas usa as mesmas notas das quatro cordas grossas do violão, uma oitava abaixo: Mi, Lá, Ré, Sol.',
      'Som grave é difícil para o microfone do celular. Deixe o aparelho perto do amplificador e abra um pouco o agudo.',
    ],
    dica: 'Toque firme e espere um segundo: a nota grave demora a se firmar.',
    exercicios: [
      { id: 'a', tipo: 'afinar', instrucao: 'Toque uma corda de cada vez e ajuste até o ponteiro parar no meio.', afinacao, toleranciaCents: 10 },
    ],
  },
  {
    id: 'baixo-1-2', titulo: 'Dois dedos, som igual', minutos: 6,
    teoria: [
      'Na mão direita, alterne indicador e médio. Cada dedo toca e descansa na corda de cima.',
      'O objetivo é não dar para saber qual dedo tocou.',
    ],
    dica: 'Indicador, médio, indicador, médio. Se repetir o dedo, o som manca.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Cordas soltas, da mais grossa para a mais fina: Mi, Lá, Ré, Sol.', afinacao, notas: noBraco([4, 0], [3, 0], [2, 0], [1, 0]) },
      { id: 'b', tipo: 'batida', instrucao: 'Na corda Mi, uma nota por tempo.', bpm: 70, ...golpesDeMao('B.B.B.B.', 2) },
    ],
  },
  {
    id: 'baixo-1-3', titulo: 'Notas das duas cordas grossas', minutos: 8,
    teoria: [
      'Na corda Mi: Fá na casa 1 e Sol na casa 3. Na corda Lá: Si na 2, Dó na 3 e Ré na 5.',
      'Com essas notas você já acompanha a maioria das músicas em Dó e em Sol.',
    ],
    dica: 'Diga o nome da nota em voz alta. Parece bobo e funciona.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Na corda Mi: Mi, Fá, Sol.', afinacao, notas: noBraco([4, 0], [4, 1], [4, 3]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Na corda Lá: Lá, Si, Dó, Ré.', afinacao, notas: noBraco([3, 0], [3, 2], [3, 3], [3, 5]) },
    ],
  },
  {
    id: 'baixo-2-1', titulo: 'Cifra vira nota', minutos: 7,
    teoria: [
      'A letra da cifra é a sua nota: C é Dó, G é Sol, Am é Lá, F é Fá. Se é maior ou menor, isso é problema do teclado.',
      'Essa nota se chama fundamental. Tocar a fundamental no tempo certo já é tocar baixo.',
    ],
    dica: 'Se aparecer uma barra, como C/E, toque a nota depois da barra. Ela foi escrita para você.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Toque as fundamentais de C, G, Am e F.', afinacao, notas: noBraco([3, 3], [4, 3], [3, 0], [4, 1]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Agora de Em, C, G e D.', afinacao, notas: noBraco([4, 0], [3, 3], [4, 3], [3, 5]) },
    ],
  },
  {
    id: 'baixo-2-2', titulo: 'Fundamental, quinta e oitava', minutos: 8,
    teoria: [
      'A quinta fica uma corda abaixo no desenho e duas casas à frente. A oitava fica duas cordas abaixo e duas casas à frente.',
      'Essa forma vale para qualquer acorde maior ou menor.',
    ],
    dica: 'Aprendeu a forma em Dó? Leve inteira para o Sol. O baixo é generoso assim.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Em Dó: fundamental, quinta, oitava, quinta.', afinacao, notas: noBraco([3, 3], [2, 5], [1, 5], [2, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'A mesma forma em Sol.', afinacao, notas: noBraco([4, 3], [3, 5], [2, 5], [3, 5]) },
    ],
  },
  {
    id: 'baixo-2-3', titulo: 'Junto com o bumbo', minutos: 7,
    teoria: [
      'Baixo e bumbo são um instrumento só tocado por duas pessoas. Quando o bumbo bate, você toca.',
      'Aqui o bumbo está no 1, no 3 e no "e" do 3.',
    ],
    dica: 'No ensaio, fique perto do baterista e olhe para o pé dele.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Na nota Dó: tempo 1, tempo 3 e o "e" do 3.', bpm: 70, ...golpesDeMao('B...BB..', 4) },
    ],
  },
  {
    id: 'baixo-3-1', titulo: 'Colcheias que empurram', minutos: 7,
    teoria: [
      'Oito notas iguais por compasso levam a música para a frente. É a linha mais comum no refrão.',
      'Todas do mesmo tamanho e do mesmo volume. O difícil é ser simples por quatro minutos.',
    ],
    dica: 'Quer fazer a música crescer? Toque igual, só que mais firme. Não corra.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Oito colcheias por compasso na nota Sol.', bpm: 70, ...golpesDeMao('BBBBBBBB', 2) },
      { id: 'b', tipo: 'batida', instrucao: 'Mais rápido.', bpm: 88, ...golpesDeMao('BBBBBBBB', 4) },
    ],
  },
  {
    id: 'baixo-3-2', titulo: 'Notas de passagem', minutos: 8,
    teoria: [
      'Para ir de um acorde a outro, caminhe pela escala. De Sol até Dó: Sol, Lá, Si, Dó.',
      'A nota do acorde novo precisa cair no tempo 1. As de passagem vêm antes.',
    ],
    dica: 'Uma passagem por frase é tempero. Uma por compasso é sal demais.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'De Sol até Dó: Sol, Lá, Si, Dó.', afinacao, notas: noBraco([4, 3], [3, 0], [3, 2], [3, 3]) },
      { id: 'b', tipo: 'cordas', instrucao: 'De Dó até Lá, descendo: Dó, Si, Lá.', afinacao, notas: noBraco([3, 3], [3, 2], [3, 0]) },
    ],
  },
  {
    id: 'baixo-3-3', titulo: 'Escala de Dó e sua primeira linha', minutos: 10,
    teoria: [
      'A escala de Dó maior no baixo cabe em quatro casas. Ela dá as notas para criar suas linhas.',
      'A linha do exercício passa por C, Am, F e G usando fundamentais e passagens.',
    ],
    dica: 'Depois de acertar, invente a sua. Só mantenha a fundamental no tempo 1.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'A escala de Dó maior, subindo.', afinacao, notas: noBraco([3, 3], [3, 5], [2, 2], [2, 3], [2, 5], [1, 2], [1, 4], [1, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'A linha: Dó, Si, Lá, Sol, Fá, Sol, Lá, Si, Dó.', afinacao, notas: noBraco([3, 3], [3, 2], [3, 0], [4, 3], [4, 1], [4, 3], [3, 0], [3, 2], [3, 3]) },
    ],
  },
  {
    id: 'baixo-3-4', titulo: 'O baixo no 6/8', minutos: 7,
    teoria: [
      'Em 6/8 conte até seis, com apoio no 1 e no 4. O baixo mora nesses dois lugares, junto com o bumbo e a caixa.',
      'Uma nota curta no 6 empurra para o próximo compasso.',
    ],
    dica: 'Deixe a nota do 1 soar até o 4. Espaço também é música.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Uma nota no 1 e outra no 4.', compasso: '6/8', bpm: 50, ...golpesDeMao('B..B..', 2, 3) },
      { id: 'b', tipo: 'batida', instrucao: 'Agora com a nota do 6.', compasso: '6/8', bpm: 50, ...golpesDeMao('B..B.B', 2, 3) },
    ],
  },
];
