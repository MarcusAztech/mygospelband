import type { MarcarMomentos, Musica, Tema } from '@mgb/contratos';

/** O que a pessoa mudou e ainda não salvou: momento → música → fica marcada ou não. */
export type Marcas = Partial<Record<Tema, Record<string, boolean>>>;

export const marcada = (m: Musica, tema: Tema, marcas: Marcas): boolean => marcas[tema]?.[m.id] ?? m.temas.includes(tema);

/** Troca a marca. Voltar ao que já estava salvo tira a mudança da conta. */
export function trocar(m: Musica, tema: Tema, marcas: Marcas): Marcas {
  const nova = !marcada(m, tema, marcas);
  const { [m.id]: _antes, ...resto } = marcas[tema] ?? {};
  return { ...marcas, [tema]: nova === m.temas.includes(tema) ? resto : { ...resto, [m.id]: nova } };
}

/** O que mandar para a API. Vazio se nada mudou. */
export function mudancas(marcas: Marcas): MarcarMomentos['mudancas'] {
  return (Object.keys(marcas) as Tema[]).flatMap((tema) => {
    const pares = Object.entries(marcas[tema] ?? {});
    if (pares.length === 0) return [];
    const ids = (posta: boolean) => pares.filter(([, v]) => v === posta).map(([id]) => id);
    return [{ tema, por: ids(true), tirar: ids(false) }];
  });
}

/** Quantas músicas têm alguma mudança por salvar. */
export const quantasMudaram = (marcas: Marcas): number =>
  new Set(Object.values(marcas).flatMap((porMusica) => Object.keys(porMusica ?? {}))).size;
