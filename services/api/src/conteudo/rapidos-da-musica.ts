import type { InstrumentoEnsino, PraticaLivre } from '@mgb/contratos';
import { montarDedilhado } from './dedilhado.js';
import { musicaEmGraus } from './graus.js';
import { montarInversoes } from './inversoes.js';
import { montarLigacoes } from './ligar-acordes.js';
import { acordesNoTom, lerTom } from './treino.js';

interface Musica { titulo: string; tom: string | null; compasso: string | null; letra: { conteudo: string | null; tom: string | null } | null }

/** Os treinos rápidos do instrumento que sabem começar por esta música. Monta cada um de verdade: se ela não entra, não oferece. */
export function rapidosDaMusica(instrumento: InstrumentoEnsino, { titulo, tom, compasso, letra }: Musica): PraticaLivre[] {
  if (!tom) return [];
  if (instrumento === 'voz') return [...(letra && musicaEmGraus(titulo, tom, letra, tom) ? ['vozes' as const] : []), ...(lerTom(tom) ? ['numeros' as const] : [])];
  const acordes = letra && acordesNoTom(letra, tom);
  if (!acordes?.length) return [];
  const entra = ({ sequencias }: { sequencias: { musica: string | null }[] }) => sequencias[0]?.musica === titulo;
  switch (instrumento) {
    case 'violao': case 'guitarra': return entra(montarDedilhado([{ titulo, compasso, acordes }])) ? ['dedilhado'] : [];
    case 'teclado': return entra(montarInversoes([{ titulo, acordes }])) ? ['inversoes'] : [];
    case 'baixo': return entra(montarLigacoes([{ titulo, tom, acordes }])) ? ['ligar'] : [];
    default: return [];
  }
}
