import { acordesPorParte, type Batida, CompassoExercicio, transporAcorde, type Exercicio, type InstrumentoEnsino, type ParteMapa, type Treino } from '@mgb/contratos';
import { repetirBatida } from './batidas.js';
import { levada } from './bateria.js';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO, formaDe, golpesDeMao } from './cordas.js';

/*
 * Treino de uma música do culto. Os acordes vêm da cifra que a igreja salvou, no tom do culto. Sem ela,
 * são os quatro mais comuns do tom, e a pessoa confere a cifra no link da versão. A letra nunca entra.
 */

type Escolhida = Batida & { combinada?: boolean };
/** `batida`: a que a pessoa escolheu na biblioteca ou a `combinada` na igreja, já conferida; sem ela, a comum do compasso. */
type Dados = Pick<Treino, 'tom' | 'bpm' | 'compasso'> & { batida?: Escolhida | null };

const SUSTENIDOS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BEMOIS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Tons sem acidente no nome que usam bemóis. */
const COM_BEMOL = ['F', 'Dm', 'Gm', 'Cm', 'Fm'];

/** I, V, vi e IV no tom maior; i, VI, III e VII no menor (semitons a partir da tônica). */
export const GRAUS = {
  maior: [[0, ''], [7, ''], [9, 'm'], [5, '']],
  menor: [[0, 'm'], [8, ''], [3, ''], [10, '']],
} as const;

export interface Acorde { nome: string; raiz: number; menor: boolean }

