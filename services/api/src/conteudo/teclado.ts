import type { Aula } from '@mgb/contratos';

// Notas em número MIDI: 60 = Dó central (C4), 62 = Ré, 64 = Mi, 65 = Fá, 67 = Sol, 69 = Lá, 71 = Si.
const C = 60, D = 62, E = 64, F = 65, G = 67, A = 69, B = 71, C5 = 72;

/** C, G, Am e F com a fundamental na mão esquerda. */
const DUAS_MAOS = [
  { nome: 'C', notas: [C - 12, C, E, G] }, { nome: 'G', notas: [G - 24, G - 12, B - 12, D] },
  { nome: 'Am', notas: [A - 24, A - 12, C, E] }, { nome: 'F', notas: [F - 24, F - 12, A - 12, C] },
];
const EM_SOL = [
  { nome: 'G', notas: [G - 12, B - 12, D] }, { nome: 'D', notas: [A - 12, D, F + 1] },
  { nome: 'Em', notas: [G - 12, B - 12, E] }, { nome: 'C', notas: [G - 12, C, E] },
];
const EM_DO = [
  { nome: 'C', notas: [C, E, G] }, { nome: 'G', notas: [G - 12, B - 12, D] },
  { nome: 'Am', notas: [A - 12, C, E] }, { nome: 'F', notas: [F - 12, A - 12, C] },
];

const EM_RE = [
  { nome: 'D', notas: [A - 12, D, F + 1] }, { nome: 'A', notas: [A - 12, C + 1, E] },
  { nome: 'Bm', notas: [B - 12, D, F + 1] }, { nome: 'G', notas: [B - 12, D, G] },
];
const EM_LA = [
  { nome: 'A', notas: [A - 12, C + 1, E] }, { nome: 'E', notas: [G - 11, B - 12, E] },
  { nome: 'F#m', notas: [A - 12, C + 1, F + 1] }, { nome: 'D', notas: [A - 12, D, F + 1] },
];
/** O tom de Lá menor: as teclas brancas de Dó, com a casa em outro lugar. */
const EM_LA_MENOR = {
  Am: { nome: 'Am', notas: [A - 12, C, E] }, Dm: { nome: 'Dm', notas: [A - 12, D, F] },
  F: { nome: 'F', notas: [A - 12, C, F] }, G: { nome: 'G', notas: [B - 12, D, G] }, C: { nome: 'C', notas: [G - 12, C, E] },
  E: { nome: 'E', notas: [G - 11, B - 12, E] }, E7: { nome: 'E7', notas: [G - 11, B - 12, D, E] },
};
const EM_MI_MENOR = {
  Em: { nome: 'Em', notas: [G - 12, B - 12, E] }, Am: { nome: 'Am', notas: [A - 12, C, E] },
  B7: { nome: 'B7', notas: [F - 11, A - 12, B - 12, D + 1] }, C: { nome: 'C', notas: [G - 12, C, E] },
  G: { nome: 'G', notas: [G - 12, B - 12, D] }, D: { nome: 'D', notas: [F - 11, A - 12, D] },
};
const SETIMA = {
  D: { nome: 'D7', notas: [A - 12, C, D, F + 1] },
  G: { nome: 'G7', notas: [G - 12, B - 12, D, F] },
};
const SUS = {
  G: { nome: 'Gsus4', notas: [G - 12, C, D] },
  D: { nome: 'Dsus4', notas: [A - 12, D, G] },
};
/** O Ré e o Sol ficam em todos. */
const PARADAS = [
  { nome: 'G', notas: [B - 12, D, G] }, { nome: 'Cadd9', notas: [C, D, E, G] },
  { nome: 'Em7', notas: [B - 12, D, E, G] }, SUS.D,
];
/** A esquerda desce de degrau em degrau. */
const ESCADA_EM_SOL = [
  { nome: 'G', notas: [G - 24, B - 12, D, G] }, { nome: 'D/F#', notas: [F - 23, A - 12, D, F + 1] },
  { nome: 'Em', notas: [E - 24, B - 12, E, G] },
];
const ESCADA_EM_DO = [
  { nome: 'C', notas: [C - 12, C, E, G] }, { nome: 'G/B', notas: [B - 24, B - 12, D, G] },
  { nome: 'Am', notas: [A - 24, C, E, A] },
];

const TETRADES = {
  C7M: { nome: 'C7M', notas: [C, E, G, B] }, Dm7: { nome: 'Dm7', notas: [D, F, A, C5] }, G7: { nome: 'G7', notas: [G - 12, B - 12, D, F] },
  F7M: { nome: 'F7M', notas: [F - 12, A - 12, C, E] }, Gm7: { nome: 'Gm7', notas: [G - 12, A + 1 - 12, D, F] }, C7: { nome: 'C7', notas: [G - 12, A + 1 - 12, C, E] },
  Am7: { nome: 'Am7', notas: [A - 12, C, E, G] }, D7: { nome: 'D7', notas: [A - 12, C, D, F + 1] }, G7M: { nome: 'G7M', notas: [G - 12, B - 12, D, F + 1] },
};
/** O dois-cinco-um andando pouco: o V entra invertido, com duas notas paradas. */
const DOIS_CINCO_UM = {
  emDo: [TETRADES.Dm7, { nome: 'G7', notas: [D, F, G, B] }, { nome: 'C7M', notas: [C, E, G, B] }],
  emFa: [TETRADES.Gm7, TETRADES.C7, TETRADES.F7M],
  emSol: [TETRADES.Am7, TETRADES.D7, TETRADES.G7M],
};

/** Um acorde a cada `cada` tempos; o último soa pelo mesmo tanto. */
const noTempo = (acordes: { nome: string; notas: number[] }[], cada: number) =>
  ({ tempos: acordes.length * cada, acordes: acordes.map((a, i) => ({ ...a, tempo: i * cada })) });

