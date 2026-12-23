import { pedacoDaVez, type Andamento, type TelaTelao } from '@mgb/contratos';

/** Que tela do culto mostrar agora, pela faixa guia. Parte sem letra (introdução, solo) mostra o título. Nulo = a música acabou ou não está no culto. */
export function telaDaBanda(telas: TelaTelao[], a: Andamento, agora: number): number | null {
  const daMusica = telas.flatMap((t, i) => (t.musica === a.musica ? [i] : []));
  const letra = daMusica.filter((i) => !telas[i]!.abertura);
  const vez = pedacoDaVez(letra.map((i) => ({ parte: telas[i]!.parte, texto: telas[i]!.linhas.join('\n') })), a, agora);
  if (!vez) return null;
  return (vez.pedaco === null ? undefined : letra[vez.pedaco]) ?? daMusica.find((i) => telas[i]!.abertura) ?? null;
}
