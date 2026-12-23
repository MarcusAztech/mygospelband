import { AFINACAO_VIOLAO, type Forma, lerAcorde } from './acorde';

/** O caminho contrário de `lerAcorde`: das notas que soam para o nome da cifra. Sem React, para poder testar. */

/** Do mais comum ao mais raro no louvor: no empate, vale o primeiro. */
export const TIPOS_DE_ACORDE = [
  { valor: 'maior', sufixo: '', rotulo: 'Maior' }, { valor: 'm', sufixo: 'm', rotulo: 'm' }, { valor: '7', sufixo: '7', rotulo: '7' },
  { valor: 'm7', sufixo: 'm7', rotulo: 'm7' }, { valor: '7M', sufixo: '7M', rotulo: '7M' }, { valor: '9', sufixo: '9', rotulo: '9' },
  { valor: '4', sufixo: '4', rotulo: '4' }, { valor: '5', sufixo: '5', rotulo: '5' }, { valor: '6', sufixo: '6', rotulo: '6' },
  { valor: 'm7(b5)', sufixo: 'm7(b5)', rotulo: 'm7(b5)' }, { valor: 'º', sufixo: 'º', rotulo: 'º' },
] as const;
export type TipoDeAcorde = (typeof TIPOS_DE_ACORDE)[number]['valor'];
export const RAIZES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const montarNome = (raiz: string, tipo: TipoDeAcorde) => raiz + TIPOS_DE_ACORDE.find((t) => t.valor === tipo)!.sufixo;

/** Os que a tela não oferece para escolher, mas que podem sair das notas. */
const RAROS = ['sus2', '7(4)', '7(9)', 'm7(9)', '7M(9)', 'm6', '+', 'm(b5)', '7(b9)', '7(13)', 'm7(11)', '7(#9)'];
const SUFIXOS = [...TIPOS_DE_ACORDE.map((t) => t.sufixo as string), ...RAROS];
/** Em acorde menor, Sol# e Dó# são mais comuns do que Lá♭ e Ré♭. */
const RAIZES_MENORES = RAIZES.map((r) => (r === 'Ab' ? 'G#' : r));
const LETRAS: Record<string, string> = { Dó: 'C', Ré: 'D', Mi: 'E', Fá: 'F', Sol: 'G', Lá: 'A', Si: 'B' };
const emLetra = (nome: string) => LETRAS[nome.replace(/[#♭]/, '')]! + (nome.endsWith('#') ? '#' : nome.endsWith('♭') ? 'b' : '');

/** Quanto cada licença afasta o nome do que se ouve. O acorde simples com baixo de fora (C/D) é mais comum do que o enriquecido e virado (C9/D). */
const BAIXO_DO_ACORDE = 2, BAIXO_DE_FORA = 1.5, SEM_QUINTA = 3;
const NOMES_NA_TELA = 3;

/** Os nomes possíveis, o mais provável primeiro. Vazio quando as notas não formam um acorde conhecido. */
export function nomesDasNotas(notas: number[]): string[] {
  if (!notas.length) return [];
  const baixo = Math.min(...notas) % 12;
  const classes = [...new Set(notas.map((n) => n % 12))];
  const achados = RAIZES.flatMap((_, raiz) => SUFIXOS.flatMap((sufixo, ordem) => {
    const nome = (sufixo.startsWith('m') || sufixo === 'º' ? RAIZES_MENORES : RAIZES)[raiz]! + sufixo;
    const { intervalos, dispensaveis, nomes } = lerAcorde(nome)!;
    const doAcorde = intervalos.map((i) => (raiz + i) % 12);
    if (!classes.includes(raiz)) return [];
    const deFora = classes.filter((c) => !doAcorde.includes(c));
    if (deFora.some((c) => c !== baixo)) return [];
    // Duas notas só com um baixo estranho podem ser quase qualquer acorde.
    if (deFora.length && classes.length < 4) return [];
    const faltam = intervalos.filter((i) => !classes.includes((raiz + i) % 12));
    if (faltam.some((i) => i !== 7 || !dispensaveis.includes(7))) return [];
    const custo = (deFora.length ? BAIXO_DE_FORA : baixo === raiz ? 0 : BAIXO_DO_ACORDE) + (faltam.length ? SEM_QUINTA : 0);
    const escrito = nomes[baixo];
    return [{ nome: baixo === raiz ? nome : `${nome}/${escrito ? emLetra(escrito) : RAIZES[baixo]}`, custo, ordem }];
  }));
  return achados.sort((a, b) => a.custo - b.custo || a.ordem - b.ordem).slice(0, NOMES_NA_TELA).map((a) => a.nome);
}

interface Dedo { corda: number; casa: number }

/** Cada corda soa uma nota só: o dedo novo tira o que estava nela, e tocar no mesmo lugar solta. */
export function apertar(mao: Dedo[], { corda, casa }: Dedo): Dedo[] {
  const outras = mao.filter((d) => d.corda !== corda);
  return mao.some((d) => d.corda === corda && d.casa === casa) ? outras : [...outras, { corda, casa }];
}

/** A mão marcada como forma de acorde: corda sem marca não se toca. */
export const formaDaMao = (mao: Dedo[]): Forma => AFINACAO_VIOLAO.map((_, i) => mao.find((d) => d.corda === 6 - i)?.casa ?? null);

/** As notas da mão no violão, da mais grave para a mais aguda. */
export const notasDaMao = (mao: Dedo[]) => mao.map((d) => AFINACAO_VIOLAO[6 - d.corda]! + d.casa).sort((a, b) => a - b);
