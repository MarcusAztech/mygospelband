import type { TreinoDoDia } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import type { Banco } from '../db/cliente.js';
import type { OpcoesAvisos } from './avisos.js';
import type { CargaPush } from './push.js';
import { treinoDoDia } from './treino-do-dia.js';

/** Aparece na tela bloqueada: só a meta, a escala e o nome da aula, nunca nota. */
export function mensagemDoLembrete(t: TreinoDoDia): CargaPush {
  const proximo = t.itens.find((i) => !i.feito);
  return {
    titulo: 'Hora de treinar',
    corpo: [
      t.passar && t.passar.passadasHoje < t.passar.musicas && `Você está na escala ${t.passar.dias ? 'amanhã' : 'hoje'}: passe o repertório inteiro.`,
      `Faltam ${t.metaMinutos - t.minutosFeitos} min para a sua meta.`,
      proximo && `Próximo: ${proximo.titulo}.`,
      t.sequencia.atual >= 2 && `São ${t.sequencia.atual} dias seguidos até aqui.`,
    ].filter(Boolean).join(' '),
    url: '/', etiqueta: 'lembrete-pratica',
  };
}

const horaLocal = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(d));

/** Lembra de treinar quem pediu, na hora que escolheu, uma vez por dia e só se a meta ainda não foi batida. Devolve quantas pessoas receberam. */
export async function rodarLembretesDePratica(banco: Banco, o: Pick<OpcoesAvisos, 'push' | 'limite' | 'log'>, agora = new Date()): Promise<number> {
  if (!o.push) return 0;
  const r = await banco.execute<{ usuario_id: string }>(sql`select * from mgb_lembretes_reservar(${diaLocal(agora)}::date, ${horaLocal(agora)}, ${o.limite ?? 50})`);
  let lembrados = 0;
  for (const { usuario_id: id } of r.rows) {
    try {
      if (await o.push.avisar([id], mensagemDoLembrete(await treinoDoDia(banco, id)))) lembrados++;
    } catch (e) { o.log?.('lembrete de treino não saiu', e); }
  }
  return lembrados;
}
