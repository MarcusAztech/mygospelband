import type { InstrumentoEnsino, PraticaLivre } from '@mgb/contratos';
import { trechosDaMusica } from './decorar.js';
import { montarDedilhado } from './dedilhado.js';
import { musicaEmGraus } from './graus.js';
import { escalaDoTom } from './escalas.js';
import { montarInversoes } from './inversoes.js';
import { montarLigacoes } from './ligar-acordes.js';
import { paraBater } from './pulso.js';
import { paresDeAcordes } from './trocas-acordes.js';
import { acordesNoTom, lerTom } from './treino.js';

interface Musica { titulo: string; tom: string | null; compasso: string | null; bpm: number | null; letra: { conteudo: string | null; tom: string | null } | null }

/** Os treinos rápidos do instrumento que sabem começar por esta música. Monta cada um de verdade: se ela não entra, não oferece. */
export function rapidosDaMusica(instrumento: InstrumentoEnsino, { titulo, tom, compasso, bpm, letra }: Musica): PraticaLivre[] {
  const tempo = paraBater({ titulo, bpm, compasso }).length ? ['pulso' as const] : [];
  if (instrumento === 'bateria') return tempo.length ? ['puxar', ...tempo] : [];
  if (!tom) return instrumento === 'voz' ? [] : tempo;
  const emGraus = letra && musicaEmGraus(titulo, tom, letra, tom);
  if (instrumento === 'voz') return [...(emGraus ? ['vozes' as const] : []), ...(lerTom(tom) ? ['numeros' as const] : [])];
  const acordes = letra && acordesNoTom(letra, tom);
  const escalas = escalaDoTom(tom, 'completa', instrumento) ? ['escalas' as const] : [];
  if (!acordes?.length) return [...escalas, ...tempo];
  const entra = ({ sequencias }: { sequencias: { musica: string | null }[] }) => sequencias[0]?.musica === titulo;
  const daMao: Record<typeof instrumento, () => PraticaLivre[]> = {
    violao: () => [...(paresDeAcordes([{ titulo, acordes }])[0]?.musica === titulo ? ['trocas' as const] : []), ...(entra(montarDedilhado([{ titulo, compasso, acordes }])) ? ['dedilhado' as const] : [])],
    guitarra: () => daMao.violao(),
    teclado: () => (entra(montarInversoes([{ titulo, acordes }])) ? ['inversoes'] : []),
    baixo: () => (entra(montarLigacoes([{ titulo, tom, acordes }])) ? ['ligar'] : []),
  };
  return [...daMao[instrumento](), ...(letra && trechosDaMusica(titulo, tom, letra) ? ['decorar' as const] : []), ...escalas, ...(emGraus ? ['graus' as const] : []), ...tempo];
}
