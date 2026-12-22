import { and, gte, lte } from 'drizzle-orm';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { cultos } from '../db/esquema/index.js';
import { buscarEu } from './consultas.js';
import { buscarLetra } from './letras.js';
import { itensPorCulto } from './repertorios.js';

/** O que a banda tocou há pouco ou vai tocar. */
const DIAS = 30;
const MUSICAS_POR_IGREJA = 6;

interface MusicaDoCulto { id: string; titulo: string; tom: string; bpm: number | null; compasso: string | null; letra: Awaited<ReturnType<typeof buscarLetra>> | null }

async function daIgreja<T>(tx: Transacao, aproveitar: (m: MusicaDoCulto) => T | null): Promise<T[]> {
  const agora = Date.now();
  const perto = await tx.select({ id: cultos.id, data: cultos.data }).from(cultos)
    .where(and(gte(cultos.data, new Date(agora - DIAS * 86_400_000)), lte(cultos.data, new Date(agora + DIAS * 86_400_000))));
  if (!perto.length) return [];
  perto.sort((a, b) => Math.abs(a.data.getTime() - agora) - Math.abs(b.data.getTime() - agora));
  const itens = await itensPorCulto(tx, perto.map((c) => c.id));

  const achadas = new Map<string, T>();
  for (const item of perto.flatMap((c) => itens.get(c.id) ?? [])) {
    if (achadas.size >= MUSICAS_POR_IGREJA) break;
    const tom = item.tom ?? item.versao?.tom ?? null;
    if (!tom || achadas.has(item.musicaId)) continue;
    const letra = (item.versao && await buscarLetra(tx, item.musicaId, item.versao.id)) ?? null;
    const achada = aproveitar({ id: item.musicaId, titulo: item.titulo, tom, bpm: item.versao?.bpm ?? null, compasso: item.versao?.compasso ?? null, letra });
    if (achada) achadas.set(item.musicaId, achada);
  }
  return [...achadas.values()];
}

/** Músicas com tom dos cultos das minhas igrejas, o culto mais próximo de hoje primeiro. O que `aproveitar` devolve nulo não conta no limite. */
export async function musicasDosCultos<T>(banco: Banco, usuarioId: string, aproveitar: (m: MusicaDoCulto) => T | null): Promise<T[]> {
  const { igrejas } = await buscarEu(banco, usuarioId);
  const todas: T[] = [];
  for (const { id: igrejaId } of igrejas) todas.push(...await comContexto(banco, { usuarioId, igrejaId }, (tx) => daIgreja(tx, aproveitar)));
  return todas;
}
