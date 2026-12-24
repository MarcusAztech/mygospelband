import { tr } from '@/lib/idioma';
import { DESTAQUES } from '../cor';

/**
 * Cor de cada ministério no mapa e no palco: a escolhida no cadastro ou, se não tiver,
 * uma das cores do app que nenhum outro ministério escolheu (sempre a mesma pela ordem).
 */
export function coresDosMinisterios(lista: { id: string; cor: string | null }[]): Map<string, string> {
  const usadas = new Set(lista.flatMap((m) => (m.cor ? [m.cor] : [])));
  const livres = DESTAQUES.map((d) => d.cor as string).filter((c) => !usadas.has(c));
  const sobra = livres.length ? livres : DESTAQUES.map((d) => d.cor as string);
  let n = 0;
  return new Map(lista.map((m) => [m.id, m.cor ?? sobra[n++ % sobra.length]!]));
}

export const NOMES_NIVEL = { iniciante: tr('Iniciante'), intermediario: tr('Intermediário'), avancado: tr('Avançado'), misto: tr('Misto') } as const;
export const DIAS = [tr('Domingo'), tr('Segunda'), tr('Terça'), tr('Quarta'), tr('Quinta'), tr('Sexta'), tr('Sábado')] as const;
export const DIAS_CURTOS = [tr('Dom'), tr('Seg'), tr('Ter'), tr('Qua'), tr('Qui'), tr('Sex'), tr('Sáb')] as const;
export const TIPOS_BANDA = ['Banda completa', 'Acústico', 'Coral', 'Voz e violão', 'Louvor infantil', 'Jovens', 'Orquestra'] as const;

/** Nome do instrumento (como no enum da API) para a função usada na escala e nos ícones. */
export const FUNCAO_DO_INSTRUMENTO = {
  teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro',
} as const;
export type InstrumentoApi = keyof typeof FUNCAO_DO_INSTRUMENTO;
export const INSTRUMENTOS = Object.keys(FUNCAO_DO_INSTRUMENTO) as InstrumentoApi[];
export const INSTRUMENTO_DA_FUNCAO: Record<string, InstrumentoApi> = Object.fromEntries(
  Object.entries(FUNCAO_DO_INSTRUMENTO).map(([k, v]) => [v, k as InstrumentoApi])) as Record<string, InstrumentoApi>;
