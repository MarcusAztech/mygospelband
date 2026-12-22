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

/** Um acorde a cada `cada` tempos; o último soa pelo mesmo tanto. */
const noTempo = (acordes: { nome: string; notas: number[] }[], cada: number) =>
  ({ tempos: acordes.length * cada, acordes: acordes.map((a, i) => ({ ...a, tempo: i * cada })) });

/** Um acorde por compasso, tocado de novo em cada um dos `golpes` (em tempos). */
const repetindo = (acordes: { nome: string; notas: number[] }[], golpes: number[]) =>
  ({ tempos: acordes.length * 4, acordes: acordes.flatMap((a, i) => golpes.map((g) => ({ ...a, tempo: i * 4 + g }))) });

export const aulasTeclado: Aula[] = [
  {
    id: 'teclado-1-1', titulo: 'Onde fica o Dó', minutos: 5,
    teoria: [
      'As teclas pretas vêm em grupos de duas e de três. O Dó é a tecla branca logo à esquerda do grupo de duas pretas.',
      'O Dó do meio do teclado se chama Dó central. É dele que a gente parte em quase tudo no louvor.',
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
    dica: 'Não olhe para cada tecla. Deixe os dedos parados em cima das cinco e só aperte.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Suba: Dó, Ré, Mi, Fá, Sol.', notas: [C, D, E, F, G] },
      { id: 'b', tipo: 'notas', instrucao: 'Desça: Sol, Fá, Mi, Ré, Dó.', notas: [G, F, E, D, C] },
    ],
  },
  {
    id: 'teclado-1-3', titulo: 'A escala de Dó maior', minutos: 8,
    teoria: [
      'A escala de Dó maior usa só as teclas brancas, de um Dó até o próximo: Dó, Ré, Mi, Fá, Sol, Lá, Si, Dó.',
      'Para caber em uma mão, o polegar passa por baixo depois do Mi (dedilhado 1-2-3-1-2-3-4-5).',
    ],
    dica: 'A passagem do polegar é onde todo mundo tropeça. Vá devagar. Ninguém está cronometrando.',
    exercicios: [
      { id: 'a', tipo: 'notas', instrucao: 'Toque a escala subindo.', notas: [C, D, E, F, G, A, B, C5] },
      { id: 'b', tipo: 'notas', instrucao: 'Agora descendo.', notas: [C5, B, A, G, F, E, D, C] },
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
];
