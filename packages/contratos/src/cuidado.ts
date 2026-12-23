import { z } from 'zod';
import { mesDe } from './dias-fixos.js';

/** "Cuidar da equipe": quem está parado, recusando, confirma e não vem, está puxado demais, ou pediu para tocar mais e está abaixo disso no mês. */
export const AlertaEquipe = z.enum(['parado', 'recusando', 'faltando', 'puxado', 'quer_mais']);
export type AlertaEquipe = z.infer<typeof AlertaEquipe>;

export const PessoaCuidado = z.object({
  membroId: z.uuid(), usuarioId: z.uuid().nullable(), nome: z.string(), avatar: z.string().nullable(),
  alerta: AlertaEquipe, frase: z.string(),
  ultimaVez: z.iso.datetime().nullable(), vezes30: z.number().int(), vezes90: z.number().int(),
});
export type PessoaCuidado = z.infer<typeof PessoaCuidado>;

export const CuidadoEquipe = z.object({ ministerioId: z.uuid(), mediaVezes30: z.number(), itens: z.array(PessoaCuidado) });
export type CuidadoEquipe = z.infer<typeof CuidadoEquipe>;

/** Sem tocar há tantos dias (e sem nada marcado) conta como parado. */
export const DIAS_PARADO = 45;
/** Quem entrou há menos que isso ainda não conta como parado. */
export const DIAS_NOVATO = 30;
/** Tantas recusas seguidas (as respostas mais recentes) acendem o alerta. */
export const RECUSAS_SEGUIDAS = 3;
/** Dos últimos tantos encontros com chamada feita (presente marcado), faltou em pelo menos FALTAS_MINIMAS: acende "faltando". */
export const CHAMADAS_OLHADAS = 3;
export const FALTAS_MINIMAS = 2;

export interface DadosPessoa {
  membroId: string; usuarioId: string | null; nome: string; avatar: string | null; entrouEm: Date;
  /** Escalas deste ministério nos últimos 90 dias e nas próximas semanas, mais recentes primeiro. */
  escalas: { data: Date; confirmacao: 'pendente' | 'confirmado' | 'recusado'; presente?: boolean | null }[];
  /** Marcou que não pode por um período longo (7 dias ou mais) que cobre hoje: férias, licença. Não conta como parado nem recusando. */
  pausaAte?: Date | null;
  /** "Quero tocar pelo menos N vezes por mês"; nulo = tanto faz. */
  minPorMes?: number | null;
}

/** Período sem poder tocar a partir do qual a pessoa está "de pausa". */
export const DIAS_PAUSA = 7;

const DIA = 86_400_000;

/**
 * Uma linha por pessoa que precisa de atenção (no máximo um alerta por pessoa, o mais forte primeiro:
 * recusando, faltando, puxado, parado). "Faltando" = confirmou e a chamada marcou ausente em 2 dos últimos 3 encontros com chamada. "Puxado" = 4 ou mais vezes em 30 dias e pelo menos o dobro da média da equipe.
 */
export function cuidadoDaEquipe(pessoas: DadosPessoa[], agora = new Date()): { mediaVezes30: number; itens: Omit<PessoaCuidado, never>[] } {
  const passou = (e: DadosPessoa['escalas'][number]) => e.data.getTime() <= agora.getTime();
  const tocou = (e: DadosPessoa['escalas'][number]) => passou(e) && e.confirmacao !== 'recusado' && e.presente !== false;
  const contas = pessoas.map((p) => {
    const tocadas = p.escalas.filter(tocou);
    return {
      p,
      vezes30: tocadas.filter((e) => agora.getTime() - e.data.getTime() <= 30 * DIA).length,
      vezes90: tocadas.length,
      ultima: tocadas.reduce<Date | null>((m, e) => (!m || e.data > m ? e.data : m), null),
      temProxima: p.escalas.some((e) => !passou(e) && e.confirmacao !== 'recusado'),
      chamadas: p.escalas.filter((e) => passou(e) && e.confirmacao === 'confirmado' && e.presente != null)
        .sort((a, b) => b.data.getTime() - a.data.getTime()).slice(0, CHAMADAS_OLHADAS),
      respostas: p.escalas.filter((e) => e.confirmacao !== 'pendente').sort((a, b) => b.data.getTime() - a.data.getTime()),
    };
  });
  const mediaVezes30 = contas.length ? Math.round((contas.reduce((s, c) => s + c.vezes30, 0) / contas.length) * 10) / 10 : 0;
  const itens: PessoaCuidado[] = [];
  for (const c of contas) {
    const base = {
      membroId: c.p.membroId, usuarioId: c.p.usuarioId, nome: c.p.nome, avatar: c.p.avatar,
      ultimaVez: c.ultima?.toISOString() ?? null, vezes30: c.vezes30, vezes90: c.vezes90,
    };
    const primeiro = c.p.nome.split(' ')[0];
    const emPausa = !!c.p.pausaAte && c.p.pausaAte.getTime() > agora.getTime();
    if (emPausa && !(c.vezes30 >= 4 && c.vezes30 >= mediaVezes30 * 2)) continue;
    if (c.respostas.length >= RECUSAS_SEGUIDAS && c.respostas.slice(0, RECUSAS_SEGUIDAS).every((e) => e.confirmacao === 'recusado')) {
      itens.push({ ...base, alerta: 'recusando', frase: `${primeiro} recusou as últimas ${RECUSAS_SEGUIDAS} escalas. Vale uma conversa.` });
    } else if (c.chamadas.filter((e) => e.presente === false).length >= FALTAS_MINIMAS) {
      const faltas = c.chamadas.filter((e) => e.presente === false).length;
      itens.push({ ...base, alerta: 'faltando', frase: `${primeiro} confirmou e não veio em ${faltas} dos últimos ${c.chamadas.length} encontros com chamada. Vale perguntar se está tudo bem.` });
    } else if (c.vezes30 >= 4 && c.vezes30 >= mediaVezes30 * 2) {
      itens.push({ ...base, alerta: 'puxado', frase: `${primeiro} tocou ${c.vezes30} vezes em 30 dias (a média é ${String(mediaVezes30).replace('.', ',')}). Dá para dividir.` });
    } else if (!c.temProxima && agora.getTime() - c.p.entrouEm.getTime() >= DIAS_NOVATO * DIA
      && (!c.ultima || agora.getTime() - c.ultima.getTime() >= DIAS_PARADO * DIA)) {
      const dias = c.ultima ? Math.floor((agora.getTime() - c.ultima.getTime()) / DIA) : null;
      itens.push({ ...base, alerta: 'parado', frase: dias ? `${primeiro} não toca há ${dias} dias e não tem nada marcado.` : `${primeiro} ainda não tocou nos últimos 90 dias. Que tal escalar como aprendiz junto com alguém?` });
    } else if (c.p.minPorMes && !emPausa) {
      // Conta o mês de Brasília inteiro: o que já tocou e o que já está marcado (sem recusa).
      const mes = mesDe(agora);
      const noMes = c.p.escalas.filter((e) => mesDe(e.data) === mes && e.confirmacao !== 'recusado' && e.presente !== false).length;
      if (noMes < c.p.minPorMes) {
        const nomeMes = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'long' });
        const quer = c.p.minPorMes === 1 ? '1 vez' : `${c.p.minPorMes} vezes`;
        itens.push({ ...base, alerta: 'quer_mais', frase: `${primeiro} pediu para tocar pelo menos ${quer} por mês e ${noMes === 0 ? 'ainda não tem nenhuma' : noMes === 1 ? 'tem 1' : `tem ${noMes}`} em ${nomeMes}. Dá para pôr mais.` });
      }
    }
  }
  const ordem: Record<AlertaEquipe, number> = { recusando: 0, faltando: 1, puxado: 2, parado: 3, quer_mais: 4 };
  itens.sort((a, b) => ordem[a.alerta] - ordem[b.alerta] || a.nome.localeCompare(b.nome, 'pt-BR'));
  return { mediaVezes30, itens };
}

