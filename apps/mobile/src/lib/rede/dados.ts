import { tr, LOCALE } from '@/lib/idioma';
import { type AceitaTocar, type ConviteRede, fraseDoValor, type MusicoPerto, reais, type ReputacaoRede, type VagaRede } from '@mgb/contratos';

/** Frases e contas da rede de músicos. Sem React, para testar. */

/** "Toca como voluntário ou com cachê a partir de R$ 150,00". */
export function comoToca(p: { aceita: AceitaTocar; cacheMinimoCentavos: number | null }): string {
  const cache = p.cacheMinimoCentavos ? tr('cachê a partir de {0}', reais(p.cacheMinimoCentavos)) : tr('cachê a combinar');
  return { voluntario: tr('Toca como voluntário'), cache: tr('Toca com {0}', cache), os_dois: tr('Toca como voluntário ou com {0}', cache) }[p.aceita];
}

export const recursos = (p: { veiculo: boolean; instrumentoProprio: boolean }): string | null =>
  [p.veiculo && tr('🚗 Vai de carro ou moto'), p.instrumentoProprio && tr('🎒 Leva o próprio instrumento')].filter(Boolean).join('  ') || null;

type Situacao = { rotulo: string; tom: 'neutro' | 'marca' | 'ambar' | 'alerta' };
export function situacaoDoConvite(c: Pick<ConviteRede, 'situacao' | 'minhaVez'> & { avaliacao?: ConviteRede['avaliacao'] }): Situacao {
  if (c.avaliacao) return c.avaliacao.pode ? { rotulo: tr('Falta avaliar'), tom: 'ambar' } : { rotulo: tr('Aconteceu'), tom: 'neutro' };
  if (c.situacao === 'aberto') return c.minhaVez ? { rotulo: tr('Falta você responder'), tom: 'ambar' } : { rotulo: tr('Esperando resposta'), tom: 'neutro' };
  return ({
    aceito: { rotulo: tr('Combinado'), tom: 'marca' }, recusado: { rotulo: tr('Não deu'), tom: 'alerta' },
    cancelado: { rotulo: tr('Cancelado'), tom: 'alerta' }, vencido: { rotulo: tr('A data passou'), tom: 'neutro' },
  } as const)[c.situacao];
}

/** Numa vaga, quem começou foi quem se ofereceu. */
export function quemChamou(c: Pick<ConviteRede, 'sentido' | 'vagaId'> & { outro: { nome: string } }): string {
  if (c.vagaId) return c.sentido === 'enviado' ? tr('{0} se ofereceu', c.outro.nome) : tr('Você se ofereceu para {0}', c.outro.nome);
  return c.sentido === 'recebido' ? tr('{0} chamou você', c.outro.nome) : tr('Você chamou {0}', c.outro.nome);
}

export function situacaoDaVaga(v: Pick<VagaRede, 'situacao' | 'minha' | 'ofertas' | 'conviteId'>): Situacao | null {
  if (v.situacao !== 'aberta') return { rotulo: v.situacao === 'fechada' ? tr('Fechada') : tr('A data passou'), tom: 'neutro' };
  if (v.conviteId) return { rotulo: tr('Você se ofereceu'), tom: 'marca' };
  if (!v.minha) return null;
  return v.ofertas === 0 ? { rotulo: tr('Esperando alguém se oferecer'), tom: 'neutro' } : { rotulo: v.ofertas === 1 ? tr('1 pessoa se ofereceu') : tr('{0} pessoas se ofereceram', v.ofertas), tom: 'ambar' };
}

export const fraseDosAvisados = (n: number) => (n === 0
  ? tr('Vaga aberta! Ainda não tem ninguém por perto com esse perfil, mas ela fica na busca para quem chegar.')
  : tr('Vaga aberta! {0} por perto com esse perfil. Quem liga os avisos fica sabendo agora.', n === 1 ? tr('Tem 1 músico') : tr('Tem {0} músicos', n)));

/** O que falta para o convite andar, do ponto de vista de quem lê. */
export function fraseDaVez(c: Pick<ConviteRede, 'situacao' | 'minhaVez' | 'sentido' | 'valorCentavos'> & { vagaId?: string | null }, nome: string): string | null {
  if (c.situacao !== 'aberto') return null;
  if (!c.minhaVez) return tr('Esperando {0} responder.', nome);
  if (c.sentido === 'enviado' && c.valorCentavos === null) return tr('{0} quer tocar como voluntário.', nome);
  if (c.sentido === 'enviado' && c.vagaId) return tr('{0} quer tocar por {1}.', nome, reais(c.valorCentavos!));
  return c.sentido === 'recebido'
    ? c.valorCentavos === null ? tr('{0} convida você para tocar como voluntário.', nome) : `${nome} oferece ${reais(c.valorCentavos)}.`
    : `${nome} pede ${fraseDoValor(c.valorCentavos).toLowerCase().replace('r$', 'R$')}.`;
}

export const NOMES_DA_NOTA = [tr('Muito ruim'), tr('Ruim'), tr('Foi bem'), tr('Muito bom'), tr('Excelente')] as const;
export const estrelas = (nota: number) => '★'.repeat(nota) + '☆'.repeat(5 - nota);
/** "★ 4,8 · 5 pessoas avaliaram". */
export const fraseDaReputacao = (r: ReputacaoRede) => tr('★ {0} · {1} pessoas avaliaram', r.media.toFixed(1).replace('.', ','), r.pessoas);
export const diaDoMes = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' });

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
