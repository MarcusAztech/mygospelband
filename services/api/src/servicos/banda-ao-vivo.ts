import { comecarAndamento, fimDoAndamento, ondeEsta, type ComandarBanda, type EstadoBanda, type ItemRepertorio } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos } from '../db/esquema/index.js';
import { Canal } from './canal.js';
import { itensPorCulto } from './repertorios.js';

/** O andamento da banda em cada culto. */
export class Bandas extends Canal<EstadoBanda> {
  constructor(esperaMs?: number) { super({ versao: '0', andamento: null, por: null }, esperaMs); }

  comandar(cultoId: string, c: ComandarBanda, por: EstadoBanda['por']): EstadoBanda {
    return this.mudar(cultoId, (versao) => ({ versao, andamento: c.andamento, por }));
  }
}

const segundos = (ms: number) => Math.round(ms / 100) / 10;

/** A faixa guia de uma música: em que segundo entra cada parte, sem contar a contagem. */
function guiaDaMusica(item: ItemRepertorio) {
  const a = comecarAndamento(item, 0, 0);
  const falta = [...(a ? [] : ['bpm']), ...(!item.versao?.mapa.length ? ['mapa'] : item.versao.mapa.some((p) => !p.compassos) ? ['compassos de alguma parte'] : [])];
  if (!a) return { ordem: item.ordem, titulo: item.titulo, bpm: null, compasso: item.versao?.compasso ?? null, duracaoSegundos: null, partes: [], falta };
  let em: number | null = 0;
  const partes = a.partes.map((p) => {
    const parte = { ...p, comecaEmSegundos: em === null ? null : segundos(em) };
    const fim = fimDoAndamento({ ...a, partes: [p], proxima: 1 });
    em = em === null || fim === null ? null : em + (fim - a.inicio);
    return parte;
  });
  return { ordem: item.ordem, titulo: item.titulo, bpm: a.bpm, compasso: a.compasso, duracaoSegundos: em === null ? null : segundos(em), partes, falta };
}

/** Faixas guia do culto e onde a banda está agora. Nulo se o culto não é da igreja. */
export async function guiaDoCulto(tx: Transacao, cultoId: string, bandas: Bandas) {
  const [culto] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, cultoId));
  if (!culto) return null;
  const itens = (await itensPorCulto(tx, [cultoId])).get(cultoId) ?? [];
  const { andamento: a, por } = bandas.ver(cultoId);
  const lugar = a && ondeEsta(a, Date.now());
  return {
    musicas: itens.map(guiaDaMusica),
    aoVivo: a && lugar && lugar.fase !== 'fim'
      ? { musica: a.musica, titulo: a.titulo, fase: lugar.fase, parte: a.partes[lugar.parte]!.nome, segurando: a.segurar, comando: por?.nome ?? null }
      : null,
  };
}
