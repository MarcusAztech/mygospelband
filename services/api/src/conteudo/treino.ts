import { CompassoExercicio, type Exercicio, type InstrumentoEnsino, type ParteMapa, type Treino } from '@mgb/contratos';
import { levada } from './bateria.js';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO, formaDe, golpesDeMao } from './cordas.js';

/*
 * Treino de uma música do culto, montado só com tom, BPM e compasso. A cifra da música não entra:
 * os acordes são os quatro mais comuns do tom, e a pessoa confere a cifra no link da versão.
 */

type Dados = Pick<Treino, 'tom' | 'bpm' | 'compasso'>;

const SUSTENIDOS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BEMOIS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Tons sem acidente no nome que usam bemóis. */
const COM_BEMOL = ['F', 'Dm', 'Gm', 'Cm', 'Fm'];

/** I, V, vi e IV no tom maior; i, VI, III e VII no menor (semitons a partir da tônica). */
const GRAUS = {
  maior: [[0, ''], [7, ''], [9, 'm'], [5, '']],
  menor: [[0, 'm'], [8, ''], [3, ''], [10, '']],
} as const;

interface Acorde { nome: string; raiz: number; menor: boolean }

function lerTom(tom: string): { tonica: number; menor: boolean; nomes: string[] } | null {
  const m = /^([A-G][#b]?)(m?)$/.exec(tom);
  if (!m) return null;
  const nomes = m[1]!.includes('b') || COM_BEMOL.includes(tom) ? BEMOIS : SUSTENIDOS;
  const tonica = nomes.indexOf(m[1]!);
  return tonica < 0 ? null : { tonica, menor: m[2] === 'm', nomes };
}

/** Compassos de cada instrumento. Batida: cada letra é meio tempo (um terço nos compostos). */
const COMPASSOS: Record<CompassoExercicio, { tempos: number; porTempo: 2 | 3; batida: string; levada: string }> = {
  '4/4': { tempos: 4, porTempo: 2, batida: 'B.BC.CBC', levada: 'HB H HC H HB H HC H' },
  '3/4': { tempos: 3, porTempo: 2, batida: 'B.BCBC', levada: 'HB H HC H HC H' },
  '2/4': { tempos: 2, porTempo: 2, batida: 'B.BC', levada: 'HB H HC H' },
  '5/4': { tempos: 5, porTempo: 2, batida: 'B.BCB.B.BC', levada: 'HB H HC H HC H HB H HC H' },
  '6/8': { tempos: 2, porTempo: 3, batida: 'B.BCBC', levada: 'HB H H HC H H' },
  '12/8': { tempos: 4, porTempo: 3, batida: 'B.BCBCB.BCBC', levada: 'HB H H HC H H HB H H HC H H' },
};
const VEZES = 4;
/** Acima disto, as divisões do tempo ficam rápidas demais para um aquecimento: só o tempo principal. */
const BPM_RAPIDO = 130;

export function montarTreino(instrumento: InstrumentoEnsino, { tom, bpm, compasso }: Dados): Pick<Treino, 'avisos' | 'exercicios'> {
  const avisos: string[] = [];
  const exercicios: Exercicio[] = [];

  const lido = tom ? lerTom(tom) : null;
  const acordes: Acorde[] = lido
    ? GRAUS[lido.menor ? 'menor' : 'maior'].map(([semitons, m]) => {
      const raiz = (lido.tonica + semitons) % 12;
      return { nome: lido.nomes[raiz]! + m, raiz, menor: m === 'm' };
    })
    : [];
  const nomes = acordes.map((a) => a.nome).join(', ');

  if (instrumento !== 'bateria') {
    if (!lido) avisos.push('A música está sem tom. Peça para a liderança preencher.');
    else if (instrumento !== 'voz') avisos.push(`${nomes} são os acordes mais comuns do tom, não são a cifra da música. A cifra está nos links da versão.`);
  }

  if (lido && instrumento === 'teclado') {
    exercicios.push({ id: 'acordes', tipo: 'progressao', instrucao: `Os acordes do tom, sem pressa: ${nomes}.`, acordes: acordes.map(noTeclado) });
  }
  if (lido && (instrumento === 'violao' || instrumento === 'guitarra')) {
    exercicios.push({ id: 'acordes', tipo: 'cifras', instrucao: `Os acordes do tom, sem pressa: ${nomes}.`, afinacao: AFINACAO_VIOLAO,
      acordes: acordes.map((a) => ({ nome: a.nome, casas: formaDe(a.nome, a.raiz, a.menor) })) });
  }
  if (lido && instrumento === 'baixo') {
    exercicios.push({ id: 'fundamentais', tipo: 'cordas', instrucao: `As fundamentais dos acordes do tom: ${acordes.map((a) => a.nome.replace('m', '')).join(', ')}.`,
      afinacao: AFINACAO_BAIXO, notas: acordes.map((a) => noBaixo(a.raiz)) });
  }
  if (lido && instrumento === 'voz') exercicios.push(...canto(tom!, lido.tonica, lido.menor));
  if (instrumento === 'voz') return { avisos, exercicios };

  // Daqui para baixo, só exercícios de tempo.
  if (!bpm) {
    avisos.push('A versão está sem BPM. Com ele, o app monta também o treino no tempo.');
    return { avisos, exercicios };
  }
  const aceito = CompassoExercicio.safeParse(compasso ?? '4/4');
  if (!aceito.success) {
    avisos.push(`Ainda não sei contar ${compasso} nos exercícios de tempo. Treine com o metrônomo da tela de ensaio.`);
    return { avisos, exercicios };
  }
  if (instrumento === 'teclado' && !lido) return { avisos, exercicios };
  if (!compasso) avisos.push('A versão não diz o compasso, então usei 4/4.');

  const lento = Math.max(40, Math.round(bpm * 0.7));
  if (lento < bpm) exercicios.push(noTempo(instrumento, 'devagar', lento, aceito.data, acordes));
  exercicios.push(noTempo(instrumento, 'no-andamento', bpm, aceito.data, acordes));
  return { avisos, exercicios };
}

function noTempo(instrumento: Exclude<InstrumentoEnsino, 'voz'>, id: string, bpm: number, compasso: CompassoExercicio, acordes: Acorde[]): Exercicio {
  const c = COMPASSOS[compasso];
  const andamento = id === 'devagar' ? `Devagar, a ${bpm} BPM` : `No andamento da música, ${bpm} BPM`;
  const base = { id, bpm, compasso };
  if (instrumento === 'teclado') {
    return { ...base, tipo: 'acompanhar', instrucao: `${andamento}: um acorde por compasso.`, tempos: c.tempos * acordes.length,
      acordes: acordes.map((a, i) => ({ ...noTeclado(a), tempo: i * c.tempos })) };
  }
  const soTempos = bpm > BPM_RAPIDO;
  if (instrumento === 'bateria') {
    return { ...base, tipo: 'levada', instrucao: `${andamento}: a levada do ${compasso}.`, ...levadaDe(compasso, bpm, VEZES) };
  }
  if (instrumento === 'baixo') {
    return { ...base, tipo: 'batida', instrucao: `${andamento}: uma nota por tempo, na fundamental que quiser.`,
      ...golpesDeMao('B'.padEnd(c.porTempo, '.').repeat(c.tempos), VEZES, c.porTempo) };
  }
  const batida = [...c.batida].map((l, i) => (soTempos ? (i % c.porTempo ? '.' : 'B') : l)).join('');
  return { ...base, tipo: 'batida', instrucao: `${andamento}: a batida do ${compasso}, com o acorde que quiser.`, ...golpesDeMao(batida, VEZES, c.porTempo) };
}

function levadaDe(compasso: CompassoExercicio, bpm: number, vezes: number) {
  const c = COMPASSOS[compasso];
  const passos = c.levada.split(' ').map((p, i) => (bpm > BPM_RAPIDO && i % c.porTempo ? '.' : p)).join(' ');
  return levada(Array.from({ length: vezes }, () => passos), c.porTempo);
}

const MINUTOS_MAX = 20;

/** Notas do tom. No menor entram as duas sétimas: a maior aparece no acorde que prepara a volta para a tônica. */
const ESCALAS = { maior: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10, 11] };
/** Tônica entre 44 e 55, que serve de base para voz grave. O app sobe uma oitava para voz aguda. */
const tonicaParaVoz = (tonica: number) => 44 + ((tonica - 44) % 12 + 12) % 12;

/** A música do começo ao fim, pelo mapa. Conta o tempo 1 de cada compasso; na bateria, a levada; no canto, as notas do tom. */
export function montarMusica(instrumento: InstrumentoEnsino, { tom, bpm, compasso, mapa }: Dados & { mapa: ParteMapa[] }): Pick<Treino, 'avisos' | 'musicaInteira'> {
  const nada = (...avisos: string[]) => ({ musicaInteira: null, avisos });
  const aceito = CompassoExercicio.safeParse(compasso ?? '4/4');
  const lido = tom ? lerTom(tom) : null;
  if (!bpm || !aceito.success || (instrumento === 'voz' && !lido)) return nada();
  if (mapa.length === 0) return nada('Com o mapa da música e os compassos de cada parte, o app também passa a música inteira.');
  const sem = [...new Set(mapa.filter((p) => !p.compassos).map((p) => p.parte))];
  if (sem.length) return nada(`Para passar a música inteira, falta dizer no mapa quantos compassos tem: ${sem.join(', ')}.`);

  const { tempos: porCompasso } = COMPASSOS[aceito.data];
  let feitos = 0;
  const partes = mapa.flatMap((p) => Array.from({ length: p.vezes }, (_, v) => {
    const tempo = feitos * porCompasso;
    feitos += p.compassos!;
    return { nome: p.vezes > 1 ? `${p.parte} (${v + 1} de ${p.vezes})` : p.parte, tempo, compassos: p.compassos!,
      ...(p.observacao ? { observacao: p.observacao } : {}) };
  }));
  const tempos = feitos * porCompasso;
  if (tempos / bpm > MINUTOS_MAX) return nada(`Pelo mapa, a música passaria de ${MINUTOS_MAX} minutos. Confira os compassos de cada parte.`);
  const base = { id: 'musica-inteira', bpm, compasso: aceito.data, tempos, partes };
  if (instrumento === 'voz') {
    return { avisos: ['No canto, o app confere se a voz fica no tom. Ele não conhece a melodia. Se a música muda de tom no caminho, a nota dessa parte não vale.'],
      musicaInteira: { ...base, tipo: 'musica-canto', tom: tom!, tonica: tonicaParaVoz(lido!.tonica),
        escala: ESCALAS[lido!.menor ? 'menor' : 'maior'].map((i) => (lido!.tonica + i) % 12),
        instrucao: 'Cante a música do começo ao fim, seguindo o mapa. Conta cada nota segurada dentro do tom.' } };
  }
  const golpes = instrumento === 'bateria' ? levadaDe(aceito.data, bpm, feitos).golpes
    : Array.from({ length: feitos }, (_, i) => ({ tempo: i * porCompasso }));
  return { avisos: [], musicaInteira: { ...base, tipo: 'musica', golpes,
    instrucao: instrumento === 'bateria' ? 'Siga o mapa do começo ao fim. Conta a levada; virada não desconta.'
      : 'Siga o mapa com a sua cifra. Conta quem marca o tempo 1 de cada compasso; o resto é por sua conta.' } };
}

/** As três notas entre o Sol 55 e o Fá sustenido 66: assim a mão quase não anda de um acorde para o outro. */
function noTeclado({ nome, raiz, menor }: Acorde) {
  const notas = [0, menor ? 3 : 4, 7].map((i) => 55 + ((raiz + i - 55) % 12 + 12) % 12).sort((a, b) => a - b);
  return { nome, notas };
}

/** A fundamental mais grave nas duas cordas grossas do baixo. */
function noBaixo(raiz: number) {
  const casa = (raiz - 4 + 12) % 12;
  return casa < 5 ? { corda: 4, casa } : { corda: 3, casa: casa - 5 };
}

function canto(tom: string, tonica: number, menor: boolean): Exercicio[] {
  const base = tonicaParaVoz(tonica); // a quinta fica no máximo em 62
  const [um, dois, tres, quatro, cinco] = [0, 2, menor ? 3 : 4, 5, 7].map((i) => base + i) as [number, number, number, number, number];
  const melodia = [um, dois, tres, dois, um];
  return [
    { id: 'acorde', tipo: 'cantar', instrucao: `Cante as notas do acorde de ${tom}, o tom da música.`, notas: [um, tres, cinco, tres, um], toleranciaCents: 45, segundosPorNota: 1.2 },
    { id: 'frase', tipo: 'cantar', instrucao: `Ouça a frase em ${tom} e repita.`, notas: [cinco, quatro, tres, dois, um], toleranciaCents: 50, segundosPorNota: 1, referencia: 'frase' },
    { id: 'segunda-voz', tipo: 'cantar', instrucao: 'Segunda voz: cante uma terça acima da melodia.', notas: [tres, quatro, cinco, quatro, tres], melodia, toleranciaCents: 50, segundosPorNota: 1.2 },
  ];
}
