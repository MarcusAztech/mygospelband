import { type AceitaTocar, type ConviteRede, fraseDoValor, type MusicoPerto, reais, type ReputacaoRede, type VagaRede } from '@mgb/contratos';

/** Frases e contas da rede de músicos. Sem React, para testar. */

/** "Toca como voluntário ou com cachê a partir de R$ 150,00". */
export function comoToca(p: { aceita: AceitaTocar; cacheMinimoCentavos: number | null }): string {
  const cache = p.cacheMinimoCentavos ? `cachê a partir de ${reais(p.cacheMinimoCentavos)}` : 'cachê a combinar';
  return { voluntario: 'Toca como voluntário', cache: `Toca com ${cache}`, os_dois: `Toca como voluntário ou com ${cache}` }[p.aceita];
}

export const recursos = (p: { veiculo: boolean; instrumentoProprio: boolean }): string | null =>
  [p.veiculo && '🚗 Vai de carro ou moto', p.instrumentoProprio && '🎒 Leva o próprio instrumento'].filter(Boolean).join('  ') || null;

type Situacao = { rotulo: string; tom: 'neutro' | 'marca' | 'ambar' | 'alerta' };
export function situacaoDoConvite(c: Pick<ConviteRede, 'situacao' | 'minhaVez'> & { avaliacao?: ConviteRede['avaliacao'] }): Situacao {
  if (c.avaliacao) return c.avaliacao.pode ? { rotulo: 'Falta avaliar', tom: 'ambar' } : { rotulo: 'Aconteceu', tom: 'neutro' };
  if (c.situacao === 'aberto') return c.minhaVez ? { rotulo: 'Falta você responder', tom: 'ambar' } : { rotulo: 'Esperando resposta', tom: 'neutro' };
  return ({
    aceito: { rotulo: 'Combinado', tom: 'marca' }, recusado: { rotulo: 'Não deu', tom: 'alerta' },
    cancelado: { rotulo: 'Cancelado', tom: 'alerta' }, vencido: { rotulo: 'A data passou', tom: 'neutro' },
  } as const)[c.situacao];
}

/** Numa vaga, quem começou foi quem se ofereceu. */
export function quemChamou(c: Pick<ConviteRede, 'sentido' | 'vagaId'> & { outro: { nome: string } }): string {
  if (c.vagaId) return c.sentido === 'enviado' ? `${c.outro.nome} se ofereceu` : `Você se ofereceu para ${c.outro.nome}`;
  return c.sentido === 'recebido' ? `${c.outro.nome} chamou você` : `Você chamou ${c.outro.nome}`;
}

export function situacaoDaVaga(v: Pick<VagaRede, 'situacao' | 'minha' | 'ofertas' | 'conviteId'>): Situacao | null {
  if (v.situacao !== 'aberta') return { rotulo: v.situacao === 'fechada' ? 'Fechada' : 'A data passou', tom: 'neutro' };
  if (v.conviteId) return { rotulo: 'Você se ofereceu', tom: 'marca' };
  if (!v.minha) return null;
  return v.ofertas === 0 ? { rotulo: 'Esperando alguém se oferecer', tom: 'neutro' } : { rotulo: v.ofertas === 1 ? '1 pessoa se ofereceu' : `${v.ofertas} pessoas se ofereceram`, tom: 'ambar' };
}

export const fraseDosAvisados = (n: number) => (n === 0
  ? 'Vaga aberta! Ainda não tem ninguém por perto com esse perfil, mas ela fica na busca para quem chegar.'
  : `Vaga aberta! ${n === 1 ? 'Tem 1 músico' : `Tem ${n} músicos`} por perto com esse perfil. Quem liga os avisos fica sabendo agora.`);

/** O que falta para o convite andar, do ponto de vista de quem lê. */
export function fraseDaVez(c: Pick<ConviteRede, 'situacao' | 'minhaVez' | 'sentido' | 'valorCentavos'> & { vagaId?: string | null }, nome: string): string | null {
  if (c.situacao !== 'aberto') return null;
  if (!c.minhaVez) return `Esperando ${nome} responder.`;
  if (c.sentido === 'enviado' && c.valorCentavos === null) return `${nome} quer tocar como voluntário.`;
  if (c.sentido === 'enviado' && c.vagaId) return `${nome} quer tocar por ${reais(c.valorCentavos!)}.`;
  return c.sentido === 'recebido'
    ? c.valorCentavos === null ? `${nome} convida você para tocar como voluntário.` : `${nome} oferece ${reais(c.valorCentavos)}.`
    : `${nome} pede ${fraseDoValor(c.valorCentavos).toLowerCase().replace('r$', 'R$')}.`;
}

export const NOMES_DA_NOTA = ['Muito ruim', 'Ruim', 'Foi bem', 'Muito bom', 'Excelente'] as const;
export const estrelas = (nota: number) => '★'.repeat(nota) + '☆'.repeat(5 - nota);
/** "★ 4,8 · 5 pessoas avaliaram". */
export const fraseDaReputacao = (r: ReputacaoRede) => `★ ${r.media.toFixed(1).replace('.', ',')} · ${r.pessoas} pessoas avaliaram`;
export const diaDoMes = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

export const proximosNaRede = (itens: ConviteRede[], agora: Date) =>
  itens.filter((c) => (c.situacao === 'aberto' && c.minhaVez) || (c.situacao === 'aceito' && new Date(c.quando) > agora) || c.avaliacao?.pode);

/**
 * Lugar de cada pessoa no mapa de anéis, de 0 a 1 a partir do centro. O anel é a faixa de distância; o ângulo é sorteado
 * pela posição na lista, porque a direção de verdade diria onde a pessoa mora.
 */
export function noMapa(itens: Pick<MusicoPerto, 'ateKm'>[], raioKm: number): { x: number; y: number }[] {
  // Ângulo de ouro: espalha sem empilhar, qualquer que seja a quantidade.
  return itens.map((m, i) => {
    const r = 0.24 + 0.66 * Math.sqrt(Math.min(1, m.ateKm / raioKm));
    const a = i * 2.39996 - Math.PI / 2;
    return { x: r * Math.cos(a), y: r * Math.sin(a) };
  });
}