/** Quem está de pausa (não pode por 7+ dias) agora, e quem entra em pausa nos próximos 30 dias. */
export const PausaPessoa = z.object({ membroId: z.uuid(), nome: z.string(), avatar: z.string().nullable(), de: z.string(), ate: z.string() });
export type PausaPessoa = z.infer<typeof PausaPessoa>;
export const PausasMinisterio = z.object({ agora: z.array(PausaPessoa), vem: z.array(PausaPessoa) });
export type PausasMinisterio = z.infer<typeof PausasMinisterio>;

const diaMesBr = (d: Date | string) => {
  const b = new Date(new Date(d).getTime() - 3 * 3600_000);
  return `${String(b.getUTCDate()).padStart(2, '0')}/${String(b.getUTCMonth() + 1).padStart(2, '0')}`;
};
/** "De pausa até 15/01 (volta em 3 dias)" para quem já está; "De pausa de 20/01 a 10/02" para quem vai entrar. Horário de Brasília. */
export function fraseDaPausa(p: { de: string; ate: string }, agora: Date): string {
  const ini = new Date(p.de); const fim = new Date(p.ate);
  if (ini.getTime() > agora.getTime()) {
    const dias = Math.ceil((ini.getTime() - agora.getTime()) / 86_400_000);
    return `De pausa de ${diaMesBr(ini)} a ${diaMesBr(fim)}${dias <= 7 ? ` (começa em ${dias} dia${dias > 1 ? 's' : ''})` : ''}`;
  }
  const volta = Math.ceil((fim.getTime() - agora.getTime()) / 86_400_000);
  return `De pausa até ${diaMesBr(fim)}${volta <= 7 ? ` (volta em ${volta} dia${volta > 1 ? 's' : ''})` : ''}`;
}

/**
 * Para o resumo da semana: quem volta da pausa e quem entra numa nos próximos `dias` (padrão 7), sem repetir a pessoa
 * que está em mais de um ministério. Ex.: "Ana volta da pausa em 26/12", "Bia entra em pausa em 28/12 (até 10/01)".
 */
export function pausasDaSemana(pausas: PausasMinisterio[], agora: Date, dias = 7): string[] {
  const limite = agora.getTime() + dias * 86_400_000;
  const visto = new Set<string>();
  const frases: { quando: number; frase: string }[] = [];
  const primeiro = (n: string) => n.split(' ')[0] ?? n;
  for (const p of pausas) {
    for (const a of p.agora) {
      const fim = new Date(a.ate).getTime();
      if (fim > limite || visto.has(`v${a.membroId}`)) continue;
      visto.add(`v${a.membroId}`);
      frases.push({ quando: fim, frase: `${primeiro(a.nome)} volta da pausa em ${diaMesBr(a.ate)}` });
    }
    for (const v of p.vem) {
      const ini = new Date(v.de).getTime();
      if (ini > limite || visto.has(`e${v.membroId}`)) continue;
      visto.add(`e${v.membroId}`);
      frases.push({ quando: ini, frase: `${primeiro(v.nome)} entra em pausa em ${diaMesBr(v.de)} (até ${diaMesBr(v.ate)})` });
    }
  }
  return frases.sort((a, b) => a.quando - b.quando).map((f) => f.frase);
}
