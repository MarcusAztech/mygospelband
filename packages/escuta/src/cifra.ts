import type { Analise } from './analisar.js';
import type { Compasso } from './partes.js';

const POR_LINHA = 4;

/** Um compasso: "G", ou "G D" quando troca no meio. Sem acorde, "%". */
const escrever = (c: Compasso) => c.acordes.map((a) => a.nome).join(' ') || '%';

/**
 * Rascunho no formato que o app já lê: "[Refrão]" e os acordes, um compasso entre barras. Parte repetida logo em seguida
 * vira "[Refrão 2x]". Não há letra: a pessoa escreve embaixo.
 */
export function rascunhoDaCifra(a: Pick<Analise, 'compassos' | 'partes'>): string {
  const blocos: { nome: string; corpo: string; vezes: number }[] = [];
  for (const p of a.partes) {
    const textos = a.compassos.slice(p.compasso, p.compasso + p.compassos).map(escrever);
    const linhas: string[] = [];
    for (let i = 0; i < textos.length; i += POR_LINHA) linhas.push(`| ${textos.slice(i, i + POR_LINHA).join(' | ')} |`);
    const corpo = linhas.join('\n');
    const ultimo = blocos.at(-1);
    if (ultimo?.nome === p.nome && ultimo.corpo === corpo) ultimo.vezes += 1;
    else blocos.push({ nome: p.nome, corpo, vezes: 1 });
  }
  return blocos.map((b) => `[${b.nome}${b.vezes > 1 ? ` ${b.vezes}x` : ''}]\n${b.corpo}`).join('\n\n');
}
