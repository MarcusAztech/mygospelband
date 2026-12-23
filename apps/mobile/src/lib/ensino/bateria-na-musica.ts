import { compassoDaBatida, pulsosDoCompasso } from '@mgb/contratos';
import { lerAcorde } from '../musicas/acorde';
import type { MusicaInteira } from './acordes-da-musica';
import { duracaoProvavel } from './banda';
import type { SomDaBatida } from './batidas';
import { porCompassos } from './compassos-escritos';
import { limitarBpm } from './ferramentas';
import { acordesDoCompasso, type CompassoDaBanda, juntarNoCompasso, type ParteDaBanda, sonsDoCompasso, TEMPOS, entradasDosAcordes } from './improviso';
import { mudarTomDaSequencia } from './sequencia';
import { nomeDaParte } from './trecho';
import { lerDesenho, type TamanhoDaVirada, type Virada, viradasDe } from './viradas';

/** A bateria da música inteira: a levada de cada parte e a virada que leva à próxima. Sem som nem tela. */

export type JeitoDaParte = 'calma' | 'comum' | 'cheia';
export const JEITOS_DA_PARTE: JeitoDaParte[] = ['calma', 'comum', 'cheia'];
/** `auto` escolhe pelo caminho da música. */
export type ViradaDaParte = 'auto' | 'sem' | TamanhoDaVirada;
export const VIRADAS_DA_PARTE: ViradaDaParte[] = ['auto', 'sem', 'curta', 'media', 'inteira'];
export interface ParteDaBateria { nome: string; compassos: number; jeito: JeitoDaParte; virada: ViradaDaParte; /** Um texto por compasso, repetindo; "G_D" divide o compasso. */ acordes: string[]; /** A da gravação, no lugar da pronta. Ver `escreverLevada`. */ levada?: string }

const ACORDES_COMUNS = ['G', 'D', 'Em', 'C'];
export const MAIS_COMPASSOS = 32;
export const MAIS_PARTES = 24;

/** Refrão pede mais e estrofe pede menos; "pré-refrão" ainda está subindo. */
export function jeitoDaParte(nome: string): JeitoDaParte {
  if (/^pr[ée]/i.test(nome)) return 'comum';
  if (/refr[ãa]o|coro/i.test(nome)) return 'cheia';
  return /verso|estrofe|ponte/i.test(nome) ? 'calma' : 'comum';
}

export const novaParte = (nome: string, compassos = 8): ParteDaBateria => ({ nome, compassos, jeito: jeitoDaParte(nome), virada: 'auto', acordes: ACORDES_COMUNS });

/** Parte que a música já tem volta igual à última do mesmo nome; a virada depende de quem vem depois. */
export function porParte(partes: ParteDaBateria[], depoisDe: number, nome: string): ParteDaBateria[] {
  const ja = partes.findLast((p) => p.nome === nome);
  const nova = ja ? { ...ja, virada: 'auto' as const } : novaParte(nome, /^(verso|refrão|ponte)$/i.test(nome) ? 8 : 4);
  return partes.toSpliced(depoisDe + 1, 0, nova);
}

/** Os acordes de um verso valem para os versos que estavam iguais a ele. */
export function porAcordes(partes: ParteDaBateria[], qual: number, acordes: string[]): ParteDaBateria[] {
  const antes = partes[qual]!;
  const igual = (p: ParteDaBateria) => p.nome === antes.nome && p.acordes.join(' ') === antes.acordes.join(' ');
  return partes.map((p) => (igual(p) ? { ...p, acordes } : p));
}

/** Tudo de uma vez, para as partes não misturarem # com b. `desde` muda só daquela parte até o fim. */
export function mudarTomDasPartes(partes: ParteDaBateria[], semitons: number, desde = 0): ParteDaBateria[] {
  const escrita = partes.slice(desde).map((p) => p.acordes.map((c) => acordesDoCompasso(c).join(' _ ')).join(' ')).join('|');
  const linhas = mudarTomDaSequencia(escrita, semitons).split('|');
  return partes.map((p, i) => (i < desde ? p : { ...p, acordes: juntarNoCompasso(linhas[i - desde]!.split(' _ ')).split(' ') }));
}

