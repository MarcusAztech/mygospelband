import {
  type AcessoRede, type AvaliacaoRede, type AvaliacoesDaPessoa, type BuscarMusicos, type ConviteRede, DIAS_CONVERSA_ABERTA, DIAS_PARA_AVALIAR, faixaDeDistancia, HORAS_ATE_AVALIAR, type MensagemRede, type MinhaRede, type MusicoPerto,
  nomeCurto, type ReputacaoRede, type SalvarPerfilRede, taxaDaContratacao,
} from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import { arredondarPosicao, cidadePorId, soCidade } from '../conteudo/cidades.js';
import type { Transacao } from '../db/cliente.js';
import { assinaturas, assinaturasPessoais, redePerfis } from '../db/esquema/index.js';

/** Regras da rede no ADR 0010. Tudo aqui roda dentro de comContexto com o usuário definido. */

const POR_PAGINA = 20;
const DIA = 86_400_000;

export async function acessoARede(tx: Transacao): Promise<AcessoRede> {
  const { rows: [r] } = await tx.execute<{ s: AcessoRede }>(sql`select mgb_rede_situacao() as s`);
  return r!.s;
}

export async function minhaRede(tx: Transacao, usuarioId: string): Promise<MinhaRede> {
  const [p] = await tx.select().from(redePerfis).where(eq(redePerfis.usuarioId, usuarioId));
  return {
    acesso: await acessoARede(tx),
    perfil: p ? {
      visivel: p.visivel, sobre: p.sobre, instrumentos: p.instrumentos, cidade: soCidade(cidadePorId(p.cidadeId)!),
      lugar: p.lugarAproximado ? 'aproximado' : 'cidade', raioKm: p.raioKm, aceita: p.aceita as SalvarPerfilRede['aceita'],
      cacheMinimoCentavos: p.cacheMinimoCentavos, veiculo: p.veiculo, instrumentoProprio: p.instrumentoProprio, video: p.video, whatsapp: p.whatsapp,
    } : null,
  };
}

/** Falso = a cidade não existe. */
export async function salvarPerfil(tx: Transacao, usuarioId: string, { posicao, ...b }: SalvarPerfilRede): Promise<boolean> {
  const cidade = cidadePorId(b.cidadeId);
  if (!cidade) return false;
  const [antes] = await tx.select().from(redePerfis).where(eq(redePerfis.usuarioId, usuarioId));
  const lugar = posicao ? { ...arredondarPosicao(posicao), lugarAproximado: true }
    : posicao === undefined && antes?.lugarAproximado && antes.cidadeId === b.cidadeId ? { lat: antes.lat, lon: antes.lon, lugarAproximado: true }
      : { lat: cidade.lat, lon: cidade.lon, lugarAproximado: false };
  const linha = { ...b, ...lugar, cacheMinimoCentavos: b.aceita === 'voluntario' ? null : b.cacheMinimoCentavos };
  await tx.insert(redePerfis).values({ usuarioId, ...linha }).onConflictDoUpdate({ target: redePerfis.usuarioId, set: linha });
  return true;
}

type LinhaReputacao = { media: number | null; pessoas: number | null };
const reputacao = (l: LinhaReputacao): ReputacaoRede | null => (l.media === null ? null : { media: Math.round(l.media * 10) / 10, pessoas: l.pessoas! });

type LinhaBusca = LinhaReputacao & {
  usuario_id: string; nome: string; avatar: string | null; sobre: string; instrumentos: MusicoPerto['instrumentos']; cidade_id: number; km: number;
  aceita: MusicoPerto['aceita']; cache_minimo_centavos: number | null; veiculo: boolean; instrumento_proprio: boolean; video: string | null; convite_id: string | null;
};

/** Nulo = a cidade não existe. */
export async function buscarMusicos(tx: Transacao, b: BuscarMusicos): Promise<{ itens: MusicoPerto[]; temMais: boolean } | null> {
  const centro = 'posicao' in b.onde ? arredondarPosicao(b.onde.posicao) : cidadePorId(b.onde.cidadeId);
  if (!centro) return null;
  const { rows } = await tx.execute<LinhaBusca>(sql`select b.*, r.media, r.pessoas from mgb_rede_buscar(${centro.lat}, ${centro.lon}, ${b.raioKm ?? 25}::int,
    ${b.instrumento ?? null}::instrumento, ${b.aceita ?? null}, ${b.cacheMaximoCentavos ?? null}::int, ${b.veiculo ?? false}, ${b.instrumentoProprio ?? false},
    ${b.quando ?? null}::timestamptz, ${POR_PAGINA + 1}::int, ${b.pular ?? 0}::int) b
    left join lateral mgb_rede_reputacao(b.usuario_id, null, true) r on true order by b.km, b.usuario_id`);
  return {
    temMais: rows.length > POR_PAGINA,
    itens: rows.slice(0, POR_PAGINA).map((l) => ({
      usuarioId: l.usuario_id, nome: nomeCurto(l.nome), avatar: l.avatar, sobre: l.sobre, instrumentos: l.instrumentos, cidade: soCidade(cidadePorId(l.cidade_id)!),
      ateKm: faixaDeDistancia(l.km), aceita: l.aceita, cacheMinimoCentavos: l.cache_minimo_centavos, veiculo: l.veiculo,
      instrumentoProprio: l.instrumento_proprio, video: l.video, reputacao: reputacao(l), conviteId: l.convite_id,
    })),
  };
}

