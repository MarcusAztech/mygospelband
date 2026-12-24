import { tr } from '@/lib/idioma';
/*
 * O que a cor diz no teclado, no braço e no afinador, dito também com sinal e com palavras:
 * serve a quem não distingue as cores e a quem usa leitor de tela.
 */

export type EstadoNota = 'certa' | 'errada' | 'pedida';

export const SINAL_NOTA: Record<EstadoNota, string> = { certa: '✓', errada: '✕', pedida: '●' };
const FRASE: Record<EstadoNota, string> = { certa: 'certa', errada: 'errada', pedida: tr('tocar agora') };

/** `null` é a nota livre, que ninguém pediu nem tocou errado. */
export function estadoDaNota(nota: number, { alvo, acertadas, errada }: { alvo: number[]; acertadas: number[]; errada: number | null }): EstadoNota | null {
  if (nota === errada) return 'errada';
  if (acertadas.includes(nota)) return 'certa';
  return alvo.includes(nota) ? 'pedida' : null;
}

export const rotuloComEstado = (nome: string, estado: EstadoNota | null) => (estado ? `${nome}, ${FRASE[estado]}` : nome);

/** Com `tonica`, as notas acesas são o desenho de uma escala, e não um pedido para tocar. `acesa` diz o que as teclas acesas são, quando não são um pedido. */
export function rotuloNoDesenho(nome: string, estado: EstadoNota | null, nota: number, tonica: number | undefined, acesa?: string, dedo?: number): string {
  if (dedo && estado === 'pedida') return `${rotuloNoDesenho(nome, estado, nota, tonica, acesa)}, dedo ${dedo}`;
  if (acesa && estado === 'pedida') return `${nome}, ${acesa}`;
  if (tonica === undefined || estado !== 'pedida') return rotuloComEstado(nome, estado);
  return `${nome}, ${nota % 12 === tonica ? tr('dá nome à escala') : tr('da escala')}`;
}

export function rotuloDoMedidor(cents: number | null, tolerancia: number) {
  if (cents === null) return tr('Sem som');
  if (Math.abs(cents) <= tolerancia) return tr('Afinada');
  return `${cents < 0 ? tr('Baixa') : tr('Alta')}, ${Math.round(Math.abs(cents))} cents`;
}
