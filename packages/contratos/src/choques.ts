import { z } from 'zod';

/** Dois encontros a menos disso de distância, com a mesma pessoa escalada, se atropelam. */
export const JANELA_CHOQUE_MS = 3 * 3600_000;

/** "Ensaio · Jovens", "Culto da família · Louvor": como chamar um encontro numa frase curta. */
export function nomeDoEncontro(e: { tipo: 'culto' | 'ensaio' | 'evento'; titulo: string | null; ministerio: string | null }): string {
  const base = e.titulo?.trim() || (e.tipo === 'ensaio' ? 'Ensaio' : e.tipo === 'evento' ? 'Evento' : 'Culto');
  return e.ministerio ? `${base} · ${e.ministerio}` : base;
}

/** Hora de Brasília (UTC−3 fixo), "19:30". */
export function horaDeBrasilia(data: Date | string): string {
  const d = new Date(new Date(data).getTime() - 3 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

export interface EncontroDaPessoa { cultoId: string; data: Date | string; rotulo: string }

/**
 * O outro encontro em que a pessoa está a menos de 3 horas deste (o mais próximo), ou null.
 * `encontros` são os da pessoa, sem recusas; o próprio encontro é ignorado.
 */
export function encontroQueChoca(encontros: EncontroDaPessoa[], cultoId: string, data: Date | string): EncontroDaPessoa | null {
  const t = new Date(data).getTime();
  let melhor: EncontroDaPessoa | null = null;
  let menor = Infinity;
  for (const e of encontros) {
    if (e.cultoId === cultoId) continue;
    const d = Math.abs(new Date(e.data).getTime() - t);
    if (d < JANELA_CHOQUE_MS && d < menor) { melhor = e; menor = d; }
  }
  return melhor;
}

/** Frase para a escala: "Também está em Ensaio · Jovens às 19:00". */
export function fraseDoChoque(e: EncontroDaPessoa): string {
  return `Também está em ${e.rotulo} às ${horaDeBrasilia(e.data)}`;
}

const EncontroCurto = z.object({ cultoId: z.uuid(), data: z.iso.datetime({ offset: true }), rotulo: z.string(), funcao: z.string() });

/** Uma pessoa escalada em dois encontros que se atropelam. */
export const Choque = z.object({ membroId: z.uuid(), nome: z.string(), encontros: z.tuple([EncontroCurto, EncontroCurto]) });
export type Choque = z.infer<typeof Choque>;
export const ListaChoques = z.object({ dias: z.number().int(), itens: z.array(Choque) });
export type ListaChoques = z.infer<typeof ListaChoques>;

/** "Chegar às 18:00 (1h antes)" para o encontro, ou null sem chegada marcada. */
export function fraseDaChegada(data: Date | string, chegadaMin: number | null | undefined): string | null {
  if (!chegadaMin) return null;
  const quando = horaDeBrasilia(new Date(new Date(data).getTime() - chegadaMin * 60_000));
  const h = Math.floor(chegadaMin / 60); const m = chegadaMin % 60;
  const antes = h && m ? `${h}h${String(m).padStart(2, '0')}` : h ? `${h}h` : `${m} min`;
  return `Chegar às ${quando} (${antes} antes)`;
}

/** "Costuma vir junto com Bia, que não está neste encontro" (ou "com Bia e Caio, que não estão neste encontro"). */
export function fraseSemJunto(nomes: string[]): string | null {
  const primeiros = nomes.map((n) => n.trim().split(/\s+/)[0] || 'Alguém');
  if (primeiros.length === 0) return null;
  const lista = primeiros.length === 1 ? primeiros[0] : `${primeiros.slice(0, -1).join(', ')} e ${primeiros.at(-1)}`;
  return `Costuma vir junto com ${lista}, que ${primeiros.length === 1 ? 'não está' : 'não estão'} neste encontro`;
}