export const NOMES_DAS_PARTES = ['Introdução', 'Verso', 'Pré-refrão', 'Refrão', 'Ponte', 'Final'];
export const PARTES_COMUNS = [novaParte('Introdução', 4), novaParte('Verso'), novaParte('Refrão'), novaParte('Verso'), novaParte('Refrão'), novaParte('Final', 4)];

const LEVADAS: Record<CompassoDaBanda, Record<JeitoDaParte, string>> = {
  '4/4': { calma: 'HB . H . H . H .', comum: 'HB H HC H HB H HC H', cheia: 'PB . PC . PB . PC .' },
  '3/4': { calma: 'HB . H . H .', comum: 'HB . HC . HC .', cheia: 'PB . PC . PC .' },
  '6/8': { calma: 'HB . . H . .', comum: 'HB H H HC H H', cheia: 'PB . . PC . B' },
};
const POR_TEMPO: Record<CompassoDaBanda, number> = { '4/4': 2, '3/4': 2, '6/8': 3 };
export type GolpeDaBateria = Virada['golpes'][number];
const levadaPronta = (jeito: JeitoDaParte, compasso: CompassoDaBanda): GolpeDaBateria[] => lerDesenho(LEVADAS[compasso][jeito], POR_TEMPO[compasso]);

/** Cada peça vale um número; a soma do que bate junto é o algarismo do passo. */
const VALE = { bumbo: 1, caixa: 2, chimbal: 4, prato: 8 } as const;
const PECAS = Object.keys(VALE) as (keyof typeof VALE)[];
const POR_TEMPO_NA_LEVADA = 4;
/** Um algarismo por semicolcheia, para caber no endereço: "5040604050406040". */
export const escreverLevada = (golpes: readonly { tempo: number; peca?: GolpeDaBateria['peca'] }[], tempos: number): string => Array.from({ length: tempos * POR_TEMPO_NA_LEVADA }, (_, passo) =>
  PECAS.reduce((s, peca) => s + (golpes.some((g) => g.peca === peca && Math.round(g.tempo * POR_TEMPO_NA_LEVADA) === passo) ? VALE[peca] : 0), 0).toString(16)).join('');
const lerLevada = (texto: string): GolpeDaBateria[] => [...texto].flatMap((c, passo) => PECAS.filter((peca) => parseInt(c, 16) & VALE[peca]).map((peca) => ({ tempo: passo / POR_TEMPO_NA_LEVADA, peca })));
/** A levada da parte neste compasso: a da gravação, se couber nele, ou a pronta. */
export const usaAGravacao = (p: Pick<ParteDaBateria, 'levada'>, compasso: CompassoDaBanda) => compasso !== '6/8' && p.levada?.length === TEMPOS[compasso] * POR_TEMPO_NA_LEVADA;
export const golpesDaParte = (p: Pick<ParteDaBateria, 'levada' | 'jeito'>, compasso: CompassoDaBanda): GolpeDaBateria[] => (usaAGravacao(p, compasso) ? lerLevada(p.levada!) : levadaPronta(p.jeito, compasso));

const FORCA: Record<JeitoDaParte, number> = { calma: 0, comum: 1, cheia: 2 };
/** Curta quando a música não cresce. A maior fica guardada para a última vez que ela sobe até a parte mais cheia. */
function tamanhoPeloCaminho(partes: ParteDaBateria[], i: number): TamanhoDaVirada {
  const cresce = (de: number) => de + 1 < partes.length && FORCA[partes[de + 1]!.jeito] > FORCA[partes[de]!.jeito];
  if (!cresce(i)) return 'curta';
  const ateCheia = partes.flatMap((p, k) => (k && p.jeito === 'cheia' && cresce(k - 1) ? [k - 1] : []));
  return ateCheia.length > 1 && ateCheia.at(-1) === i ? 'inteira' : 'media';
}