type LinhaConvite = LinhaReputacao & {
  id: string; de_id: string; para_id: string; igreja_id: string | null; igreja_nome: string | null; culto_id: string | null; instrumento: ConviteRede['instrumento'];
  quando: Date | string; local: string; detalhes: string; valor_centavos: number | null; pede_veiculo: boolean; pede_instrumento: boolean;
  situacao: 'aberto' | 'aceito' | 'recusado' | 'cancelado'; vez_de: string | null; motivo: string | null; criado_em: Date | string;
  outro_id: string; nome: string; avatar: string | null; whatsapp: string | null; bloqueio: boolean;
  minha: AvaliacaoRede | null; dela: AvaliacaoRede | null;
};

/** Convites que mandei e recebi: os que ainda vão acontecer primeiro, do mais perto ao mais longe; depois os passados. */
export async function listarConvites(tx: Transacao, usuarioId: string, id?: string): Promise<ConviteRede[]> {
  const { rows } = await tx.execute<LinhaConvite>(sql`select c.*, p.usuario_id as outro_id, p.nome, p.avatar, p.whatsapp, mgb_rede_bloqueio_com(p.usuario_id) as bloqueio, r.media, r.pessoas, a.minha, a.dela
    from rede_convites c join mgb_rede_pessoas() p on p.convite_id = c.id
    left join lateral mgb_rede_reputacao(p.usuario_id, c.igreja_id, c.de_id = ${usuarioId}) r on true
    left join (select convite_id, jsonb_agg(x) filter (where minha) -> 0 as minha, jsonb_agg(x) filter (where not minha) -> 0 as dela
      from (select convite_id, minha, jsonb_build_object('nota', nota, 'texto', texto, 'resposta', resposta) as x from mgb_rede_minhas_avaliacoes()) v group by convite_id) a on a.convite_id = c.id
    ${id ? sql`where c.id = ${id}` : sql``}
    order by (c.quando > now()) desc, abs(extract(epoch from c.quando - now())) limit 100`);
  const agora = Date.now();
  return rows.map((c) => {
    const quando = new Date(c.quando);
    const enviado = c.de_id === usuarioId;
    const situacao = c.situacao === 'aberto' && quando.getTime() <= agora ? 'vencido' : c.situacao;
    const aconteceu = situacao === 'aceito' && quando.getTime() + HORAS_ATE_AVALIAR * 3_600_000 <= agora;
    const ate = quando.getTime() + DIAS_PARA_AVALIAR * DIA;
    return {
      id: c.id, sentido: enviado ? 'enviado' : 'recebido',
      outro: { usuarioId: c.outro_id, nome: situacao === 'aceito' ? c.nome : nomeCurto(c.nome), avatar: c.avatar, whatsapp: c.bloqueio ? null : c.whatsapp, reputacao: reputacao(c) },
      igreja: c.igreja_nome, culto: enviado && c.culto_id && c.igreja_id ? { id: c.culto_id, igrejaId: c.igreja_id } : null,
      instrumento: c.instrumento, quando: quando.toISOString(), local: c.local, detalhes: c.detalhes, valorCentavos: c.valor_centavos,
      pedeVeiculo: c.pede_veiculo, pedeInstrumento: c.pede_instrumento, situacao, minhaVez: situacao === 'aberto' && c.vez_de === usuarioId, motivo: c.motivo,
      podeConversar: !c.bloqueio && (situacao === 'aberto' || (situacao === 'aceito' && quando.getTime() + DIAS_CONVERSA_ABERTA * DIA > agora)),
      repertorioUrl: null, taxa: null,
      avaliacao: aconteceu ? { pode: !c.minha && agora < ate, ate: new Date(ate).toISOString(), minha: c.minha, dela: c.dela } : null,
      criadoEm: new Date(c.criado_em).toISOString(),
    };
  });
}

export async function mensagensDoConvite(tx: Transacao, usuarioId: string, conviteId: string): Promise<MensagemRede[]> {
  const { rows } = await tx.execute<{ id: string; autor_id: string; texto: string; criado_em: Date | string }>(sql`select * from (
    select id, autor_id, texto, criado_em from rede_mensagens where convite_id = ${conviteId} order by id desc limit 200) m order by id`);
  return rows.map((m) => ({ id: m.id, minha: m.autor_id === usuarioId, texto: m.texto, criadoEm: new Date(m.criado_em).toISOString() }));
}

/** Nulo = quem pede não pode ler: não é a própria pessoa nem cuida de uma igreja. */
export async function avaliacoesDaPessoa(tx: Transacao, usuarioId: string): Promise<AvaliacoesDaPessoa | null> {
  const { rows: [l] } = await tx.execute<LinhaReputacao & { itens: AvaliacoesDaPessoa['itens'] | null }>(sql`select a.itens, r.media, r.pessoas
    from (select mgb_rede_avaliacoes_de(${usuarioId}) as itens) a left join lateral mgb_rede_reputacao(${usuarioId}, null, true) r on true`);
  return l!.itens && { comoMusico: reputacao(l!), itens: l!.itens.map((i) => ({ ...i, quando: new Date(i.quando).toISOString() })) };
}

/** Taxa de quem contrata: pelo plano da igreja que chama ou, sem ele, pelo Individual da própria pessoa. */
export async function taxaDeQuemChama(tx: Transacao, igrejaId: string | null, valorCentavos: number | null) {
  const vale = (a?: { plano: string | null; situacao: string | null }) => (a?.situacao === 'ativa' || a?.situacao === 'atrasada' ? a.plano : null);
  const [da] = igrejaId ? await tx.select({ plano: assinaturas.plano, situacao: assinaturas.situacao }).from(assinaturas).where(eq(assinaturas.igrejaId, igrejaId)) : [];
  // A política só mostra a assinatura da própria pessoa.
  const [minha] = await tx.select({ plano: assinaturasPessoais.plano, situacao: assinaturasPessoais.situacao }).from(assinaturasPessoais);
  return { centavos: taxaDaContratacao(vale(da) ?? vale(minha), valorCentavos), cobrada: false };
}
