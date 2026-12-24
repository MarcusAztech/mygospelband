import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { nossa } from './dados';

/** Grupos para arrumar a lista da igreja: o que não toca mais vai para as guardadas, e o que voltou a tocar sai de lá. */

const DIA = 86_400_000;

export type Grupo = 'seis' | 'ano' | 'nunca' | 'guardadas';
export const NOME_GRUPO: Record<Grupo, string> = {
  seis: tr('Sem tocar há 6 meses'), ano: tr('Sem tocar há 1 ano'), nunca: tr('Nunca tocadas'), guardadas: tr('Guardadas'),
};
const GRUPOS = Object.keys(NOME_GRUPO) as Grupo[];

/** Marcada para um encontro, pedida pela banda ou em aprendizado: ainda faz parte dos planos. */
const nosPlanos = (m: Musica) => !!m.uso?.proximaVez || !!m.sugestao || m.situacao === 'aprendendo';

function cabe(m: Musica, g: Grupo, agora: Date): boolean {
  if (g === 'guardadas') return m.situacao === 'guardada';
  if (m.situacao === 'guardada' || nosPlanos(m)) return false;
  const ultima = m.uso?.ultimaVez ? Date.parse(m.uso.ultimaVez) : null;
  if (g === 'nunca') return ultima === null && nossa(m);
  return ultima !== null && agora.getTime() - ultima >= (g === 'ano' ? 365 : 182) * DIA;
}

/** Só os grupos com alguma música. A mais esquecida vem primeiro; sem data, de A a Z. */
export function gruposParaArrumar(lista: Musica[], agora: Date): { grupo: Grupo; musicas: Musica[] }[] {
  return GRUPOS.map((grupo) => ({
    grupo,
    musicas: lista.filter((m) => cabe(m, grupo, agora))
      .sort((a, b) => (a.uso?.ultimaVez ?? '').localeCompare(b.uso?.ultimaVez ?? '') || a.titulo.localeCompare(b.titulo, 'pt-BR')),
  })).filter((g) => g.musicas.length > 0);
}
