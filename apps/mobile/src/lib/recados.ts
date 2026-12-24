import { LOCALE, tr } from '@/lib/idioma';
import type { Recado } from '@mgb/contratos';

const DIA = 86_400_000;

/**
 * Para a tela Hoje: os não lidos das últimas duas semanas vêm primeiro (até três);
 * completa com os fixados e os da última semana, no máximo dois no total quando tudo já foi lido.
 */
export function recadosDoHoje(todos: Recado[], agora: Date): Recado[] {
  const itens = todos.filter((r) => !r.agendadoPara);
  const idade = (r: Recado) => agora.getTime() - new Date(r.criadoEm).getTime();
  const naoLidos = itens.filter((r) => r.lido === false && (r.fixado || idade(r) < 14 * DIA)).slice(0, 3);
  const resto = itens.filter((r) => !naoLidos.includes(r) && (r.fixado || idade(r) < 7 * DIA));
  return [...naoLidos, ...resto].slice(0, Math.max(2, naoLidos.length));
}

/** Quantos recados ainda não foram abertos (a conta só sabe isso quando a API diz `lido`). */
export function recadosNaoLidos(itens: Recado[]): number {
  return itens.filter((r) => r.lido === false && !r.agendadoPara).length;
}

/** "agora há pouco", "há 3 h", "ontem", "há 4 dias" ou "12/12". */
export function quandoFoi(iso: string, agora: Date): string {
  const d = new Date(iso);
  const ms = agora.getTime() - d.getTime();
  if (ms < 60 * 60_000) return tr('agora há pouco');
  if (ms < DIA && d.getDate() === agora.getDate()) return tr('há {0} h', Math.floor(ms / 3_600_000));
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const dias = Math.ceil((meiaNoite - d.getTime()) / DIA);
  if (dias <= 1) return tr('ontem');
  if (dias < 7) return tr('há {0} dias', dias);
  return d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' });
}

/** Amanhã em "dd/mm/aaaa", para sugerir no agendamento. */
export function amanha(agora = new Date()): string {
  const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** "sex 26/12 às 08:00" para a etiqueta do recado agendado. */
export function quandoAgendado(iso: string): string {
  const d = new Date(iso);
  const dia = d.toLocaleDateString(LOCALE, { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '').replace(',', '');
  return tr('{0} às {1}', dia, `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
}

/** Texto para repassar o recado no grupo do WhatsApp (com o nome da igreja e de quem escreveu, quando há). */
export function recadoParaGrupo(r: Pick<Recado, 'texto' | 'autor' | 'ministerio'>, igreja?: string): string {
  const titulo = `${igreja ? tr('📢 Recado da {0}', igreja) : tr('📢 Recado')}${r.ministerio ? tr(' para o {0}', r.ministerio.nome) : ''}`;
  return `${titulo}\n\n${r.texto.trim()}${r.autor ? `\n\n— ${r.autor.nome}` : ''}`;
}

/** Os ministérios que aparecem nos recados (sem repetir, em ordem de nome), para filtrar o mural. */
export function ministeriosDosRecados(itens: Pick<Recado, 'ministerio'>[], ja: { id: string; nome: string }[] = []): { id: string; nome: string }[] {
  const mapa = new Map(ja.map((m) => [m.id, m]));
  for (const r of itens) if (r.ministerio) mapa.set(r.ministerio.id, { id: r.ministerio.id, nome: r.ministerio.nome });
  return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