/** A primeira do tamanho certo que funciona no andamento. Nula na última parte, quando a pessoa não quer ou quando nenhuma serve. */
export function viradaEscolhida(partes: ParteDaBateria[], i: number, compasso: CompassoDaBanda, bpm: number): Virada | null {
  const parte = partes[i]!;
  if (i === partes.length - 1 || parte.virada === 'sem') return null;
  const tamanho = parte.virada === 'auto' ? tamanhoPeloCaminho(partes, i) : parte.virada;
  return viradasDe(compasso, tamanho).find((v) => v.golpes.length && v.bpmDe <= bpm && v.bpmAte >= bpm) ?? null;
}

const FOLGA = 0.01;
/** O compasso da virada: a levada anda até ela começar. */
export const compassoDaVirada = (p: Pick<ParteDaBateria, 'levada' | 'jeito'>, v: Virada): GolpeDaBateria[] => [...golpesDaParte(p, v.compasso).filter((g) => g.tempo < v.de - FOLGA), ...v.golpes];

export const totalDeCompassos = (partes: ParteDaBateria[]) => partes.reduce((s, p) => s + p.compassos, 0);

export interface CompassoDoRoteiro { parte: number; noCompasso: number; /** Contando este. */ faltam: number; naVirada: boolean; golpes: GolpeDaBateria[] }

/** O que a bateria faz no compasso `n`, contado do começo. Depois do último, a música recomeça. */
export function compassoDoRoteiro(partes: ParteDaBateria[], n: number, compasso: CompassoDaBanda, bpm: number): CompassoDoRoteiro {
  let resta = n % totalDeCompassos(partes);
  let i = 0;
  while (resta >= partes[i]!.compassos) resta -= partes[i++]!.compassos;
  const { compassos } = partes[i]!;
  const virada = resta === compassos - 1 ? viradaEscolhida(partes, i, compasso, bpm) : null;
  const golpes = virada ? compassoDaVirada(partes[i]!, virada) : golpesDaParte(partes[i]!, compasso);
  // O prato no 1 diz para a igreja que a parte mudou.
  return { parte: i, noCompasso: resta, faltam: compassos - resta, naVirada: !!virada, golpes: resta === 0 ? golpes.map((g) => (g.tempo === 0 && g.peca === 'chimbal' ? { ...g, peca: 'prato' } : g)) : golpes };
}

/** O acorde que soa no compasso `n`, no tempo `tempo`, e o próximo diferente dele. A música recomeça no fim. */
export function acordeNoRoteiro(partes: ParteDaBateria[], n: number, tempo: number, compasso: CompassoDaBanda): { agora: string; depois: string | null } {
  const escritos = partes.flatMap((p) => Array.from({ length: p.compassos }, (_, c) => acordesDoCompasso(p.acordes[c % p.acordes.length]!)));
  const c = n % escritos.length;
  const aqui = entradasDosAcordes(escritos[c]!.length, TEMPOS[compasso]).findLastIndex((e) => e <= tempo + 0.01);
  const daqui = [...escritos[c]!.slice(aqui), ...escritos.slice(c + 1).flat(), ...escritos.slice(0, c + 1).flat()];
  return { agora: daqui[0]!, depois: daqui.find((a) => a !== daqui[0]) ?? null };
}

const VOLUME = { bumbo: 0.7, caixa: 0.6, chimbal: 0.3, prato: 0.4 } as const;
const DA_BANDA = { calma: 'calma', comum: 'comum', cheia: 'comum' } as const;

/** A banda sem a parte `fora`. Sem a bateria, fica a marca de cada tempo. */
export function sonsDoRoteiro(partes: ParteDaBateria[], n: number, compasso: CompassoDaBanda, bpm: number, fora: ParteDaBanda | null): SomDaBatida[] {
  const tempo = 60 / bpm;
  const c = compassoDoRoteiro(partes, n, compasso, bpm);
  const { acordes, jeito } = partes[c.parte]!;
  const marcas = Array.from({ length: TEMPOS[compasso] }, (_, t): GolpeDaBateria => ({ tempo: t, peca: 'chimbal' }));
  // A bateria daqui é a do roteiro: da banda vêm só o baixo e os acordes.
  const daBanda = sonsDoCompasso(acordes[c.noCompasso % acordes.length]!, bpm, compasso, fora, DA_BANDA[jeito]).filter((s) => !('peca' in s));
  return [
    ...daBanda,
    ...(fora === 'bateria' ? marcas : c.golpes).map(({ tempo: t, peca }): SomDaBatida => ({ peca, em: t * tempo, volume: VOLUME[peca as keyof typeof VOLUME] ?? VOLUME.caixa })),
  ];
}

