import type { TipoEvento } from '@mgb/contratos';
import { dataDoCulto } from './mensagem-culto';

export const TIPOS_EVENTO: { valor: TipoEvento; rotulo: string }[] = [
  { valor: 'culto', rotulo: 'Culto' },
  { valor: 'ensaio', rotulo: 'Ensaio' },
  { valor: 'evento', rotulo: 'Outro evento' },
];

const NOME: Record<TipoEvento, string> = { culto: 'Culto', ensaio: 'Ensaio', evento: 'Evento' };

/** Nome que aparece na tela: o título, se tiver; senão o tipo ("Ensaio"). */
export function nomeDoEvento(c: { tipo: TipoEvento; titulo: string | null }): string {
  return c.titulo?.trim() || NOME[c.tipo];
}

/** "dd/mm/aaaa" e "hh:mm" no fuso do aparelho, para preencher o formulário de edição. */
export function partesDaData(iso: string): { data: string; hora: string } {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return { data: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`, hora: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** Aviso para o grupo quando a liderança cancela. */
export function mensagemDeCancelamento(c: { tipo: TipoEvento; titulo: string | null; data: string; local: string | null }): string {
  const artigo = c.tipo === 'culto' && !c.titulo ? 'O culto' : c.tipo === 'ensaio' && !c.titulo ? 'O ensaio' : nomeDoEvento(c);
  return `⚠️ ${artigo} de ${dataDoCulto(c.data)}${c.local ? ` (${c.local})` : ''} foi cancelado. Quem estava na escala não precisa ir.`;
}
