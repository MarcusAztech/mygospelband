import type { Aula } from '@mgb/contratos';
import { AFINACAO_BAIXO as afinacao, golpesDeMao, noBraco, noTempo } from './cordas.js';

const MI = { nome: 'Mi', casas: [0, null, null, null] };
const DO = { nome: 'Dó', casas: [null, 3, null, null] };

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
      'Na mão direita, alterne indicador e médio. Cada dedo toca e descansa na corda mais grossa ao lado.',
      'O objetivo é não dar para saber qual dedo tocou.',
    ],
    dica: 'Indicador, médio, indicador, médio. Se repetir o dedo, o som manca.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Cordas soltas, da mais grossa para a mais fina: Mi, Lá, Ré, Sol.', afinacao, notas: noBraco([4, 0], [3, 0], [2, 0], [1, 0]) },
      { id: 'b', tipo: 'batida', instrucao: 'Na corda Mi, uma nota por tempo.', bpm: 70, ...golpesDeMao('B.B.B.B.', 2), acordes: noTempo([0, MI]) },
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
      'A quinta fica na próxima corda mais fina, duas casas à frente. A oitava fica duas cordas adiante, também duas casas à frente.',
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
      { id: 'a', tipo: 'batida', instrucao: 'Na nota Dó: tempo 1, tempo 3 e o "e" do 3.', bpm: 70, ...golpesDeMao('B...BB..', 4), acordes: noTempo([0, DO]) },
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
  {
    id: 'baixo-4-1', titulo: 'A escada dos acordes com barra', minutos: 8,
    teoria: [
      'Quando a cifra traz D/F# ou G/B, quem toca a nota depois da barra é você.',
      'Em G, D/F#, Em, D, C, o baixo desce uma escada: Sol, Fá#, Mi, Ré, Dó.',
    ],
    dica: 'Antes do culto, circule na cifra todo acorde com barra. É onde o baixo aparece.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Toque o baixo de G, D/F# e Em: Sol, Fá#, Mi.', afinacao, notas: noBraco([4, 3], [4, 2], [4, 0]) },
      { id: 'b', tipo: 'cordas', instrucao: 'E o de C, G/B e Am: Dó, Si, Lá.', afinacao, notas: noBraco([3, 3], [3, 2], [3, 0]) },
    ],
  },
  {
    id: 'baixo-4-2', titulo: 'Maior ou menor: a terça decide', minutos: 9,
    teoria: [
      'A terça é a nota que diz se o acorde é maior ou menor. Em C ela é Mi; em Am ela é Dó.',
      'Na mão, a terça maior fica uma casa para trás na corda seguinte. A menor fica três casas à frente na mesma corda.',
    ],
    dica: 'Terça no grave chama atenção. Use de passagem e volte para a fundamental.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Em C: Dó, Mi, Sol, Dó.', afinacao, notas: noBraco([3, 3], [2, 2], [2, 5], [1, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Em Am: Lá, Dó, Mi, Lá.', afinacao, notas: noBraco([3, 0], [3, 3], [2, 2], [1, 2]) },
    ],
  },
  {
    id: 'baixo-4-3', titulo: 'Chegar por meio tom', minutos: 8,
    teoria: [
      'Outra forma de ligar acordes é tocar a nota meio tom abaixo da próxima, logo antes dela. Ela puxa o ouvido para o acorde novo.',
      'A nota de aproximação é curta e cai antes do tempo 1. No tempo 1 vem sempre a fundamental.',
    ],
    dica: 'Pode ser uma nota fora do tom. Se ela for curta, ninguém estranha; se for longa, todo mundo olha.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Para chegar em G e em A: Fá#, Sol, Sol#, Lá.', afinacao, notas: noBraco([4, 2], [4, 3], [4, 4], [4, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'A volta para C: Dó, Fá#, Sol, Si, Dó.', afinacao, notas: noBraco([3, 3], [4, 2], [4, 3], [3, 2], [3, 3]) },
    ],
  },
  {
    id: 'baixo-4-4', titulo: 'O silêncio também é linha', minutos: 8,
    teoria: [
      'Parar a nota na hora certa dá mais balanço do que tocar outra. Encoste a mão na corda para o som acabar.',
      'Neste ritmo você toca no 1, no "e" do 2 e no 4. O tempo 3 fica vazio.',
    ],
    dica: 'O vazio do 3 dá vontade de preencher. Não preencha.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Devagar: 1, "e" do 2 e 4.', bpm: 66, ...golpesDeMao('B..B..B.', 2) },
      { id: 'b', tipo: 'batida', instrucao: 'No andamento de música, quatro compassos.', bpm: 84, ...golpesDeMao('B..B..B.', 4) },
    ],
  },
  {
    id: 'baixo-4-5', titulo: 'O baixo no 3/4', minutos: 7,
    teoria: [
      'Em 3/4 o baixo mora no tempo 1. Os tempos 2 e 3 são do violão e do teclado.',
      'Uma nota a mais no 3 leva para o compasso seguinte.',
    ],
    dica: 'Uma nota por compasso, bem no lugar, já segura um hino inteiro.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Uma nota no 1 de cada compasso.', compasso: '3/4', bpm: 84, ...golpesDeMao('B.....', 4) },
      { id: 'b', tipo: 'batida', instrucao: 'Agora no 1 e no 3.', compasso: '3/4', bpm: 84, ...golpesDeMao('B...B.', 4) },
    ],
  },
  {
    id: 'baixo-5-1', titulo: 'Subir o tom no último refrão', minutos: 9,
    teoria: [
      'Quando a banda sobe de Sol para Lá, é o baixo que leva todo mundo. A nota que puxa para o Lá é o Mi.',
      'Depois dela, Sol, Ré, Mi, Dó vira Lá, Mi, Fá#, Ré: os mesmos passos, duas casas à frente.',
    ],
    dica: 'Se você subir e a banda não, volte rindo. Se a banda subir e você não, ninguém ri.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'A passagem: Sol, Dó, Mi, Lá.', afinacao, notas: noBraco([4, 3], [3, 3], [2, 2], [4, 5]) },
      { id: 'b', tipo: 'cordas', instrucao: 'As fundamentais em Lá: Lá, Mi, Fá#, Ré.', afinacao, notas: noBraco([4, 5], [2, 2], [4, 2], [3, 5]) },
    ],
  },
  {
    id: 'baixo-5-2', titulo: 'Cinco notas para ligar', minutos: 9,
    teoria: [
      'A pentatônica tem cinco notas que combinam com quase todo acorde do tom. Em Sol: Sol, Lá, Si, Ré, Mi.',
      'Use duas ou três delas no fim do compasso para chegar no próximo acorde.',
    ],
    dica: 'Ligação é ponte, não passeio. Chegou no acorde, fique nele.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Subindo: Sol, Lá, Si, Ré, Mi, Sol.', afinacao, notas: noBraco([4, 3], [3, 0], [3, 2], [2, 0], [2, 2], [1, 0]) },
      { id: 'b', tipo: 'cordas', instrucao: 'De G para C: Sol, Lá, Si, Dó.', afinacao, notas: noBraco([4, 3], [3, 0], [3, 2], [3, 3]) },
    ],
  },
  {
    id: 'baixo-5-3', titulo: 'Chegar antes do 1', minutos: 9,
    teoria: [
      'Antecipar é tocar a nota do próximo acorde no "e" do 4 e deixar ela soar por cima do 1.',
      'O bumbo faz a mesma coisa. Se só um dos dois antecipar, parece erro.',
    ],
    dica: 'Não toque de novo no 1. O vazio ali é que dá o empurrão.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'No 1, depois no "e" do 4. O compasso seguinte fica soando.', bpm: 70, ...golpesDeMao('B......B........', 2) },
      { id: 'b', tipo: 'batida', instrucao: 'Antecipando sempre: 1 e 3, "e" do 4, e daí em diante só 3 e "e" do 4.', bpm: 76, ...golpesDeMao('B...B..B....B..B....B..B....B...', 1) },
    ],
  },
  {
    id: 'baixo-5-4', titulo: 'Estrofe longa, refrão andando', minutos: 8,
    teoria: [
      'Uma música cresce quando a banda começa com pouco. Na estrofe, uma nota por compasso, soando até o fim.',
      'No refrão, colcheias iguais. O andamento é o mesmo nos dois.',
    ],
    dica: 'Quem segura a nota longa sem correr já é baixista. O resto é detalhe.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Dois compassos longos e dois em colcheias.', bpm: 72, ...golpesDeMao('B.......B.......BBBBBBBBBBBBBBBB', 1) },
      { id: 'b', tipo: 'batida', instrucao: 'Ida e volta, um pouco mais rápido.', bpm: 80, ...golpesDeMao('B.......B.......BBBBBBBBBBBBBBBB', 2) },
    ],
  },
  {
    id: 'baixo-6-1', titulo: 'Contar um i e a', minutos: 8,
    teoria: [
      'A semicolcheia divide o tempo em quatro. Conte em voz alta, bem igual: um i e a, dois i e a.',
      'Alterne indicador e médio também aqui. Toque leve: força demais atrasa a nota seguinte.',
    ],
    dica: 'Grave rápido embola. Encoste o dedo na corda para cortar a nota antes da próxima.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'Na corda Mi: uma no 1, quatro no 2, uma no 3, quatro no 4.', bpm: 60, ...golpesDeMao('B...BBBBB...BBBB', 2, 4), acordes: noTempo([0, MI]) },
      { id: 'b', tipo: 'batida', instrucao: 'O número, o "e" e o "a", no 1 e no 3. No 2 e no 4, uma só.', bpm: 62, ...golpesDeMao('B.BBB...B.BBB...', 2, 4), acordes: noTempo([0, MI]) },
    ],
  },
  {
    id: 'baixo-6-2', titulo: 'Colado no bumbo', minutos: 9,
    teoria: [
      'O bumbo de muita música lenta toca no 1, no "a" do 2 e no 3. O baixo faz igual, e os dois soam como um só.',
      'A nota do "a" é curta; a do 3 é longa.',
    ],
    dica: 'Peça para a bateria tocar só o bumbo e toque junto. Se ouvir dois sons, ainda não está junto.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'No 1, no "a" do 2 e no 3.', bpm: 60, ...golpesDeMao('B......BB.......', 2, 4) },
      { id: 'b', tipo: 'batida', instrucao: 'O mesmo, com mais uma no "e" do 4.', bpm: 66, ...golpesDeMao('B......BB.....B.', 2, 4) },
    ],
  },
  {
    id: 'baixo-6-3', titulo: 'Empurrar para o 1', minutos: 9,
    teoria: [
      'No fim do compasso, três notas levam para o acorde seguinte: o 4, o "e" e o "a". A última é a mais perto do 1.',
      'Use notas que caminhem até a fundamental seguinte, como você treinou na pentatônica.',
    ],
    dica: 'O enfeite termina onde o acorde começa. Se o 1 atrasou, corte uma nota.',
    exercicios: [
      { id: 'a', tipo: 'batida', instrucao: 'No 1 e, no fim, 4, "e", "a".', bpm: 62, ...golpesDeMao('B...........B.BB', 2, 4) },
      { id: 'b', tipo: 'batida', instrucao: 'Junto com o bumbo que empurra.', bpm: 68, ...golpesDeMao('B......BB...B.BB', 2, 4) },
    ],
  },
  {
    id: 'baixo-7-1', titulo: 'Quando a música descansa no menor', minutos: 8,
    teoria: [
      'Mi menor usa as mesmas notas de Sol maior, e Lá menor as mesmas de Dó. O que muda é onde a música descansa.',
      'Quem mostra isso é você. Se o baixo volta sempre para o Mi, a igreja ouve Mi menor.',
    ],
    dica: 'Na dúvida entre Sol e Mi menor, olhe o último acorde da música. Quase sempre é ele.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Em Mi menor: Mi, Dó, Sol, Ré, Mi.', afinacao, notas: noBraco([4, 0], [3, 3], [4, 3], [3, 5], [4, 0]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Em Lá menor: Lá, Fá, Dó, Sol, Lá.', afinacao, notas: noBraco([3, 0], [4, 1], [3, 3], [4, 3], [3, 0]) },
    ],
  },
  {
    id: 'baixo-7-2', titulo: 'A escala de Lá menor', minutos: 9,
    teoria: [
      'De um Lá até o próximo: Lá, Si, Dó, Ré, Mi, Fá, Sol, Lá. São as notas de Dó maior, começando em outro lugar.',
      'Dela saem as ligações. De Am para F, desça Lá, Sol, Fá.',
    ],
    dica: 'Se a sua linha soou alegre demais, veja se o Dó não virou Dó#.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'A escala, subindo.', afinacao, notas: noBraco([3, 0], [3, 2], [3, 3], [2, 0], [2, 2], [2, 3], [1, 0], [1, 2]) },
      { id: 'b', tipo: 'cordas', instrucao: 'De Am para F e de volta: Lá, Sol, Fá, Sol, Lá.', afinacao, notas: noBraco([3, 0], [4, 3], [4, 1], [4, 3], [3, 0]) },
    ],
  },
  {
    id: 'baixo-7-3', titulo: 'O Sol# que chama o Lá', minutos: 8,
    teoria: [
      'Em Lá menor, o acorde que traz a música de volta costuma ser o E maior. A terça dele é o Sol#, uma nota que não é do tom.',
      'Toque o Mi no tempo 1 e passe pelo Sol# logo antes do Am. Ele fica meio tom abaixo do Lá.',
    ],
    dica: 'Se a cifra diz Em, e não E, o Sol# briga com a banda. Leia antes de caprichar.',
    exercicios: [
      { id: 'a', tipo: 'cordas', instrucao: 'Mi, Sol#, Lá.', afinacao, notas: noBraco([4, 0], [4, 4], [3, 0]) },
      { id: 'b', tipo: 'cordas', instrucao: 'Am, F, E, Am: Lá, Fá, Mi, Sol#, Lá.', afinacao, notas: noBraco([3, 0], [4, 1], [4, 0], [4, 4], [3, 0]) },
    ],
  },
];
