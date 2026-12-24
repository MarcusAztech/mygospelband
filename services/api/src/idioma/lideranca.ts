import { AVISOS } from './avisos.js';
import { LIDERANCA } from './lideranca-frases.js';
import { criarTradutor } from './push.js';

const traduzirFraseDaLideranca = criarTradutor({ ...AVISOS, ...LIDERANCA });

/** Uma frase da liderança; o que vem depois de "Nome: " (ministério, pessoa, data) é traduzido sem mexer no nome. */
export function traduzirDaLideranca(texto: string, coluna: 0 | 1): string {
  const inteira = traduzirFraseDaLideranca(texto, coluna);
  if (inteira !== texto) return inteira;
  const doisPontos = texto.indexOf(': ');
  if (doisPontos < 0) return texto;
  const antes = texto.slice(0, doisPontos);
  return `${traduzirFraseDaLideranca(antes, coluna)}: ${traduzirDaLideranca(texto.slice(doisPontos + 2), coluna)}`;
}

/** O resumo semanal linha a linha. O que alguém escreveu em "Melhorar:" fica como está. */
export function traduzirResumo(m: { assunto: string; texto: string }, coluna: 0 | 1): { assunto: string; texto: string } {
  const linha = (l: string) => {
    const melhorar = '   Melhorar: ';
    if (l.startsWith(melhorar)) return `   ${coluna === 0 ? 'Mejorar' : 'Improve'}: ${l.slice(melhorar.length)}`;
    if (l.startsWith('Oi, ')) return `${coluna === 0 ? '¡Hola' : 'Hi'}, ${l.slice(4)}`;
    if (l.startsWith('• ')) return `• ${traduzirDaLideranca(l.slice(2), coluna)}`;
    // Quem toca: "Baixo: Ana ✓, Voz: Bia ⏳".
    if (/ [✓⏳✗](, |$)/.test(l)) return l.split(', ').map((p) => traduzirDaLideranca(p, coluna)).join(', ');
    return traduzirDaLideranca(l, coluna);
  };
  return { assunto: traduzirDaLideranca(m.assunto, coluna), texto: m.texto.split('\n').map(linha).join('\n') };
}
