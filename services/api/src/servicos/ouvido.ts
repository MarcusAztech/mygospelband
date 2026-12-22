import { randomInt } from 'node:crypto';
import type { OuvidoFeito, RegistrarOuvido, RodadaOuvido } from '@mgb/contratos';
import { and, gte, lte } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import { fonteDaMusica, montarRodada, type FonteOuvido } from '../conteudo/ouvido.js';
import { partesNoTom } from '../conteudo/treino.js';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { cultos, praticas } from '../db/esquema/index.js';
import { buscarEu } from './consultas.js';
import { buscarLetra } from './letras.js';
import { itensPorCulto } from './repertorios.js';

/** Vai em praticas.aula_id: conta minutos e dias sem ser aula de nenhuma trilha. */
export const PRATICA_OUVIDO = 'ouvido';
const MINUTOS = 5;
/** O que a banda tocou há pouco ou vai tocar. */
const DIAS = 30;
const MUSICAS_POR_IGREJA = 6;

/** Músicas dos cultos desta igreja com tom, o culto mais próximo de hoje primeiro. */
async function fontesDaIgreja(tx: Transacao): Promise<FonteOuvido[]> {
  const agora = Date.now();
  const perto = await tx.select({ id: cultos.id, data: cultos.data }).from(cultos)
    .where(and(gte(cultos.data, new Date(agora - DIAS * 86_400_000)), lte(cultos.data, new Date(agora + DIAS * 86_400_000))));
  if (!perto.length) return [];
  perto.sort((a, b) => Math.abs(a.data.getTime() - agora) - Math.abs(b.data.getTime() - agora));
  const itens = await itensPorCulto(tx, perto.map((c) => c.id));

  const fontes = new Map<string, FonteOuvido>();
  for (const item of perto.flatMap((c) => itens.get(c.id) ?? [])) {
    if (fontes.size >= MUSICAS_POR_IGREJA) break;
    const tom = item.tom ?? item.versao?.tom ?? null;
    if (!tom || fontes.has(item.musicaId)) continue;
    const letra = item.versao && await buscarLetra(tx, item.musicaId, item.versao.id);
    const fonte = fonteDaMusica(item.titulo, tom, letra ? partesNoTom(letra, tom) : null);
    if (fonte) fontes.set(item.musicaId, fonte);
  }
  return [...fontes.values()];
}

export async function rodadaDeOuvido(banco: Banco, usuarioId: string, semente = randomInt(0xffffffff)): Promise<RodadaOuvido> {
  const { igrejas } = await buscarEu(banco, usuarioId);
  const fontes: FonteOuvido[] = [];
  for (const { id: igrejaId } of igrejas) fontes.push(...await comContexto(banco, { usuarioId, igrejaId }, fontesDaIgreja));
  return montarRodada(fontes, semente);
}

/** O instrumento fica "outro": ouvido é de todos e não pode mudar o instrumento do treino de hoje. */
export async function registrarOuvido(banco: Banco, usuarioId: string, { nota }: RegistrarOuvido): Promise<OuvidoFeito> {
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(praticas).values({
    usuarioId, dia: diaLocal(new Date()), instrumento: 'outro', aulaId: PRATICA_OUVIDO, nota, minutos: MINUTOS,
  }));
  return { nota, minutos: MINUTOS };
}
