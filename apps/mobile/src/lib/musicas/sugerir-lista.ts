import type { Musica, Tema } from '@mgb/contratos';
import { textoSugestao, versaoPrincipal } from './dados';

/** Sugere músicas para um culto com o que o app já sabe. Conta simples e explicável, sem IA e sem React. */

export interface Pedido {
  data: Date;
  quantas: number;
  tema: Tema | null;
  /** Já estão na lista: ficam, e a sugestão completa o que falta. */
  jaTem: string[];
  /** 0 = a melhor sugestão; cada número seguinte embaralha um pouco. */
  vez: number;
}
export interface Escolhida { musica: Musica; motivo: string }

const DIA = 86_400_000;
/** Músicas de época ou de público próprio só entram na época certa ou quando a pessoa pede o tema. */
const NA_EPOCA: Partial<Record<string, (d: Date) => boolean>> = {
  natal: (d) => d.getMonth() === 11 && d.getDate() <= 26,
  pascoa: (d) => d.getMonth() === 2 || d.getMonth() === 3,
  infantil: () => false,
};

/** Número entre 0 e 1 que é sempre o mesmo para o mesmo texto. */
function sorte(texto: string): number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function avaliar(m: Musica, p: Pedido): Escolhida & { pontos: number } {
  const pedidos = m.sugestao?.por.length ?? 0;
  const dias = m.uso?.ultimaVez ? Math.round((p.data.getTime() - new Date(m.uso.ultimaVez).getTime()) / DIA) : null;
  // O próprio culto conta como "próxima vez" quando a música já estava salva nele.
  const emOutro = m.uso?.proximaVez && Math.abs(new Date(m.uso.proximaVez).getTime() - p.data.getTime()) >= DIA;
  let pontos = Math.min(m.uso?.vezesRecentes ?? 0, 5) * 2 + (dias === null ? 10 : (Math.min(dias, 90) / 90) * 40);
  if (pedidos) pontos += 40 + Math.min(pedidos, 3) * 10;
  if (dias !== null && dias < 14) pontos -= 60;
  if (emOutro) pontos -= 60;
  if (p.vez > 0) pontos += sorte(`${m.id}:${p.vez}`) * 45;
  const semanas = dias === null ? 0 : Math.floor(dias / 7);
  const motivo = textoSugestao(m.sugestao)
    ?? (dias === null ? 'Ainda não tocada nos cultos do app' : semanas >= 2 ? `Vai fazer ${semanas} semanas sem tocar` : 'Tocada há pouco tempo');
  return { musica: m, motivo, pontos };
}

/** Celebração e andamento rápido primeiro, adoração e lento no fim. */
function energia(m: Musica): number {
  return (versaoPrincipal(m)?.bpm ?? m.bpm ?? 90) + (m.temas.includes('celebracao') ? 40 : 0) - (m.temas.includes('adoracao') ? 20 : 0);
}

/** Só músicas que a igreja cadastrou ou já toca. Pode devolver menos do que o pedido. */
export function sugerirLista(lista: Musica[], p: Pedido): Escolhida[] {
  const faltam = p.quantas - p.jaTem.length;
  if (faltam <= 0) return [];
  return lista
    .filter((m) => (m.camada === 'igreja' || m.versoes.some((v) => v.daIgreja)) && !p.jaTem.includes(m.id))
    // A que a banda ainda aprende só entra quando a liderança decide.
    .filter((m) => !m.situacao)
    .filter((m) => (p.tema ? m.temas.includes(p.tema) : m.temas.every((t) => NA_EPOCA[t]?.(p.data) ?? true)))
    .map((m) => avaliar(m, p))
    .sort((a, b) => b.pontos - a.pontos || a.musica.titulo.localeCompare(b.musica.titulo))
    .slice(0, faltam)
    .sort((a, b) => energia(b.musica) - energia(a.musica))
    .map(({ musica, motivo }) => ({ musica, motivo }));
}
