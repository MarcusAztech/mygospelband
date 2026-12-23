import type { MensagemConversa } from '@mgb/contratos';

export type EnqueteAberta = { id: string; pergunta: string; linha: string; votei: boolean };

/** Para a página do ministério: as enquetes ainda abertas da conversa, as que eu não votei primeiro (até `limite`). */
export function enquetesAbertas(itens: MensagemConversa[], limite = 3, agora = new Date()): EnqueteAberta[] {
  const abertas = itens.flatMap((m) => {
    const e = m.enquete;
    if (!e || e.encerrada || m.apagada) return [];
    const votei = e.opcoes.some((o) => o.eu);
    const votos = `${e.votantes} ${e.votantes === 1 ? 'pessoa votou' : 'pessoas votaram'}`;
    const prazo = e.encerraEm ? ` · ${quandoFecha(e.encerraEm, agora)}` : '';
    return [{ id: m.id, pergunta: m.texto ?? 'Enquete', linha: `${votos}${prazo} · ${votei ? 'você já votou' : 'falta o seu voto'}`, votei }];
  });
  return abertas.sort((a, b) => Number(a.votei) - Number(b.votei)).slice(0, limite);
}

const hora = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "fecha em 40 min", "fecha hoje às 20:00", "fecha amanhã às 09:30" ou "fecha em 28/12". */
export function quandoFecha(iso: string, agora = new Date()): string {
  const d = new Date(iso);
  const min = Math.round((d.getTime() - agora.getTime()) / 60000);
  if (min <= 0) return 'fechando';
  if (min < 60) return `fecha em ${min} min`;
  const dias = Math.round((dia(d) - dia(agora)) / 86400000);
  if (dias === 0) return `fecha hoje às ${hora(d)}`;
  if (dias === 1) return `fecha amanhã às ${hora(d)}`;
  return `fecha em ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
