import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { versaoPrincipal } from './dados';

export type Andamento = 'lentas' | 'medias' | 'animadas';

/** Limites em batidas por minuto, os mesmos do aviso de músicas seguidas no repertório. */
const LENTA = 80;
const RAPIDA = 110;

const ORDEM: Andamento[] = ['lentas', 'medias', 'animadas'];
export const ROTULO_ANDAMENTO: Record<Andamento, string> = { lentas: tr('Lentas'), medias: tr('Médias'), animadas: tr('Animadas') };

export const andamentoDoBpm = (bpm: number | null | undefined): Andamento | null =>
  !bpm ? null : bpm <= LENTA ? 'lentas' : bpm >= RAPIDA ? 'animadas' : 'medias';

/** Pela versão principal; sem ela, pelo andamento original. Nulo quando ninguém informou. */
export const andamentoDaMusica = (m: Musica): Andamento | null => andamentoDoBpm(versaoPrincipal(m)?.bpm ?? m.bpm);

/** As opções do filtro. Se todas as músicas andam igual, não há o que separar. */
export function opcoesDeAndamento(lista: Musica[]): { valor: Andamento; rotulo: string }[] {
  const ha = new Set(lista.map(andamentoDaMusica));
  const opcoes = ORDEM.filter((a) => ha.has(a));
  return opcoes.length > 1 ? opcoes.map((a) => ({ valor: a, rotulo: ROTULO_ANDAMENTO[a] })) : [];
}
