import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';

export const ORDENS = ['nome', 'tocadas', 'recentes', 'tempo'] as const;
export type Ordem = (typeof ORDENS)[number];
export const NOME_ORDEM: Record<Ordem, string> = {
  nome: tr('de A a Z'), tocadas: tr('mais tocadas em 6 meses'), recentes: tr('tocadas por último'), tempo: tr('há mais tempo sem tocar'),
};

export const proximaOrdem = (o: Ordem): Ordem => ORDENS[(ORDENS.indexOf(o) + 1) % ORDENS.length]!;

/** Nova lista na ordem pedida. "Nome" deixa como veio; quem nunca foi tocada vai para o fim, na ordem em que estava. */
export function ordenarMusicas(lista: Musica[], ordem: Ordem): Musica[] {
  if (ordem === 'nome') return lista;
  const ultima = (m: Musica) => (m.uso?.ultimaVez ? new Date(m.uso.ultimaVez).getTime() : null);
  return [...lista].sort((a, b) => {
    if (ordem === 'tocadas') return (b.uso?.vezesRecentes ?? 0) - (a.uso?.vezesRecentes ?? 0);
    const x = ultima(a);
    const y = ultima(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return ordem === 'recentes' ? y - x : x - y;
  });
}
