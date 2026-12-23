import { type AceitaTocar, type ConviteRede, fraseDoValor, type MusicoPerto, reais } from '@mgb/contratos';

/** Frases e contas da rede de músicos. Sem React, para testar. */

/** "Toca como voluntário ou com cachê a partir de R$ 150,00". */
export function comoToca(p: { aceita: AceitaTocar; cacheMinimoCentavos: number | null }): string {
  const cache = p.cacheMinimoCentavos ? `cachê a partir de ${reais(p.cacheMinimoCentavos)}` : 'cachê a combinar';
  return { voluntario: 'Toca como voluntário', cache: `Toca com ${cache}`, os_dois: `Toca como voluntário ou com ${cache}` }[p.aceita];
}

export const recursos = (p: { veiculo: boolean; instrumentoProprio: boolean }): string | null =>
  [p.veiculo && '🚗 Vai de carro ou moto', p.instrumentoProprio && '🎒 Leva o próprio instrumento'].filter(Boolean).join('  ') || null;

type Situacao = { rotulo: string; tom: 'neutro' | 'marca' | 'ambar' | 'alerta' };
export function situacaoDoConvite(c: Pick<ConviteRede, 'situacao' | 'minhaVez'>): Situacao {
  if (c.situacao === 'aberto') return c.minhaVez ? { rotulo: 'Falta você responder', tom: 'ambar' } : { rotulo: 'Esperando resposta', tom: 'neutro' };
  return ({
    aceito: { rotulo: 'Combinado', tom: 'marca' }, recusado: { rotulo: 'Não deu', tom: 'alerta' },
    cancelado: { rotulo: 'Cancelado', tom: 'alerta' }, vencido: { rotulo: 'A data passou', tom: 'neutro' },
  } as const)[c.situacao];
}

/** O que falta para o convite andar, do ponto de vista de quem lê. */
export function fraseDaVez(c: Pick<ConviteRede, 'situacao' | 'minhaVez' | 'sentido' | 'valorCentavos'>, nome: string): string | null {
  if (c.situacao !== 'aberto') return null;
  if (!c.minhaVez) return `Esperando ${nome} responder.`;
  return c.sentido === 'recebido'
    ? c.valorCentavos === null ? `${nome} convida você para tocar como voluntário.` : `${nome} oferece ${reais(c.valorCentavos)}.`
    : `${nome} pede ${fraseDoValor(c.valorCentavos).toLowerCase().replace('r$', 'R$')}.`;
}

export const proximosNaRede = (itens: ConviteRede[], agora: Date) =>
  itens.filter((c) => (c.situacao === 'aberto' && c.minhaVez) || (c.situacao === 'aceito' && new Date(c.quando) > agora));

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
