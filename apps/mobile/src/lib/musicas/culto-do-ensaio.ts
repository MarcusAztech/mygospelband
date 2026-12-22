import type { Culto, ItemRepertorio } from '@mgb/contratos';

const DIAS = 14;

/** O culto ou evento que este ensaio prepara: o primeiro depois dele, em até duas semanas, com músicas e do mesmo ministério. */
export function cultoDoEnsaio(ensaio: Culto, cultos: Culto[]): Culto | null {
  const inicio = Date.parse(ensaio.data);
  return cultos
    .filter((c) => c.tipo !== 'ensaio' && c.repertorio.length > 0 && Date.parse(c.data) > inicio && Date.parse(c.data) - inicio <= DIAS * 86_400_000
      && (!ensaio.ministerioId || !c.ministerioId || c.ministerioId === ensaio.ministerioId))
    .sort((a, b) => a.data.localeCompare(b.data))[0] ?? null;
}

type Item = { musicaId: string; versaoId: string | null; tom: string };

/** Mesmas músicas, na mesma versão e tom. A ordem não conta: ensaio pode começar pela mais difícil. */
export function mesmasMusicas(lista: Item[], doCulto: ItemRepertorio[]): boolean {
  const chave = (i: Item) => `${i.musicaId}|${i.versaoId ?? ''}|${i.tom}`;
  const a = lista.map(chave).sort();
  const b = doCulto.map((r) => chave({ musicaId: r.musicaId, versaoId: r.versao?.id ?? null, tom: r.tom ?? '' })).sort();
  return a.length === b.length && a.every((x, n) => x === b[n]);
}