export function lerTom(tom: string): { tonica: number; menor: boolean; nomes: string[] } | null {
  const m = /^([A-G][#b]?)(m?)$/.exec(tom);
  if (!m) return null;
  const nomes = m[1]!.includes('b') || COM_BEMOL.includes(tom) ? BEMOIS : SUSTENIDOS;
  const tonica = nomes.indexOf(m[1]!);
  return tonica < 0 ? null : { tonica, menor: m[2] === 'm', nomes };
}

export type PartesDaCifra = ReturnType<typeof acordesPorParte>;

/** Acordes de cada parte da cifra, no tom do culto. Nulo se falta cifra ou não dá para saber de quantos semitons ela muda. */
export function partesNoTom(letra: { conteudo: string | null; tom: string | null }, tom: string): PartesDaCifra | null {
  const de = letra.tom ? lerTom(letra.tom) : null;
  const para = lerTom(tom);
  if (!letra.conteudo || !de || !para || de.menor !== para.menor) return null;
  const semitons = (para.tonica - de.tonica + 12) % 12;
  return acordesPorParte(letra.conteudo).map((p) => ({ ...p, acordes: p.acordes.map((a) => transporAcorde(a, semitons, tom)) }));
}

export const acordesNoTom = (...args: Parameters<typeof partesNoTom>) => partesNoTom(...args)?.flatMap((p) => p.acordes) ?? null;

/** "Refrão 2x:" e "REFRAO" são a mesma parte. O número do verso fica separado. */
function lerNomeDaParte(nome: string) {
  const limpo = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\(?\b(\d+\s*x|x\s*\d+)\b\)?/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const m = /^(.*?)\s*(\d+)?$/.exec(limpo)!;
  return { base: m[1]!, numero: m[2] ?? null };
}

/** Acordes da cifra para a parte do mapa; `vez` conta quantas vezes a mesma parte já apareceu. Na dúvida, nenhum. */
function acordesDaParte(cifra: PartesDaCifra, parte: string, vez: number): string[] | undefined {
  const alvo = lerNomeDaParte(parte);
  const secoes = cifra.flatMap((s) => (s.parte ? [{ ...lerNomeDaParte(s.parte), acordes: s.acordes }] : [])).filter((s) => s.base === alvo.base);
  const servem = alvo.numero === null ? secoes : [secoes.filter((s) => s.numero === alvo.numero), secoes.filter((s) => s.numero === null)].find((l) => l.length);
  return (servem?.[vez] ?? servem?.at(-1))?.acordes.filter((a, i, todos) => a !== todos[i - 1]);
}

const ACORDES_MAX = 6;
const NATURAIS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const classeDe = (nota: string) => (NATURAIS[nota[0]!]! + (nota[1] === '#' ? 1 : nota[1] === 'b' ? 11 : 0)) % 12;
/** Suspenso, diminuto, aumentado e quinta sozinha não têm forma simples maior ou menor. */
const SEM_FORMA_SIMPLES = /sus|dim|aug|[º°ø+4]|[b#]5|^5/;

/** O acorde em forma simples, maior ou menor. Nulo se ele não tem uma. No baixo, só a nota de baixo. */
export function simplificar(texto: string, instrumento: InstrumentoEnsino): Acorde | null {
  const m = /^\(?([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?/.exec(texto);
  if (!m) return null;
  const [, fundamental, tipo, baixo] = m as unknown as [string, string, string, string | undefined];
  if (instrumento !== 'baixo' && SEM_FORMA_SIMPLES.test(tipo)) return null;
  const menor = instrumento !== 'baixo' && /^(m(?!aj)|-)/.test(tipo);
  const nota = instrumento === 'baixo' ? baixo ?? fundamental : fundamental;
  return { nome: nota + (menor ? 'm' : ''), raiz: classeDe(nota), menor };
}

/** O acorde em forma simples e como estava escrito. */
export interface AcordeDaCifra extends Acorde { texto: string }

/** O maior trecho seguido com forma simples, sem repetir acorde. Juntar o que está dos dois lados de outro acorde ensinaria uma troca que a música não tem. Nulo se não há troca. */
export function trechoSimples(cifra: string[], instrumento: InstrumentoEnsino): AcordeDaCifra[] | null {
  const partes: AcordeDaCifra[][] = [[]];
  for (const texto of cifra) {
    const acorde = simplificar(texto, instrumento);
    if (!acorde) partes.push([]);
    else if (partes.at(-1)!.at(-1)?.nome !== acorde.nome) partes.at(-1)!.push({ ...acorde, texto });
  }
  const maior = partes.reduce((a, b) => (b.length > a.length ? b : a));
  return maior.length < 2 ? null : maior;
}

/** Os acordes mais tocados da cifra, em forma simples, na ordem em que aparecem. No baixo, a nota de baixo de cada um. */
export function daCifra(cifra: string[], instrumento: InstrumentoEnsino): Acorde[] {
  const vistos = new Map<string, Acorde & { vezes: number }>();
  for (const texto of cifra) {
    const acorde = simplificar(texto, instrumento);
    if (!acorde) continue;
    const visto = vistos.get(acorde.nome);
    if (visto) visto.vezes++;
    else vistos.set(acorde.nome, { ...acorde, vezes: 1 });
  }
  const todos = [...vistos.values()];
  const ficam = new Set([...todos].sort((a, b) => b.vezes - a.vezes).slice(0, ACORDES_MAX));
  return todos.filter((a) => ficam.has(a)).map(({ nome, raiz, menor }) => ({ nome, raiz, menor }));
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

export function montarTreino(instrumento: InstrumentoEnsino, { tom, bpm, compasso, cifra, batida }: Dados & { cifra?: string[] | null }): Pick<Treino, 'avisos' | 'exercicios'> {
  const avisos: string[] = [];
  const exercicios: Exercicio[] = [];

  const lido = tom ? lerTom(tom) : null;
  const salvos = lido && cifra ? daCifra(cifra, instrumento) : [];
  const temCifra = salvos.length > 1;
  const acordes: Acorde[] = temCifra ? salvos : lido
    ? GRAUS[lido.menor ? 'menor' : 'maior'].map(([semitons, m]) => {
      const raiz = (lido.tonica + semitons) % 12;
      return { nome: lido.nomes[raiz]! + m, raiz, menor: m === 'm' };
    })
    : [];
  const nomes = acordes.map((a) => a.nome).join(', ');

  if (instrumento !== 'bateria') {
    if (!lido) avisos.push('A música está sem tom. Peça para a liderança preencher.');
    else if (temCifra && instrumento === 'baixo') avisos.push('As notas saíram da cifra da igreja. Onde há inversão, como G/B, vale a nota depois da barra.');
    else if (temCifra && instrumento !== 'voz') avisos.push('Os acordes saíram da cifra da igreja. Os que têm enfeite, como Bm7, estão na forma simples.');
    else if (instrumento !== 'voz') avisos.push(`${nomes} são os acordes mais comuns do tom, não são a cifra da música. A cifra está nos links da versão.`);
  }

  if (lido && instrumento === 'teclado') {
    exercicios.push({ id: 'acordes', tipo: 'progressao', instrucao: `Os acordes ${temCifra ? 'da música' : 'do tom'}, sem pressa: ${nomes}.`, acordes: acordes.map(noTeclado) });
  }
  if (lido && (instrumento === 'violao' || instrumento === 'guitarra')) {
    exercicios.push({ id: 'acordes', tipo: 'cifras', instrucao: `Os acordes ${temCifra ? 'da música' : 'do tom'}, sem pressa: ${nomes}.`, afinacao: AFINACAO_VIOLAO,
      acordes: acordes.map((a) => ({ nome: a.nome, casas: formaDe(a.nome, a.raiz, a.menor) })) });
  }
  if (lido && instrumento === 'baixo') {
    exercicios.push({ id: 'fundamentais', tipo: 'cordas', instrucao: `${temCifra ? 'As notas do baixo na cifra' : 'As fundamentais dos acordes do tom'}: ${acordes.map((a) => a.nome.replace('m', '')).join(', ')}.`,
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
  if (lento < bpm) exercicios.push(noTempo(instrumento, 'devagar', lento, aceito.data, acordes, batida));
  exercicios.push(noTempo(instrumento, 'no-andamento', bpm, aceito.data, acordes, batida));
  return { avisos, exercicios };
}

function noTempo(instrumento: Exclude<InstrumentoEnsino, 'voz'>, id: string, bpm: number, compasso: CompassoExercicio, acordes: Acorde[],
  batida?: Escolhida | null): Exercicio {
  const c = COMPASSOS[compasso];
  const andamento = id === 'devagar' ? `Devagar, a ${bpm} BPM` : `No andamento da música, ${bpm} BPM`;
  const base = { id, bpm, compasso };
  if (instrumento === 'teclado') {
    return { ...base, tipo: 'acompanhar', instrucao: `${andamento}: um acorde por compasso.`, tempos: c.tempos * acordes.length,
      acordes: acordes.map((a, i) => ({ ...noTeclado(a), tempo: i * c.tempos })) };
  }
  if (batida) {
    // Desenho com virada dura quatro compassos de 4/4: no 2/4 o exercício cresce para ela caber.
    const tempos = Math.ceil((c.tempos * VEZES) / batida.tempos) * batida.tempos;
    const golpes = repetirBatida(batida, tempos);
    const escolhida = { ...base, instrucao: `${andamento}: ${batida.nome}, a ${instrumento === 'bateria' ? 'levada' : 'batida'} ${batida.combinada ? 'combinada com a banda' : 'que você escolheu'}.`, tempos };
    return instrumento === 'bateria' ? { ...escolhida, tipo: 'levada', golpes: soPecas(golpes) }
      : { ...escolhida, tipo: 'batida', golpes: golpes.map(({ tempo, sentido }) => ({ tempo, sentido })) };
  }
  const soTempos = bpm > BPM_RAPIDO;
  if (instrumento === 'bateria') {
    return { ...base, tipo: 'levada', instrucao: `${andamento}: a levada do ${compasso}.`, ...levadaDe(compasso, bpm, VEZES) };
  }
  if (instrumento === 'baixo') {
    return { ...base, tipo: 'batida', instrucao: `${andamento}: uma nota por tempo, na fundamental que quiser.`,
      ...golpesDeMao('B'.padEnd(c.porTempo, '.').repeat(c.tempos), VEZES, c.porTempo) };
  }
  const comum = [...c.batida].map((l, i) => (soTempos ? (i % c.porTempo ? '.' : 'B') : l)).join('');
  return { ...base, tipo: 'batida', instrucao: `${andamento}: a batida do ${compasso}, com o acorde que quiser.`, ...golpesDeMao(comum, VEZES, c.porTempo) };
}

const soPecas = (golpes: Batida['golpes']) => golpes.flatMap(({ tempo, peca }) => (peca ? [{ tempo, peca }] : []));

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

/** A música do começo ao fim, pelo mapa. Conta a batida escolhida ou, sem ela, o tempo 1 de cada compasso; na bateria, a levada; no canto, as notas do tom. */
export function montarMusica(instrumento: InstrumentoEnsino, { tom, bpm, compasso, mapa, cifra, batida }: Dados & { mapa: ParteMapa[]; cifra?: PartesDaCifra | null }): Pick<Treino, 'avisos' | 'musicaInteira'> {
  const nada = (...avisos: string[]) => ({ musicaInteira: null, avisos });
  const aceito = CompassoExercicio.safeParse(compasso ?? '4/4');
  const lido = tom ? lerTom(tom) : null;
  if (!bpm || !aceito.success || (instrumento === 'voz' && !lido)) return nada();
  if (mapa.length === 0) return nada('Com o mapa da música e os compassos de cada parte, o app também passa a música inteira.');
  const sem = [...new Set(mapa.filter((p) => !p.compassos).map((p) => p.parte))];
  if (sem.length) return nada(`Para passar a música inteira, falta dizer no mapa quantos compassos tem: ${sem.join(', ')}.`);

  const { tempos: porCompasso } = COMPASSOS[aceito.data];
  let feitos = 0;
  const comAcordes = cifra && instrumento !== 'bateria' && instrumento !== 'voz';
  const partes = mapa.flatMap((p, i) => {
    const vez = mapa.slice(0, i).filter((q) => q.parte === p.parte).length;
    const acordes = comAcordes ? acordesDaParte(cifra, p.parte, vez) : undefined;
    return Array.from({ length: p.vezes }, (_, v) => {
      const tempo = feitos * porCompasso;
      feitos += p.compassos!;
      return { nome: p.vezes > 1 ? `${p.parte} (${v + 1} de ${p.vezes})` : p.parte, tempo, compassos: p.compassos!,
        ...(p.observacao ? { observacao: p.observacao } : {}), ...(acordes ? { acordes } : {}) };
    });
  });
  const tempos = feitos * porCompasso;
  if (tempos / bpm > MINUTOS_MAX) return nada(`Pelo mapa, a música passaria de ${MINUTOS_MAX} minutos. Confira os compassos de cada parte.`);
  const base = { id: 'musica-inteira', bpm, compasso: aceito.data, tempos, partes };
  if (instrumento === 'voz') {
    return { avisos: ['No canto, o app confere se a voz fica no tom. Ele não conhece a melodia. Se a música muda de tom no caminho, a nota dessa parte não vale.'],
      musicaInteira: { ...base, tipo: 'musica-canto', tom: tom!, tonica: tonicaParaVoz(lido!.tonica),
        escala: ESCALAS[lido!.menor ? 'menor' : 'maior'].map((i) => (lido!.tonica + i) % 12),
        instrucao: 'Cante a música do começo ao fim, seguindo o mapa. Conta cada nota segurada dentro do tom.' } };
  }
  // O desenho recomeça em cada parte, como a banda faz, mesmo quando ele dura mais de um compasso.
  const golpes = batida ? partes.flatMap((p) => repetirBatida(batida, p.compassos * porCompasso).map((g) => ({ ...g, tempo: p.tempo + g.tempo })))
    : instrumento === 'bateria' ? levadaDe(aceito.data, bpm, feitos).golpes
      : Array.from({ length: feitos }, (_, i) => ({ tempo: i * porCompasso }));
  return { avisos: [], musicaInteira: { ...base, tipo: 'musica', golpes,
    instrucao: instrumento === 'bateria' ? `Siga o mapa do começo ao fim${batida ? `, na levada ${batida.nome}` : ''}. Conta a levada; virada não desconta.`
      : batida ? `Siga o mapa com a sua cifra, na batida ${batida.nome}. Conta cada golpe dela; toque a mais não desconta.`
        : 'Siga o mapa com a sua cifra. Conta quem marca o tempo 1 de cada compasso; o resto é por sua conta.' } };
}

/** As três notas entre o Sol 55 e o Fá sustenido 66: assim a mão quase não anda de um acorde para o outro. */
export function noTeclado({ nome, raiz, menor }: Acorde) {
  const notas = [0, menor ? 3 : 4, 7].map((i) => 55 + ((raiz + i - 55) % 12 + 12) % 12).sort((a, b) => a - b);
  return { nome, notas };
}

/** A fundamental mais grave nas duas cordas grossas do baixo. */
export function noBaixo(raiz: number) {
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
