import type { Idioma } from '../idioma';

/*
 * O aparelho costuma ter várias vozes no mesmo idioma, e a primeira da lista quase sempre é a mais
 * robótica. Aqui se escolhe a mais natural.
 */

export interface VozDisponivel {
  id: string; idioma: string; nome: string;
  /** Voz gerada num servidor: soa melhor, mas precisa de internet. */
  daRede: boolean;
  /** O sistema a marca como de qualidade melhor. */
  melhorada: boolean;
}

const SOTAQUES: Record<Idioma, string[]> = { pt: ['pt-br'], es: ['es-us', 'es-419', 'es-mx'], en: ['en-us'] };
const NATURAL = /natural|neural|premium|enhanced|siri|google/i;
/** Vozes de leitor de tela e de brincadeira que vêm no iPhone e no Mac. */
const ROBOTICA = /eloquence|espeak|speech\.synthesis|compact/i;

const codigo = (v: VozDisponivel) => v.idioma.replace('_', '-').toLowerCase();

function pontos(v: VozDisponivel, idioma: Idioma): number {
  const sotaque = SOTAQUES[idioma].includes(codigo(v)) ? 8 : 0;
  const nome = `${v.id} ${v.nome}`;
  return sotaque + (ROBOTICA.test(nome) ? -16 : 0) + (v.melhorada ? 4 : 0) + (NATURAL.test(nome) ? 2 : 0) + (v.daRede ? 1 : 0);
}

/** A melhor voz do idioma; `semRede` deixa de fora as que dependem de internet. */
export function melhorVoz<V extends VozDisponivel>(vozes: V[], idioma: Idioma, semRede = false): V | null {
  return vozes.filter((v) => codigo(v).split('-')[0] === idioma && !(semRede && v.daRede))
    .sort((a, b) => pontos(b, idioma) - pontos(a, idioma))[0] ?? null;
}

/** Uma fala por frase: as vozes da rede no Chrome param sozinhas no meio de um texto longo. */
export const emFrases = (partes: string[]) => partes.flatMap((p) => p.split(/(?<=[.!?])\s+/)).filter((f) => f.trim());