/** Um acorde por compasso, tocado de novo em cada um dos `golpes` (em tempos). */
const repetindo = (acordes: { nome: string; notas: number[] }[], golpes: number[]) =>
  ({ tempos: acordes.length * 4, acordes: acordes.flatMap((a, i) => golpes.map((g) => ({ ...a, tempo: i * 4 + g }))) });

export const aulasTeclado: Aula[] = [
  {
    id: 'teclado-1-5', titulo: 'Como o piano funciona', minutos: 6,
    teoria: [
      'No piano, cada tecla faz um martelo bater numa corda. Da esquerda para a direita o som vai do grave ao agudo.',
      'O teclado eletrônico e o piano digital têm as teclas na mesma ordem. O que se aprende em um vale no outro.',
    ],
    guia: [
      { figura: 'piano-inteiro', titulo: 'O piano inteiro', texto: 'São 88 teclas: 52 brancas e 36 pretas. À esquerda ficam os sons graves, à direita os agudos. Arraste o desenho e toque nas teclas.' },
      { figura: 'por-dentro', titulo: 'O que acontece quando você aperta', texto: 'A tecla levanta um martelo, que bate na corda e volta. Soltando a tecla, o abafador encosta na corda e o som para. Toque mais forte e o som sai mais forte.' },
    ],
    dica: 'Antes de estudar, conte as teclas do seu teclado: 61 bastam para começar.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Ouça a diferença: toque um Dó grave, o Dó central e um Dó agudo.', notas: [C - 24, C, C + 24] },
    ],
  },
  {
    id: 'teclado-1-6', titulo: 'Como sentar e formar a mão', minutos: 7,
    teoria: [
      'Sente na metade da frente do banco, de frente para o meio do teclado, com o antebraço na altura das teclas.',
      'A mão fica arredondada, como se segurasse uma bolinha. O peso vem do braço, não da força do dedo.',
    ],
    guia: [
      { figura: 'sentar', titulo: 'Onde o corpo fica', texto: 'Pés no chão, costas soltas e compridas, cotovelos um pouco à frente do corpo. Suba ou desça o banco até o antebraço ficar reto com as teclas.' },
      { figura: 'mao-curva', titulo: 'A forma da mão', texto: 'Deixe o braço solto ao lado do corpo e olhe a mão: os dedos já ficam curvados. Leve essa mesma forma até as teclas. O punho não cai nem sobe.' },
    ],
    dica: 'Se o ombro subiu, pare, solte o braço e comece de novo. Tensão é o primeiro vício a evitar.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Com o dedo do meio, toque o Mi quatro vezes, deixando o peso do braço cair.', notas: [E, E, E, E] },
      { id: 'm', tipo: 'notas', trecho: 'Hino à Alegria', instrucao: 'Só o começo, com a mão arredondada e o braço solto.', notas: [E, E, F, G, G, F, E, D] },
    ],
  },
  {
    id: 'teclado-1-7', titulo: 'O número de cada dedo', minutos: 6,
    teoria: [
      'No piano os dedos têm número: 1 é o polegar, 2 o indicador, 3 o médio, 4 o anelar e 5 o mindinho. Vale igual para as duas mãos.',
      'Esse número escrito junto da nota se chama dedilhado. Ele diz qual dedo toca, para a mão não se perder.',
    ],
    guia: [
      { figura: 'dedos', titulo: 'De 1 a 5', texto: 'Toque num número: o mesmo dedo acende nas duas mãos. Depois feche os olhos, diga um número e mexa o dedo.' },
      { figura: 'maos-no-teclado', titulo: 'Um dedo em cada tecla', texto: 'Os cinco dedos descansam em cinco teclas brancas vizinhas. Na direita quem começa no Dó é o polegar; na esquerda, o mindinho.' },
    ],
    dica: 'O 4 e o 5 são os mais fracos. É normal: eles ficam fortes com os dias.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Mão direita, um dedo por tecla. Toque com os dedos 1, 3, 2, 4 e 5.', notas: [C, E, D, F, G] },
      { id: 'b', tipo: 'notas', instrucao: 'Mão esquerda: toque com os dedos 5, 3 e 1.', notas: [C - 12, E - 12, G - 12] },
      { id: 'm', tipo: 'notas', trecho: 'Mary tinha um carneirinho', instrucao: 'Uma música de verdade com três dedos: 3, 2 e 1.', notas: [E, D, C, D, E, E, E] },
    ],
  },
  {
    id: 'teclado-1-1', titulo: 'Onde fica o Dó', minutos: 5,
    teoria: [
      'As teclas pretas vêm em grupos de duas e de três. O Dó é a tecla branca logo à esquerda do grupo de duas pretas.',
      'O Dó do meio do teclado se chama Dó central. É dele que a gente parte em quase tudo no louvor.',
    ],
    guia: [
      { figura: 'grupos', titulo: 'Duas pretas, três pretas', texto: 'As teclas pretas se repetem em grupos de duas e de três, do começo ao fim. É por elas que você se acha sem contar.' },
      { figura: 'nomes', titulo: 'Sete nomes que se repetem', texto: 'Dó, Ré, Mi, Fá, Sol, Lá, Si, e começa de novo no Dó. De um Dó até o seguinte é uma oitava.' },
    ],
    dica: 'Procure o grupo de duas pretas. O Dó está sempre do lado esquerdo dele. Sempre.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Toque o Dó central.', notas: [C] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora o Dó de cima (uma oitava acima) e volte ao central.', notas: [C5, C] },
    ],
  },
  {
    id: 'teclado-1-2', titulo: 'As cinco primeiras notas', minutos: 6,
    teoria: [
      'Depois do Dó vêm Ré, Mi, Fá e Sol, cada uma na tecla branca seguinte.',
      'Na mão direita, polegar no Dó (dedo 1) e cada dedo numa tecla: é a posição de cinco dedos.',
    ],
    guia: [
      { figura: 'maos-no-teclado', titulo: 'A posição de Dó', texto: 'Polegar direito no Dó central e um dedo em cada tecla até o Sol. Os dedos que não estão tocando continuam encostados nas teclas.' },
    ],
    dica: 'Não olhe para cada tecla. Deixe os dedos parados em cima das cinco e só aperte.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Suba: Dó, Ré, Mi, Fá, Sol.', notas: [C, D, E, F, G] },
      { id: 'b', tipo: 'notas', instrucao: 'Desça: Sol, Fá, Mi, Ré, Dó.', notas: [G, F, E, D, C] },
      { id: 'm', tipo: 'notas', trecho: 'Hino à Alegria', instrucao: 'A primeira frase inteira, sem tirar a mão do lugar.', notas: [E, E, F, G, G, F, E, D, C, C, D, E, E, D, D] },
    ],
  },
  {
    id: 'teclado-1-4', titulo: 'A mão esquerda no grave', minutos: 6,
    teoria: [
      'Na banda, a mão esquerda toca o grave: uma nota só, a que dá nome ao acorde. Essa nota se chama fundamental.',
      'As teclas são as mesmas, só que à esquerda do Dó central. Comece com o dedo mindinho no Dó de baixo.',
    ],
    dica: 'Mão esquerda preguiçosa é o normal. Dê a ela cinco minutos só dela.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Com a mão esquerda: Dó, Ré, Mi, Fá, Sol, a partir do Dó de baixo.', notas: [C - 12, D - 12, E - 12, F - 12, G - 12] },
      { id: 'b', tipo: 'notas', instrucao: 'As fundamentais de C, G, Am e F: Dó, Sol, Lá, Fá.', notas: [C - 12, G - 12, A - 12, F - 12] },
      { id: 'm', tipo: 'notas', trecho: 'Hino à Alegria', instrucao: 'A mesma frase com a mão esquerda, no grave.', notas: [E - 12, E - 12, F - 12, G - 12, G - 12, F - 12, E - 12, D - 12, C - 12, C - 12, D - 12, E - 12, E - 12, D - 12, D - 12] },
    ],
  },
  {
    id: 'teclado-1-9', titulo: 'Tom, semitom e o que é uma escala', minutos: 7,
    teoria: [
      'Semitom é a menor distância no teclado: de uma tecla para a vizinha, contando as pretas. Um tom são dois semitons.',
      'Escala é uma fila de notas em ordem. A escala maior segue sempre o mesmo desenho: tom, tom, semitom, tom, tom, tom, semitom.',
    ],
    guia: [
      { figura: 'tom-e-semitom', titulo: 'O desenho da escala maior', texto: 'Ande pela escala e olhe os saltos. Entre Mi e Fá, e entre Si e Dó, não existe tecla preta: ali é semitom.' },
    ],
    dica: 'Decore o desenho, não a lista de notas. Com ele você monta a escala maior de qualquer tom.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Os dois semitons da escala: Mi e Fá, depois Si e o Dó de cima.', notas: [E, F, B, C5] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora por tons: Dó, Ré, Mi.', notas: [C, D, E] },
    ],
  },
  {
    id: 'teclado-1-10', titulo: 'O polegar passa por baixo', minutos: 7,
    teoria: [
      'A escala tem oito notas e a mão tem cinco dedos. Depois do terceiro dedo, o polegar passa por baixo e a mão anda.',
      'Na descida acontece o contrário: depois do polegar, o terceiro dedo passa por cima.',
    ],
    guia: [
      { figura: 'polegar-direita', titulo: 'A passagem, devagar', texto: 'Avance nota por nota. Enquanto o 2 e o 3 tocam, o polegar já vai entrando por baixo, rumo ao Fá. O punho segue reto e o cotovelo acompanha.' },
    ],
    dica: 'Não torça o punho para ajudar o polegar. Se torceu, está rápido demais.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Só a passagem: Dó, Ré, Mi com 1, 2, 3 e o polegar no Fá.', notas: [C, D, E, F] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora volte: Fá com o polegar e o terceiro dedo por cima até o Mi.', notas: [F, E, D, C] },
    ],
  },
  {
    id: 'teclado-1-3', titulo: 'A escala de Dó maior', minutos: 8,
    teoria: [
      'A escala de Dó maior usa só as teclas brancas, de um Dó até o próximo: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.',
      'Para caber em uma mão, o polegar passa por baixo depois do Mi (dedilhado 1-2-3-1-2-3-4-5).',
    ],
    guia: [
      { figura: 'polegar-direita', titulo: 'A escala com a mão direita', texto: 'O dedilhado é 1, 2, 3, e de novo 1, 2, 3, 4, 5. Suba no desenho, nota por nota, antes de tocar.' },
    ],
    dica: 'A passagem do polegar é onde todo mundo tropeça. Vá devagar. Ninguém está cronometrando.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Toque a escala subindo.', notas: [C, D, E, F, G, A, B, C5] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora descendo.', notas: [C5, B, A, G, F, E, D, C] },
      { id: 'm', tipo: 'notas', trecho: 'Brilha, brilha, estrelinha', instrucao: 'Do Dó ao Lá. Estique a mão com calma para alcançar.', notas: [C, C, G, G, A, A, G, F, F, E, E, D, D, C] },
    ],
  },
  {
    id: 'teclado-1-11', titulo: 'A escala de Dó na mão esquerda', minutos: 8,
    teoria: [
      'Na esquerda o dedilhado é 5, 4, 3, 2, 1 e depois 3, 2, 1. Quem passa é o terceiro dedo, por cima do polegar.',
      'Treine uma mão de cada vez. Juntar as duas vem depois que cada uma anda sozinha.',
    ],
    guia: [
      { figura: 'polegar-esquerda', titulo: 'O terceiro dedo passa por cima', texto: 'Avance nota por nota. No Lá, o terceiro dedo cruza por cima do polegar e a mão chega ao novo lugar.' },
    ],
    dica: 'A esquerda demora mais. Comece o estudo por ela enquanto a cabeça está fresca.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Mão esquerda, subindo.', notas: [C - 12, D - 12, E - 12, F - 12, G - 12, A - 12, B - 12, C] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora descendo.', notas: [C, B - 12, A - 12, G - 12, F - 12, E - 12, D - 12, C - 12] },
    ],
  },
  {
    id: 'teclado-1-12', titulo: 'A escala de Sol maior', minutos: 8,
    teoria: [
      'Começando no Sol, o desenho da escala maior pede uma tecla preta: o Fá#, no lugar do Fá.',
      'O dedilhado é o mesmo da escala de Dó: 1, 2, 3, 1, 2, 3, 4, 5 na direita.',
    ],
    guia: [
      { figura: 'tom-e-semitom', titulo: 'O mesmo desenho em outro lugar', texto: 'Escolha Sol e ande pela escala. Para o último semitom cair no lugar certo, o Fá vira Fá#.' },
    ],
    dica: 'O quarto dedo é quem pega o Fá#. Deixe a mão um pouco mais para dentro do teclado.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Mão direita: suba a escala de Sol.', notas: [G, A, B, C5, D + 12, E + 12, F + 13, G + 12] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora desça.', notas: [G + 12, F + 13, E + 12, D + 12, C5, B, A, G] },
      { id: 'm', tipo: 'notas', trecho: 'Hino à Alegria', instrucao: 'O mesmo hino, agora em Sol.', notas: [B, B, C5, D + 12, D + 12, C5, B, A, G, G, A, B, B, A, A] },
    ],
  },
  {
    id: 'teclado-2-1', titulo: 'Seu primeiro acorde: Dó', minutos: 6,
    teoria: [
      'Um acorde é um grupo de notas tocadas juntas. O acorde de Dó maior (C na cifra) é Dó, Mi e Sol.',
      'Pule uma tecla branca entre cada nota: 1ª, 3ª e 5ª da escala.',
    ],
    dica: 'Aperte as três ao mesmo tempo, como se fosse uma só. Se uma chegar antes, eu percebo.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque o acorde de Dó (C).', nome: 'C', notas: [C, E, G] },
    ],
  },
  {
    id: 'teclado-2-2', titulo: 'Sol, Lá menor e Fá', minutos: 8,
    teoria: [
      'Com a mesma forma (pula uma, pula uma) você monta outros acordes: Sol (G) é Sol, Si e Ré; Lá menor (Am) é Lá, Dó e Mi; Fá (F) é Fá, Lá e Dó.',
      'Esses quatro acordes (C, G, Am, F) tocam uma quantidade enorme de músicas de louvor.',
    ],
    dica: 'Monte os três perto do Dó central, um pouco para a esquerda. Assim a mão quase não precisa andar.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque Sol (G): Sol, Si, Ré.', nome: 'G', notas: [G - 12, B - 12, D] },
      { id: 'b', tipo: 'acorde', instrucao: 'Toque Lá menor (Am): Lá, Dó, Mi.', nome: 'Am', notas: [A - 12, C, E] },
      { id: 'c', tipo: 'acorde', instrucao: 'Toque Fá (F): Fá, Lá, Dó.', nome: 'F', notas: [F - 12, A - 12, C] },
    ],
  },
  {
    id: 'teclado-2-3', titulo: 'A progressão do louvor', minutos: 10,
    teoria: [
      'C, G, Am e F em sequência é a progressão I–V–vi–IV. Ela aparece em muitas músicas congregacionais.',
      'Quando dois acordes têm notas em comum, não solte tudo. De Am para F, o Lá e o Dó ficam parados: só a outra nota muda.',
    ],
    dica: 'Se a troca demorar, tudo bem. Hoje é para acertar as notas; a velocidade vem com os dias.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Toque C, G, Am e F, um depois do outro.', acordes: [
        { nome: 'C', notas: [C, E, G] }, { nome: 'G', notas: [G - 12, B - 12, D] },
        { nome: 'Am', notas: [A - 12, C, E] }, { nome: 'F', notas: [F - 12, A - 12, C] },
      ] },
    ],
  },
  {
    id: 'teclado-2-4', titulo: 'Inversões: a mesma turma, outra ordem', minutos: 8,
    teoria: [
      'O acorde continua o mesmo quando você muda a ordem das notas. Dó, Mi, Sol pode virar Mi, Sol, Dó ou Sol, Dó, Mi.',
      'Na cifra, a barra diz qual nota fica embaixo: C/E é o acorde de Dó com o Mi no grave.',
    ],
    dica: 'Inversão serve para uma coisa: a mão andar pouco. Quem pula pelo teclado erra mais.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'O acorde de Dó nas três posições: C, C/E, C/G.', acordes: [
        { nome: 'C', notas: [C, E, G] }, { nome: 'C/E', notas: [E, G, C5] }, { nome: 'C/G', notas: [G, C5, E + 12] },
      ] },
    ],
  },
  {
    id: 'teclado-2-5', titulo: 'As duas mãos juntas', minutos: 9,
    teoria: [
      'Mão esquerda na fundamental, mão direita no acorde. É assim que o teclado enche o som da igreja pequena.',
      'As duas chegam ao mesmo tempo. Se uma atrasar, treine só a troca dela.',
    ],
    dica: 'Olhe para a mão esquerda. A direita já sabe o caminho.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Dó no grave com a esquerda e o acorde C na direita.', nome: 'C', notas: [C - 12, C, E, G] },
      { id: 'b', tipo: 'progressao', instrucao: 'Agora C, G, Am e F com as duas mãos.', acordes: DUAS_MAOS },
    ],
  },
  {
    id: 'teclado-2-6', titulo: 'Os acordes de Sol', minutos: 8,
    teoria: [
      'Sol maior é um dos tons mais usados no louvor. Os acordes principais são G, D, Em e C.',
      'Aparece uma tecla preta: o Fá# do acorde de Ré, logo à direita do Fá.',
    ],
    dica: 'De G para Em só uma nota muda. Procure: o resto da mão fica parado.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque Ré (D): Lá, Ré, Fá#.', nome: 'D', notas: [A - 12, D, F + 1] },
      { id: 'b', tipo: 'progressao', instrucao: 'Toque G, D, Em e C.', acordes: EM_SOL },
    ],
  },
  {
    id: 'teclado-3-1', titulo: 'Tocar no tempo', minutos: 6,
    teoria: [
      'Banda boa é banda junta. O metrônomo marca o pulso; você toca exatamente em cima dele.',
      'Conte em voz alta: um, dois, três, quatro. Ajuda mais do que parece.',
    ],
    dica: 'Se você adiantar, eu vou dizer. Adiantar é o erro mais comum de quem está nervoso.',
    exercicios: [
      { id: 'a', tipo: 'ritmo', instrucao: 'Toque o Dó a cada clique, por 8 batidas.', nota: C, bpm: 70, batidas: 8 },
      { id: 'b', tipo: 'ritmo', instrucao: 'Mais rápido: 90 batidas por minuto.', nota: C, bpm: 90, batidas: 8 },
    ],
  },
  {
    id: 'teclado-3-2', titulo: 'Trocar de acorde no tempo', minutos: 8,
    teoria: [
      'Acompanhar é chegar no acorde na hora. Vale mais um acorde simples no tempo 1 do que um bonito atrasado.',
      'Aqui cada acorde dura um compasso de quatro tempos. Use o tempo 4 para preparar a mão.',
    ],
    dica: 'Pode usar qualquer inversão. Eu só quero as notas certas, na hora certa.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'C, G, Am e F, um por compasso.', bpm: 66, ...noTempo(EM_DO, 4) },
      { id: 'b', tipo: 'acompanhar', instrucao: 'Agora em Sol: G, D, Em e C.', bpm: 76, ...noTempo(EM_SOL, 4) },
    ],
  },
  {
    id: 'teclado-3-3', titulo: 'Duas trocas por compasso', minutos: 8,
    teoria: ['Em muita música o acorde muda no meio do compasso, no tempo 3. A mão precisa andar mais cedo do que parece.'],
    dica: 'Se embolou, tire a mão esquerda e volte com ela depois.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'Um acorde a cada dois tempos: C, G, Am, F.', bpm: 66, ...noTempo([...EM_DO, ...EM_DO], 2) },
      { id: 'b', tipo: 'acompanhar', instrucao: 'Com as duas mãos, um por compasso.', bpm: 66, ...noTempo(DUAS_MAOS, 4) },
    ],
  },
  {
    id: 'teclado-3-4', titulo: 'O balanço do 6/8', minutos: 8,
    teoria: [
      'Em 6/8 cada compasso tem seis colcheias, com apoio no 1 e no 4. É o compasso de muita música lenta de adoração.',
      'Comece com um acorde por compasso, no 1. Depois toque também no 4.',
    ],
    dica: 'Conte até seis em voz baixa. Quando parar de contar, continue balançando.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'G, D, Em e C, um acorde no 1 de cada compasso.', compasso: '6/8', bpm: 50, ...noTempo(EM_SOL, 2) },
      { id: 'b', tipo: 'acompanhar', instrucao: 'Agora repita o acorde no 4.', compasso: '6/8', bpm: 50, ...noTempo(EM_SOL.flatMap((a) => [a, a]), 1) },
    ],
  },
  {
    id: 'teclado-4-1', titulo: 'O acorde que pede para resolver', minutos: 8,
    teoria: [
      'No sus4, a 3ª nota da escala do acorde sobe um degrau e fica suspensa. Em Gsus4, o Si vira Dó; em Dsus4, o Fá# vira Sol.',
      'Ele pede para voltar. Toque o sus4 e depois o acorde normal: a tensão descansa.',
    ],
    dica: 'Use no fim da frase, antes da congregação entrar. Em todo acorde, vira tique.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Só um dedo se mexe: Gsus4, G.', acordes: [SUS.G, EM_SOL[0]!] },
      { id: 'b', tipo: 'progressao', instrucao: 'Agora com o Ré: Dsus4, D.', acordes: [SUS.D, EM_SOL[1]!] },
    ],
  },
  {
    id: 'teclado-4-2', titulo: 'Duas notas que ficam', minutos: 9,
    teoria: [
      'Deixe o Ré e o Sol parados e mude só o resto da mão. G vira Cadd9, Em7 e Dsus4 quase sem esforço.',
      'É a cor aberta de muita música de adoração. O violão tem uma aula igual a esta, com dois dedos parados.',
    ],
    dica: 'Combine com o violonista: se os dois usarem as mesmas notas paradas, o som vira um só.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'G, Cadd9, Em7, Dsus4, sem soltar o Ré e o Sol.', acordes: PARADAS },
      { id: 'b', tipo: 'acompanhar', instrucao: 'No tempo, um por compasso. O Ré e o Sol podem ficar presos: troque só o resto da mão.', bpm: 66, ...noTempo(PARADAS, 4) },
    ],
  },
  {
    id: 'teclado-4-3', titulo: 'A mão esquerda desce a escada', minutos: 10,
    teoria: [
      'Nos acordes com barra, a mão esquerda toca a nota depois da barra. Em G, D/F#, Em, ela desce Sol, Fá#, Mi.',
      'Se a banda tem baixista, deixe o grave com ele e toque a esquerda uma oitava acima, ou nem toque.',
    ],
    dica: 'Escute o baixista antes de descer a mão esquerda. Dois graves brigando viram trovão.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Em Sol: G, D/F#, Em.', acordes: ESCADA_EM_SOL },
      { id: 'b', tipo: 'progressao', instrucao: 'Em Dó: C, G/B, Am.', acordes: ESCADA_EM_DO },
    ],
  },
  {
    id: 'teclado-4-4', titulo: 'O tom de Ré', minutos: 9,
    teoria: [
      'Ré maior é confortável para violão, então aparece muito no louvor. Os acordes principais são D, A, Bm e G.',
      'As teclas pretas são o Fá# e o Dó#. O Lá maior (A) é Lá, Dó#, Mi; o Si menor (Bm) é Si, Ré, Fá#.',
    ],
    dica: 'Tecla preta não morde. O polegar é que costuma fugir dela: deixe ele nas brancas.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Toque D, A, Bm e G.', acordes: EM_RE },
      { id: 'b', tipo: 'acompanhar', instrucao: 'No tempo, um por compasso.', bpm: 70, ...noTempo(EM_RE, 4) },
    ],
  },
  {
    id: 'teclado-4-5', titulo: 'Contar até três', minutos: 7,
    teoria: [
      'Em 3/4 cada compasso tem três tempos: UM, dois, três. Muitos hinos são assim.',
      'Toque o acorde no 1 e deixe soar no 2 e no 3.',
    ],
    dica: 'Hino antigo não é música lenta. Conte antes de começar e confie na contagem.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'G, D, Em e C, um por compasso.', compasso: '3/4', bpm: 84, ...noTempo(EM_SOL, 3) },
      { id: 'b', tipo: 'acompanhar', instrucao: 'Em Ré: D, A, Bm e G.', compasso: '3/4', bpm: 84, ...noTempo(EM_RE, 3) },
    ],
  },
  {
    id: 'teclado-4-6', titulo: 'Fundo para a oração', minutos: 8,
    teoria: [
      'Na oração, o teclado segura o ambiente: acordes longos, volume baixo e nenhuma pressa.',
      'Aqui cada acorde dura dois compassos. A troca precisa ser tão macia que ninguém repara.',
    ],
    dica: 'Ninguém pode sair da oração lembrando do teclado. Se reparou, estava alto.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'Um acorde a cada dois compassos: G, D, Em, C.', bpm: 60, ...noTempo(EM_SOL, 8) },
    ],
  },
  {
    id: 'teclado-5-1', titulo: 'O tom de Lá', minutos: 9,
    teoria: [
      'Lá maior aparece muito quando a banda sobe o tom de uma música em Sol. Os acordes principais são A, E, F#m e D.',
      'São três teclas pretas: Dó#, Fá# e Sol#. O Mi maior (E) é Mi, Sol#, Si; o Fá# menor (F#m) é Fá#, Lá, Dó#.',
    ],
    dica: 'Deixe a mão um pouco mais para dentro do teclado. Perto da borda, a tecla preta parece longe.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Toque A, E, F#m e D.', acordes: EM_LA },
      { id: 'b', tipo: 'acompanhar', instrucao: 'No tempo, um por compasso.', bpm: 70, ...noTempo(EM_LA, 4) },
    ],
  },
  {
    id: 'teclado-5-2', titulo: 'A sétima que puxa de volta', minutos: 8,
    teoria: [
      'O acorde com 7 ganha uma nota: a que fica um tom abaixo da fundamental de cima. D7 é Ré, Fá#, Lá, Dó.',
      'Essa nota quer descer. D7 puxa para G, e G7 puxa para C.',
    ],
    dica: 'Um acorde com 7 antes do refrão avisa que ele vem. Em todo acorde, vira outro estilo.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Toque D7 e descanse em G.', acordes: [SETIMA.D, EM_SOL[0]!] },
      { id: 'b', tipo: 'progressao', instrucao: 'Agora G7 e descanse em C.', acordes: [SETIMA.G, EM_SOL[3]!] },
      { id: 'c', tipo: 'acompanhar', instrucao: 'No tempo: G, G7, C, D7 e G.', bpm: 70, ...noTempo([EM_SOL[0]!, SETIMA.G, EM_SOL[3]!, SETIMA.D, EM_SOL[0]!], 4) },
    ],
  },
  {
    id: 'teclado-5-3', titulo: 'Subir o tom no último refrão', minutos: 9,
    teoria: [
      'Para subir de Sol para Lá sem susto, toque antes o acorde que puxa para o tom novo. Para chegar em A, ele é o E.',
      'Depois do E, a banda inteira já está em Lá: o que era G, D, Em, C agora é A, E, F#m, D.',
    ],
    dica: 'Combine quem dá o sinal. Metade da banda em Sol e metade em Lá não é arranjo.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'A passagem: G, C, E, A.', acordes: [EM_SOL[0]!, EM_SOL[3]!, EM_LA[1]!, EM_LA[0]!] },
      { id: 'b', tipo: 'acompanhar', instrucao: 'No tempo: G, D, Em, C, sobe com E e segue em A, E, F#m, D.', bpm: 70, ...noTempo([...EM_SOL, EM_LA[1]!, ...EM_LA], 4) },
    ],
  },
  {
    id: 'teclado-5-4', titulo: 'Estrofe vazia, refrão cheio', minutos: 8,
    teoria: [
      'Uma música cresce quando a banda começa com pouco. Na estrofe, um acorde longo basta; no refrão, toque mais vezes.',
      'Aqui são quatro compassos com dois acordes longos e depois dois compassos trocando a cada dois tempos.',
    ],
    dica: 'Se a estrofe já está cheia, o refrão não tem para onde ir. Sobra só volume.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'G e C longos na estrofe; no refrão, G, D, Em, C a cada dois tempos.', bpm: 72, tempos: 24,
        acordes: [{ ...EM_SOL[0]!, tempo: 0 }, { ...EM_SOL[3]!, tempo: 8 }, ...EM_SOL.map((a, i) => ({ ...a, tempo: 16 + i * 2 }))] },
    ],
  },
  {
    id: 'teclado-6-1', titulo: 'O acorde que empurra', minutos: 8,
    teoria: [
      'A semicolcheia divide o tempo em quatro. Conte em voz alta, bem igual: um i e a, dois i e a.',
      'Toque o acorde no 1 e repita no "a" do 2, logo antes do 3. É onde o bumbo costuma empurrar.',
    ],
    dica: 'Conte: dois i e A. A mão já está pronta em cima das teclas.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'Só o G: no 1 e no "a" do 2.', bpm: 60, ...repetindo([EM_SOL[0]!, EM_SOL[0]!], [0, 1.75]) },
      { id: 'b', tipo: 'acompanhar', instrucao: 'G, D, Em, C, um por compasso, com o mesmo desenho.', bpm: 66, ...repetindo(EM_SOL, [0, 1.75]) },
    ],
  },
  {
    id: 'teclado-6-2', titulo: 'A colcheia pontuada', minutos: 9,
    teoria: [
      'Um acorde a cada três semicolcheias: 1, "a" do 1, "e" do 2. Ele balança por cima do tempo sem sair dele.',
      'Depois dos três toques, deixe soar até o compasso seguinte.',
    ],
    dica: 'Três, três, dois. Conte assim que a mão encontra o lugar.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'Só o C: 1, "a" do 1, "e" do 2.', bpm: 60, ...repetindo([EM_SOL[3]!, EM_SOL[3]!], [0, 0.75, 1.5]) },
      { id: 'b', tipo: 'acompanhar', instrucao: 'G, D, Em, C, um por compasso.', bpm: 66, ...repetindo(EM_SOL, [0, 0.75, 1.5]) },
    ],
  },
  {
    id: 'teclado-6-3', titulo: 'Chegar no "a" do 4', minutos: 9,
    teoria: [
      'O acorde novo chega uma semicolcheia antes do 1 e o 1 fica só soando. É o empurrão mais curto que existe.',
      'Combine com a banda: se só o teclado antecipa, parece erro.',
    ],
    dica: 'Solte o acorde antigo no 4. A mão precisa desse tempo para viajar.',
    exercicios: [
      { id: 'a', tipo: 'acompanhar', instrucao: 'G no 1. Depois D, Em e C, cada um no "a" do 4.', bpm: 60, tempos: 16, acordes: EM_SOL.map((a, i) => ({ ...a, tempo: i ? i * 4 - 0.25 : 0 })) },
    ],
  },
  {
    id: 'teclado-7-1', titulo: 'Quando a música descansa em Lá menor', minutos: 9,
    teoria: [
      'Lá menor usa as mesmas teclas brancas de Dó maior. O que muda é onde a música descansa: em Am, e não em C.',
      'Am, F, C, G são os acordes que você já conhece, começando pelo Am. A mesma turma soa mais recolhida.',
    ],
    dica: 'Termine no Am e escute. Se deu vontade de parar ali, o tom é menor.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Am, F, C, G e volte para o Am.', acordes: [EM_LA_MENOR.Am, EM_LA_MENOR.F, EM_LA_MENOR.C, EM_LA_MENOR.G, EM_LA_MENOR.Am] },
      { id: 'b', tipo: 'acompanhar', instrucao: 'A mesma sequência, um acorde por compasso.', bpm: 69, ...noTempo([EM_LA_MENOR.Am, EM_LA_MENOR.F, EM_LA_MENOR.C, EM_LA_MENOR.G], 4) },
    ],
  },
  {
    id: 'teclado-7-2', titulo: 'O Ré menor', minutos: 8,
    teoria: [
      'O Ré menor (Dm) é Ré, Fá e Lá, só teclas brancas. Ele aparece em Lá menor e também em Dó maior.',
      'Do Am para o Dm, o Lá fica parado. Só os outros dois dedos andam.',
    ],
    dica: 'O que separa D de Dm é uma tecla: Fá# no maior, Fá no menor.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque o Dm com o Lá embaixo.', nome: 'Dm', notas: EM_LA_MENOR.Dm.notas },
      { id: 'b', tipo: 'progressao', instrucao: 'Am, Dm, G, C.', acordes: [EM_LA_MENOR.Am, EM_LA_MENOR.Dm, EM_LA_MENOR.G, EM_LA_MENOR.C] },
      { id: 'c', tipo: 'acompanhar', instrucao: 'Am e Dm, um compasso de cada, duas vezes.', bpm: 69, ...noTempo([EM_LA_MENOR.Am, EM_LA_MENOR.Dm, EM_LA_MENOR.Am, EM_LA_MENOR.Dm], 4) },
    ],
  },
  {
    id: 'teclado-7-3', titulo: 'O Mi maior que leva ao Lá menor', minutos: 9,
    teoria: [
      'Para voltar ao Am com força, muita música usa o E maior, ou o E7. Ele traz uma tecla preta que não é do tom: o Sol#.',
      'O Sol# fica colado no Lá e quer chegar nele. É só ouvir para perceber.',
    ],
    dica: 'Se na cifra de Lá menor aparecer E em vez de Em, não é erro. É ele chamando o Am.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'E e Am; depois E7 e Am.', acordes: [EM_LA_MENOR.E, EM_LA_MENOR.Am, EM_LA_MENOR.E7, EM_LA_MENOR.Am] },
      { id: 'b', tipo: 'acompanhar', instrucao: 'Am, F, E, Am, um por compasso.', bpm: 69, ...noTempo([EM_LA_MENOR.Am, EM_LA_MENOR.F, EM_LA_MENOR.E, EM_LA_MENOR.Am], 4) },
    ],
  },
  {
    id: 'teclado-7-4', titulo: 'Mi menor, o vizinho de Sol', minutos: 9,
    teoria: [
      'Mi menor usa as mesmas notas de Sol maior, com o Fá#. Em, C, G, D são os acordes de Sol começando pelo Em.',
      'Quem chama o Em é o B7: Si, Ré#, Fá#, Lá. O Ré# fica colado no Mi, como o Sol# fica no Lá.',
    ],
    dica: 'Todo tom maior tem um menor com as mesmas notas. Dó tem Lá menor, Sol tem Mi menor.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'B7 e Em; depois Am, B7 e Em.', acordes: [EM_MI_MENOR.B7, EM_MI_MENOR.Em, EM_MI_MENOR.Am, EM_MI_MENOR.B7, EM_MI_MENOR.Em] },
      { id: 'b', tipo: 'acompanhar', instrucao: 'Em, C, G, D, um por compasso.', bpm: 72, ...noTempo([EM_MI_MENOR.Em, EM_MI_MENOR.C, EM_MI_MENOR.G, EM_MI_MENOR.D], 4) },
    ],
  },
  {
    id: 'teclado-8-1', titulo: 'Acordes de quatro notas', minutos: 9,
    teoria: [
      'A tétrade é o acorde de três notas com mais uma: a sétima. Pule uma, pule uma, pule uma: Dó, Mi, Sol, Si.',
      'Com a sétima maior o acorde se chama C7M e soa macio. É a cor de muita música de adoração.',
    ],
    dica: 'Se quatro notas embolarem, toque o baixo na esquerda e três na direita.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque o C7M: Dó, Mi, Sol, Si.', nome: 'C7M', notas: TETRADES.C7M.notas },
      { id: 'b', tipo: 'acorde', instrucao: 'Toque o F7M: Fá, Lá, Dó, Mi.', nome: 'F7M', notas: TETRADES.F7M.notas },
    ],
  },
  {
    id: 'teclado-8-2', titulo: 'Três tipos de sétima', minutos: 9,
    teoria: [
      'Maior com sétima maior (C7M), menor com sétima (Dm7) e maior com sétima (G7) são os três que mais aparecem.',
      'Nas teclas brancas de Dó eles já saem prontos: C7M no primeiro grau, Dm7 no segundo e G7 no quinto.',
    ],
    dica: 'Ouça a diferença: o 7M descansa, o m7 é suave e o 7 pede para andar.',
    exercicios: [
      { id: 'a', tipo: 'acorde', instrucao: 'Toque o Dm7: Ré, Fá, Lá, Dó.', nome: 'Dm7', notas: TETRADES.Dm7.notas },
      { id: 'b', tipo: 'acorde', instrucao: 'Toque o G7: Sol, Si, Ré, Fá.', nome: 'G7', notas: TETRADES.G7.notas },
      { id: 'c', tipo: 'progressao', instrucao: 'Agora em fila: C7M, Dm7, G7.', acordes: [TETRADES.C7M, TETRADES.Dm7, TETRADES.G7] },
    ],
  },
  {
    id: 'teclado-8-3', titulo: 'O dois-cinco-um em Dó', minutos: 10,
    teoria: [
      'O 2-5-1 é um caminho de três acordes: o do segundo grau, o do quinto e o do primeiro. Em Dó: Dm7, G7, C7M.',
      'É o jeito mais comum de chegar em casa. No louvor, no jazz e no fim de muito hino.',
    ],
    dica: 'No G7, deixe o Ré e o Fá parados. Só os outros dois dedos andam.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Dm7, G7 e C7M, devagar.', acordes: DOIS_CINCO_UM.emDo },
      { id: 'b', tipo: 'acompanhar', instrucao: 'No tempo, um por compasso.', bpm: 60, ...noTempo(DOIS_CINCO_UM.emDo, 4) },
    ],
  },
  {
    id: 'teclado-8-4', titulo: 'O dois-cinco-um em Fá e em Sol', minutos: 11,
    teoria: [
      'O mesmo caminho em outro tom: em Fá é Gm7, C7, F7M; em Sol é Am7, D7, G7M.',
      'Quem sabe o 2-5-1 reconhece meio caminho de qualquer cifra.',
    ],
    dica: 'Antes de tocar, diga em voz alta: dois, cinco, um.',
    exercicios: [
      { id: 'a', tipo: 'progressao', instrucao: 'Em Fá: Gm7, C7, F7M.', acordes: DOIS_CINCO_UM.emFa },
      { id: 'b', tipo: 'progressao', instrucao: 'Em Sol: Am7, D7, G7M.', acordes: DOIS_CINCO_UM.emSol },
      { id: 'c', tipo: 'acompanhar', instrucao: 'No tempo, os dois tons em seguida.', bpm: 60, ...noTempo([...DOIS_CINCO_UM.emFa, ...DOIS_CINCO_UM.emSol], 4) },
    ],
  },
];
