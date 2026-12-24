import { tr } from '@/lib/idioma';
import { FUNCAO_DA_VAGA, type Culto, type ItemEscala, type Membro, type Ministerio, type Musica, type RelatorioEscala, type Vaga } from '@mgb/contratos';
import { FUNCOES, FUNCOES_TECNICAS } from '../funcoes';
import { simples } from '../musicas/dados';

/*
 * Contas do painel da igreja (/painel), a visão de tela grande para a liderança.
 * Sem React Native, para testar.
 */

/** Largura a partir da qual o menu lateral cabe ao lado do conteúdo. */
export const LARGURA_DO_PAINEL = 1000;

export interface ItemDoMenu { rotulo: string; rota: string; /** Outras telas que acendem este item. */ tambem?: string[] }

/** Só o que já existe. Turmas e telão do ensaio do protótipo entram quando houver tela para eles. */
export const MENU: { titulo: string | null; itens: ItemDoMenu[] }[] = [
  { titulo: null, itens: [{ rotulo: tr('Visão geral'), rota: '/painel' }] },
  { titulo: tr('Escala'), itens: [
    { rotulo: tr('Escala do mês'), rota: '/painel/escalas', tambem: ['/culto', '/culto-novo', '/escala-mes'] },
    { rotulo: tr('Equipes fixas'), rota: '/equipes' },
    { rotulo: tr('Disponibilidade'), rota: '/disponibilidade' },
    { rotulo: tr('Trocas'), rota: '/trocas' },
  ] },
  { titulo: tr('Música'), itens: [
    { rotulo: tr('Músicas'), rota: '/painel/musicas', tambem: ['/musica', '/musica-nova', '/musicas-lista', '/musicas-completar', '/musicas-momentos', '/musicas-repetidas', '/musicas-arrumar', '/musicas-planilha', '/musicas-andamento', '/musicas-por-pessoa', '/musicas-sem-cifra', '/musicas-mapas'] },
    { rotulo: tr('Repertórios'), rota: '/repertorios', tambem: ['/repertorio'] },
    { rotulo: tr('O que mais tocou'), rota: '/relatorio-musicas' },
  ] },
  { titulo: tr('Igreja'), itens: [
    { rotulo: tr('Pessoas'), rota: '/painel/pessoas', tambem: ['/membros', '/membro-ficha'] },
    { rotulo: tr('Conversas'), rota: '/conversas', tambem: ['/conversa'] },
    { rotulo: tr('Mural de recados'), rota: '/recados' },
    { rotulo: tr('Instrumentos'), rota: '/instrumentos' },
    { rotulo: tr('Quem tocou quanto'), rota: '/relatorio-escala' },
    { rotulo: tr('Quem fez o quê'), rota: '/historico' },
  ] },
];

const dentro = (caminho: string, rota: string) => caminho === rota || caminho.startsWith(`${rota}/`);

/** O item aceso no menu. A visão geral só acende na própria tela, senão ficaria acesa em todas do painel. */
export function itemAtivo(item: ItemDoMenu, caminho: string): boolean {
  if (item.rota === '/painel') return caminho === '/painel';
  return [item.rota, ...(item.tambem ?? [])].some((r) => dentro(caminho, r));
}

/** Telas de gestão que o painel não lista no menu, mas que se abrem por dentro dele. */
const DE_DENTRO = ['/painel', '/ministerio', '/ministerio-editar', '/plano', '/agenda-igreja'];

/**
 * Se a tela aparece com o menu lateral. Quem entra em /painel continua nele pelas telas de gestão;
 * ir para uma aba do app, uma aula ou o telão sai do painel.
 */
export function segueNoPainel(antes: boolean, caminho: string): boolean {
  if (dentro(caminho, '/painel')) return true;
  if (!antes || caminho === '/ministerio') return false;
  return DE_DENTRO.some((r) => dentro(caminho, r)) || MENU.some((g) => g.itens.some((i) => itemAtivo(i, caminho)));
}

// ---------- Grade da escala ----------

export interface CelulaDaGrade { pessoas: ItemEscala[]; /** Quantas pessoas faltam para fechar a vaga (só em encontro que não passou). */ faltam: number }
export interface LinhaDaGrade { funcao: string; celulas: CelulaDaGrade[] }

/**
 * Funções nas linhas, encontros nas colunas. As da banda aparecem sempre, para dar onde clicar;
 * as técnicas e as escritas à mão, quando alguém está nelas ou quando a pessoa pede para ver.
 */