/** Para o endereço da tela e para guardar no aparelho. */
export const escreverPartes = (partes: ParteDaBateria[]) => partes.map((p) => [p.nome.replace(/[~|]/g, ' '), p.compassos, p.jeito, p.virada, p.acordes.join(' '), ...(p.levada ? [p.levada] : [])].join('~')).join('|');

export function lerPartes(texto: string | undefined): ParteDaBateria[] {
  return (texto ?? '').split('|').flatMap((linha) => {
    const [nome = '', compassos, jeito, virada, acordes = '', levada = ''] = linha.split('~');
    if (!nome.trim()) return [];
    const comum = novaParte(nome.trim(), Math.min(MAIS_COMPASSOS, Math.max(1, Math.round(Number(compassos)) || 8)));
    const lidos = acordes.split(' ').filter((c) => c && acordesDoCompasso(c).every(lerAcorde));
    return [{ ...comum, jeito: JEITOS_DA_PARTE.find((j) => j === jeito) ?? comum.jeito, virada: VIRADAS_DA_PARTE.find((v) => v === virada) ?? 'auto', acordes: lidos.length ? lidos : comum.acordes, ...(/^([0-9a-f]{12}|[0-9a-f]{16})$/.test(levada) && /[^0]/.test(levada) && { levada }) }];
  }).slice(0, MAIS_PARTES);
}

export interface MusicaMontada { partes: ParteDaBateria[]; bpm: number; compasso: CompassoDaBanda }
export const BPM_COMUM = 70;
export const compassoValido = (c: unknown): CompassoDaBanda => (c === '3/4' || c === '6/8' ? c : '4/4');

export const escreverMusica = ({ partes, bpm, compasso }: MusicaMontada) => JSON.stringify({ partes: escreverPartes(partes), bpm, compasso });

/** O que ficou guardado no aparelho, ou nulo. */
export function lerMusica(texto: string | null): MusicaMontada | null {
  let lido: { partes?: unknown; bpm?: unknown; compasso?: unknown } | null;
  try { lido = JSON.parse(texto ?? 'null'); } catch { lido = { partes: texto }; }
  const partes = lerPartes(typeof lido?.partes === 'string' ? lido.partes : '');
  return partes.length && !texto!.startsWith('[') ? { partes, bpm: limitarBpm(Number(lido!.bpm) || BPM_COMUM), compasso: compassoValido(lido!.compasso) } : null;
}

/** Quem recebe abre a mesma música e tira da banda a sua parte. */
export const linkDaMusica = (base: string, { partes, bpm, compasso }: MusicaMontada) => `${base}/musica-em-partes?partes=${encodeURIComponent(escreverPartes(partes))}&bpm=${bpm}&compasso=${encodeURIComponent(compasso)}`;

/** As partes da música do culto, na ordem do mapa. Vazio em compasso que a banda não toca. */
export function partesDaMusica(musica: MusicaInteira): ParteDaBateria[] {
  const compasso = compassoDaBatida(musica.compasso);
  if (!compasso) return [];
  // Um compasso de 12/8 são dois de 6/8.
  const vezes = pulsosDoCompasso(musica.compasso) / TEMPOS[compasso];
  return musica.partes.slice(0, MAIS_PARTES).map(({ nome, compassos, acordes }) => {
    const parte = novaParte(nomeDaParte(nome), Math.min(MAIS_COMPASSOS, Math.max(1, Math.round(compassos * vezes))));
    const lidos = (acordes ?? []).filter(lerAcorde);
    if (!lidos.length) return parte;
    const cada = duracaoProvavel(acordes!.length, compassos, musica.compasso) * vezes;
    return { ...parte, acordes: porCompassos(lidos, cada, parte.compassos) };
  });
}
