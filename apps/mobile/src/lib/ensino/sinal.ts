/*
 * O que a cor diz no teclado, no braço e no afinador, dito também com sinal e com palavras:
 * serve a quem não distingue as cores e a quem usa leitor de tela.
 */

export type EstadoNota = 'certa' | 'errada' | 'pedida';

export const SINAL_NOTA: Record<EstadoNota, string> = { certa: '✓', errada: '✕', pedida: '●' };
const FRASE: Record<EstadoNota, string> = { certa: 'certa', errada: 'errada', pedida: 'tocar agora' };

/** `null` é a nota livre, que ninguém pediu nem tocou errado. */
export function estadoDaNota(nota: number, { alvo, acertadas, errada }: { alvo: number[]; acertadas: number[]; errada: number | null }): EstadoNota | null {
  if (nota === errada) return 'errada';
  if (acertadas.includes(nota)) return 'certa';
  return alvo.includes(nota) ? 'pedida' : null;
}

export const rotuloComEstado = (nome: string, estado: EstadoNota | null) => (estado ? `${nome}, ${FRASE[estado]}` : nome);

export function rotuloDoMedidor(cents: number | null, tolerancia: number) {
  if (cents === null) return 'Sem som';
  if (Math.abs(cents) <= tolerancia) return 'Afinada';
  return `${cents < 0 ? 'Baixa' : 'Alta'}, ${Math.round(Math.abs(cents))} cents`;
}
