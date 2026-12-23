import { sql } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import type { Banco } from '../db/cliente.js';
import type { OpcoesAvisos } from './avisos.js';
import type { CargaPush } from './push.js';

export type LembreteMinisterio = {
  tipo: 'equipamento' | 'revisao' | 'meta' | 'passos';
  ref_id: string; igreja_id: string; ministerio_id: string; ministerio: string; titulo: string | null; para: string[];
};

/** O que aparece no celular para cada lembrete do Ministério. */
export function cargaDoLembrete(l: LembreteMinisterio): CargaPush {
  const pagina = (aba: string) => `/ministerio/${l.ministerio_id}?igrejaId=${l.igreja_id}&aba=${aba}`;
  if (l.tipo === 'equipamento') {
    return { titulo: `🔧 ${l.titulo} ainda não voltou`, corpo: `Emprestado do ${l.ministerio}, já passou do dia de devolver.`, url: pagina('recursos'), etiqueta: `lembrete-equipamento-${l.ref_id}` };
  }
  if (l.tipo === 'revisao') {
    return { titulo: `🧰 Hora de revisar: ${l.titulo}`, corpo: `A revisão do ${l.ministerio} venceu. Depois de revisar, marque como feita.`, url: pagina('recursos'), etiqueta: `lembrete-revisao-${l.ref_id}` };
  }
  if (l.tipo === 'meta') {
    return { titulo: `🎯 Prazo chegando no ${l.ministerio}`, corpo: `"${l.titulo}" vence em até 3 dias.`, url: pagina('recursos'), etiqueta: `lembrete-meta-${l.ref_id}` };
  }
  return { titulo: `👣 Primeiros passos no ${l.ministerio}`, corpo: 'Faltam alguns passos para você se enturmar. Toque para ver.', url: pagina('pessoas'), etiqueta: `lembrete-passos-${l.ref_id}` };
}

const horaLocal = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(d));

/**
 * Lembretes do Ministério no celular, das 9h às 20h de São Paulo: equipamento emprestado atrasado, revisão vencida e meta a até 3 dias do prazo
 * (para a liderança) e primeiros passos por fazer depois de 7 dias no ministério (para a pessoa). Cada um sai uma vez.
 */
export async function rodarLembretesDoMinisterio(banco: Banco, o: Pick<OpcoesAvisos, 'push' | 'limite' | 'log'>, agora = new Date()): Promise<number> {
  if (!o.push) return 0;
  const h = horaLocal(agora);
  if (h < 9 || h >= 20) return 0;
  const { rows } = await banco.execute<LembreteMinisterio>(
    sql`select * from mgb_lembretes_ministerio_reservar(${diaLocal(agora)}::date, ${agora.toISOString()}::timestamptz, ${o.limite ?? 50})`);
  let enviados = 0;
  for (const l of rows) {
    if (!l.para.length) continue;
    try {
      if (await o.push.avisar(l.para, cargaDoLembrete(l))) enviados++;
    } catch (e) { o.log?.(`lembrete do ministério (${l.tipo} ${l.ref_id}) não saiu`, e); }
  }
  return enviados;
}
