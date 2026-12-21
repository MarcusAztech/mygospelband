import type { Aula, PecaBateria } from '@mgb/contratos';

const LETRAS: Record<string, PecaBateria> = { B: 'bumbo', C: 'caixa', H: 'chimbal', P: 'prato' };

/**
 * Escreve uma levada como partitura de texto: um item por meio tempo (um terço no 6/8), com as peças que soam juntas.
 * Ex.: "HB H HC H" são dois tempos: chimbal com bumbo, chimbal, chimbal com caixa, chimbal. "." é pausa.
 */
export function levada(compassos: string[], porTempo = 2) {
  const passos = compassos.join(' ').split(' ');
  const golpes = passos.flatMap((passo, i) => (passo === '.' ? [] : [...passo].map((l) => ({ tempo: i / porTempo, peca: LETRAS[l]! }))));
  return { tempos: passos.length / porTempo, golpes };
}
const vezes = (n: number, compasso: string) => Array.from({ length: n }, () => compasso);

const BASICA = 'HB H HC H HB H HC H';

export const aulasBateria: Aula[] = [
  {
    id: 'bateria-1-1', titulo: 'As peças e a contagem', minutos: 5,
    teoria: [
      'Três peças fazem quase toda levada: o bumbo (no pé direito), a caixa (mão esquerda) e o chimbal (mão direita).',
      'Conte em voz alta: um, dois, três, quatro. Antes de cada exercício eu dou quatro cliques.',
    ],
    dica: 'Sem bateria? Toque na tela ou use as teclas F, J e K do computador.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Só o bumbo, um por tempo.', bpm: 70, ...levada(vezes(2, 'B . B . B . B .')) },
      { id: 'b', tipo: 'levada', instrucao: 'Só a caixa, nos tempos 2 e 4.', bpm: 70, ...levada(vezes(2, '. . C . . . C .')) },
    ],
  },
  {
    id: 'bateria-1-2', titulo: 'O chimbal é o relógio', minutos: 6,
    teoria: [
      'O chimbal marca as colcheias: um e dois e três e quatro e. São oito toques por compasso, todos iguais.',
      'A banda inteira se apoia nele. Se ele corre, todo mundo corre.',
    ],
    dica: 'Segure a baqueta solta. Ela quer quicar; deixe.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Oito colcheias por compasso no chimbal.', bpm: 60, ...levada(vezes(2, 'H H H H H H H H')) },
      { id: 'b', tipo: 'levada', instrucao: 'Um pouco mais rápido.', bpm: 80, ...levada(vezes(2, 'H H H H H H H H')) },
    ],
  },
  {
    id: 'bateria-1-3', titulo: 'Pé e mão conversando', minutos: 6,
    teoria: ['Bumbo no 1 e no 3, caixa no 2 e no 4. Essa conversa é a espinha dorsal do pop, do rock e de boa parte do louvor.'],
    dica: 'Fale "tum, tá, tum, tá". Se você canta a levada, o corpo aprende.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Bumbo, caixa, bumbo, caixa.', bpm: 70, ...levada(vezes(2, 'B . C . B . C .')) },
    ],
  },
  {
    id: 'bateria-2-1', titulo: 'Chimbal com bumbo', minutos: 6,
    teoria: [
      'Agora duas coisas ao mesmo tempo: o chimbal segue em colcheias e o bumbo entra no 1 e no 3.',
      'O chimbal não muda quando o bumbo chega. Esse é o desafio.',
    ],
    dica: 'Se embolar, volte só para o chimbal por um compasso e deixe o pé entrar de novo.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Chimbal em colcheias, bumbo no 1 e no 3.', bpm: 60, ...levada(vezes(2, 'HB H H H HB H H H')) },
      { id: 'b', tipo: 'levada', instrucao: 'Chimbal em colcheias, caixa no 2 e no 4.', bpm: 60, ...levada(vezes(2, 'H H HC H H H HC H')) },
    ],
  },
  {
    id: 'bateria-2-2', titulo: 'A levada básica', minutos: 8,
    teoria: ['Junte tudo: chimbal em colcheias, bumbo no 1 e no 3, caixa no 2 e no 4. Com essa levada você já toca um culto inteiro.'],
    dica: 'Tocar simples e firme vale mais que tocar difícil e torto. Sempre.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Devagar, dois compassos.', bpm: 60, ...levada(vezes(2, BASICA)) },
      { id: 'b', tipo: 'levada', instrucao: 'No andamento de música: quatro compassos.', bpm: 76, ...levada(vezes(4, BASICA)) },
    ],
  },
  {
    id: 'bateria-2-3', titulo: 'Bumbo dobrado', minutos: 8,
    teoria: ['Um bumbo a mais, no "e" do 3, dá movimento à levada. É a mesma figura que o baixista aprende na trilha de baixo.'],
    dica: 'Chame o baixista para treinar esta. Quando vocês dois acertam juntos, a banda muda.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Bumbo no 1, no 3 e no "e" do 3.', bpm: 60, ...levada(vezes(2, 'HB H HC H HB HB HC H')) },
      { id: 'b', tipo: 'levada', instrucao: 'Mais rápido, quatro compassos.', bpm: 76, ...levada(vezes(4, 'HB H HC H HB HB HC H')) },
    ],
  },
  {
    id: 'bateria-3-1', titulo: 'Prato no começo da parte', minutos: 7,
    teoria: ['O prato de ataque avisa que começou uma parte nova. Ele entra no tempo 1, junto com o bumbo, no lugar do chimbal.'],
    dica: 'Prato em todo compasso cansa. Guarde para a entrada do refrão.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Prato no primeiro tempo, depois a levada básica.', bpm: 70, ...levada(['PB H HC H HB H HC H', BASICA]) },
    ],
  },
  {
    id: 'bateria-3-2', titulo: 'A primeira virada', minutos: 9,
    teoria: [
      'A virada liga uma parte à outra. Comece com quatro toques de caixa nos tempos 3 e 4.',
      'Depois da virada vem o prato no 1. A virada só dá certo se esse 1 chegar na hora.',
    ],
    dica: 'Todo mundo corre na virada. Conte em voz alta e segure.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Um compasso de levada com virada no fim, e o prato no 1.', bpm: 64, ...levada(['HB H HC H C C C C', 'PB H HC H HB H HC H']) },
    ],
  },
  {
    id: 'bateria-3-3', titulo: 'Da estrofe ao refrão', minutos: 10,
    teoria: ['Agora uma passagem de verdade: dois compassos calmos, uma virada, e o refrão com prato e bumbo dobrado.'],
    dica: 'Mude a força, não a velocidade. Refrão é mais cheio, não mais rápido.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Estrofe, virada e refrão, sem parar.', bpm: 72,
        ...levada([BASICA, 'HB H HC H C C C C', 'PB H HC H HB HB HC H', 'HB H HC H HB HB HC H']) },
    ],
  },
  {
    id: 'bateria-3-4', titulo: 'O balanço do 6/8', minutos: 8,
    teoria: [
      'Muita música lenta de adoração é em 6/8. Conte até seis: um, dois, três, quatro, cinco, seis. O apoio é no 1 e no 4.',
      'O chimbal toca as seis. O bumbo vai no 1 e a caixa no 4.',
    ],
    dica: 'Balance o corpo no 1 e no 4, como quem embala uma criança. É esse o tempo.',
    exercicios: [
      { id: 'a', tipo: 'levada', instrucao: 'Chimbal nas seis, bumbo no 1.', compasso: '6/8', bpm: 44, ...levada(vezes(2, 'HB H H H H H'), 3) },
      { id: 'b', tipo: 'levada', instrucao: 'Agora com a caixa no 4.', compasso: '6/8', bpm: 44, ...levada(vezes(2, 'HB H H HC H H'), 3) },
      { id: 'c', tipo: 'levada', instrucao: 'Com um bumbo a mais no 6, quatro compassos.', compasso: '6/8', bpm: 50, ...levada(vezes(4, 'HB H H HC H HB'), 3) },
    ],
  },
];