export function gradeDaEscala(cultos: Culto[], vagas: Map<string, Vaga[]>, agora: Date, comTecnica = false): LinhaDaGrade[] {
  const usadas = new Set(cultos.flatMap((c) => c.escala.map((e) => e.funcao)));
  const conhecidas: string[] = [...FUNCOES, ...FUNCOES_TECNICAS];
  const funcoes = [
    ...FUNCOES,
    ...FUNCOES_TECNICAS.filter((f) => comTecnica || usadas.has(f)),
    ...[...usadas].filter((f) => !conhecidas.includes(f)).sort((a, b) => a.localeCompare(b, 'pt-BR')),
  ];
  return funcoes.map((funcao) => ({
    funcao,
    celulas: cultos.map((c) => {
      const pessoas = c.escala.filter((e) => e.funcao === funcao);
      const quer = (c.ministerioId ? vagas.get(c.ministerioId) : undefined)?.find((v) => FUNCAO_DA_VAGA[v.instrumento] === funcao)?.quantidade ?? 0;
      const tem = pessoas.filter((e) => e.confirmacao !== 'recusado').length;
      return { pessoas, faltam: jaPassou(c, agora) ? 0 : Math.max(0, quer - tem) };
    }),
  }));
}

export const jaPassou = (c: { data: string }, agora: Date) => new Date(c.data).getTime() < agora.getTime();

export const vagasPorMinisterio = (ministerios: Ministerio[]) =>
  new Map(ministerios.flatMap((m) => (m.vagas ? [[m.id, m.vagas] as const] : [])));

/** O que chama atenção na pessoa escalada, em uma frase; nulo quando está tudo certo. */
export function alertaDaPessoa(e: ItemEscala): string | null {
  if (e.confirmacao === 'recusado') return tr('Não pode ir');
  if (e.indisponivel) return tr('Marcou que não pode nesta data');
  if (e.troca) return tr('Pediu troca');
  if (e.choque) return e.choque;
  if (e.passouDoLimite) return tr('Passa do limite por mês que a pessoa marcou');
  return null;
}

// ---------- Visão geral ----------

export interface ResumoDosEncontros { encontros: number; escalados: number; confirmados: number; semResposta: number }

/** Os números dos próximos `dias`. Quem recusou ou está em rascunho não conta como escalado; convidado de fora não responde pelo app. */
export function resumoDosEncontros(cultos: Culto[], agora: Date, dias = 14): ResumoDosEncontros {
  const fim = agora.getTime() + dias * 86_400_000;
  const proximos = cultos.filter((c) => !jaPassou(c, agora) && new Date(c.data).getTime() <= fim);
  const escala = proximos.flatMap((c) => c.escala).filter((e) => !e.convidado && !e.rascunho && e.confirmacao !== 'recusado');
  const confirmados = escala.filter((e) => e.confirmacao === 'confirmado').length;
  return { encontros: proximos.length, escalados: escala.length, confirmados, semResposta: escala.length - confirmados };
}

// ---------- Tabelas ----------

const bate = (busca: string, ...textos: string[]) => textos.some((t) => simples(t).includes(simples(busca)));

export interface LinhaPessoa { membro: Membro; ministerios: string[]; vezes: number; ultima: string | null }
export type OrdemPessoas = 'nome' | 'mais' | 'menos';

/** Junta quem está na igreja com os ministérios e com quanto tocou no período do relatório. */
export function tabelaDePessoas(membros: Membro[], ministerios: Ministerio[], relatorio: RelatorioEscala | undefined, busca: string, ordem: OrdemPessoas): LinhaPessoa[] {
  const uso = new Map(relatorio?.pessoas.map((p) => [p.membroId, p]));
  const linhas = membros.map((membro) => ({
    membro,
    ministerios: ministerios.filter((m) => m.membros.some((x) => x.membroId === membro.id)).map((m) => m.nome),
    vezes: uso.get(membro.id)?.vezes ?? 0,
    ultima: uso.get(membro.id)?.ultima ?? null,
  })).filter((l) => bate(busca, l.membro.nome, ...l.ministerios));
  const porNome = (a: LinhaPessoa, b: LinhaPessoa) => a.membro.nome.localeCompare(b.membro.nome, 'pt-BR');
  return linhas.sort((a, b) => (ordem === 'mais' ? b.vezes - a.vezes : ordem === 'menos' ? a.vezes - b.vezes : 0) || porNome(a, b));
}

export type OrdemMusicas = 'titulo' | 'mais' | 'parada';

/** Busca por título, autor ou intérprete. "parada" põe na frente o que faz mais tempo que não toca; nunca tocada vem por último. */
export function tabelaDeMusicas(musicas: Musica[], busca: string, ordem: OrdemMusicas): Musica[] {
  const vezes = (m: Musica) => m.uso?.vezesRecentes ?? 0;
  const ultima = (m: Musica) => m.uso?.ultimaVez ?? '9999';
  return musicas
    .filter((m) => bate(busca, m.titulo, ...m.autores, ...m.versoes.map((v) => v.interprete ?? '')))
    .sort((a, b) => (ordem === 'mais' ? vezes(b) - vezes(a) : ordem === 'parada' ? ultima(a).localeCompare(ultima(b)) : 0)
      || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}
