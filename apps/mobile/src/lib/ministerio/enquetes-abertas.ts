import type { MensagemConversa } from '@mgb/contratos';

export type EnqueteAberta = { id: string; pergunta: string; linha: string; votei: boolean };

/** Para a página do ministério: as enquetes ainda abertas da conversa, as que eu não votei primeiro (até `limite`). */
export function enquetesAbertas(itens: MensagemConversa[], limite = 3): EnqueteAberta[] {
  const abertas = itens.flatMap((m) => {
    const e = m.enquete;
    if (!e || e.encerrada || m.apagada) return [];
    const votei = e.opcoes.some((o) => o.eu);
    const votos = `${e.votantes} ${e.votantes === 1 ? 'pessoa votou' : 'pessoas votaram'}`;
    const prazo = e.encerraEm ? ` · fecha ${new Date(e.encerraEm).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}` : '';
    return [{ id: m.id, pergunta: m.texto ?? 'Enquete', linha: `${votos}${prazo} · ${votei ? 'você já votou' : 'falta o seu voto'}`, votei }];
  });
  return abertas.sort((a, b) => Number(a.votei) - Number(b.votei)).slice(0, limite);
}
