import { IDIOMA, traduzir, type Idioma } from './index';
import { DICIONARIO } from './dicionario';

/*
 * Os contratos montam algumas frases em português (pendências da escala, "seu mês", dia fixo). Aqui elas
 * são reconhecidas pelo modelo e traduzidas. O que não casa (nomes, recados) fica como está.
 */
const fixas = (m: string) => m.replace(/\{\d\}/g, '').length;
const MODELOS = [
  '{0} não pode ir ({1})',
  '{0} marcou que não pode ({1})',
  '{0} pediu troca ({1}): ninguém assumiu ainda',
  '{0} ({1}): {2}',
  '{0} ({1}): passa do tanto de vezes por mês que topa tocar',
  'falta {0}',
  '{0} pessoas sem resposta',
  'Em {0} você ainda não está em nenhum encontro.',
  'Em {0} você está em 1 encontro.',
  'Em {0} você está em {1} encontros.',
  'Passa das {0} vezes que você topa: dá para pedir troca.',
  'Você pediu pelo menos {0}: o rodízio põe você na frente da fila.',
  'Todo {0}',
  'Toda {0}',
  'Todo {0}º {1} do mês',
  'Toda {0}ª {1} do mês',
  'Último {0} do mês',
  'Última {0} do mês',
  '{0}, de manhã',
  '{0}, à tarde',
  '{0}, à noite',
  '{0}, das {1} às {2}',
  '{0}/{1} confirmados',
].sort((a, b) => fixas(b) - fixas(a)).map((chave) => ({
  chave,
  padrao: new RegExp(`^${chave.split(/\{\d\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`),
}));

export function prontaEm(idioma: Idioma, texto: string): string {
  if (idioma === 'pt') return texto;
  if (Object.hasOwn(DICIONARIO, texto)) return traduzir(idioma, texto, []);
  for (const { chave, padrao } of MODELOS) {
    const partes = padrao.exec(texto);
    if (partes) return traduzir(idioma, chave, partes.slice(1).map((p) => prontaEm(idioma, p)));
  }
  // Duas frases seguidas ("Em maio você está em 1 encontro. Chegou no seu limite…").
  const frases = texto.split(/(?<=\.)\s+/);
  return frases.length > 1 ? frases.map((f) => prontaEm(idioma, f)).join(' ') : texto;
}

export const trPronta = (texto: string) => prontaEm(IDIOMA, texto);
