import { tr } from '@/lib/idioma';
/** Textos do aniversário. Sem React Native, para poder testar. */

/** "Ana", "Ana e Bia", "Ana, Bia e Caio". */
export function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? '';
  return `${nomes.slice(0, -1).join(', ')}${tr(' e ')}${nomes[nomes.length - 1]}`;
}

/** Mensagem para o grupo da igreja no dia do aniversário. */
export function mensagemDeParabens(nomes: string[]): string {
  const quem = juntarNomes(nomes.map((n) => n.split(' ')[0]!));
  return nomes.length > 1
    ? tr('🎂 Hoje é aniversário de {0}! Parabéns, que Deus abençoe muito a vida de vocês. 🎉', quem)
    : tr('🎂 Hoje é aniversário de {0}! Parabéns, que Deus abençoe muito a sua vida. 🎉', quem);
}

/** "MM-DD" a partir do dia e do mês digitados; null se a data não existe. */
export function montarAniversario(dia: string, mes: number | null): string | null {
  const d = Number(dia);
  if (!mes || !Number.isInteger(d) || d < 1) return null;
  const maximo = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1]!;
  if (d > maximo) return null;
  return `${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const MESES_CURTOS = [tr('jan'), tr('fev'), tr('mar'), tr('abr'), tr('mai'), tr('jun'), tr('jul'), tr('ago'), tr('set'), tr('out'), tr('nov'), tr('dez')];

/** Mensagem para o grupo: "🎉 Hoje Ana completa 2 anos servindo em Banda da noite!" (sem artigo, para não supor gênero). */
export function mensagemDeMarco(m: { nome: string; anos: number; ministerio: string }): string {
  return tr('🎉 Hoje {0} completa {1} {2} servindo em {3}! Obrigado por tudo, que Deus continue abençoando. 🙌', m.nome.split(' ')[0], m.anos, m.anos === 1 ? 'ano' : 'anos', m.ministerio);
}

/**
 * Mensagem para a conversa do ministério no dia: chama cada pessoa por "@primeiro nome" (assim ela é avisada no celular).
 * Junta quem faz aniversário e quem completa ano(s) de ministério hoje. Vazio se não há ninguém.
 */
export function parabensNaConversa(aniversarios: string[], marcos: { nome: string; anos: number }[], ministerio: string): string {
  const arroba = (n: string) => `@${n.trim().split(/\s+/)[0]}`;
  const partes: string[] = [];
  if (aniversarios.length) partes.push(tr('🎂 Parabéns, {0}! Feliz aniversário, que Deus abençoe muito.', juntarNomes(aniversarios.map(arroba))));
  for (const m of marcos) partes.push(tr('🎉 {0}, hoje faz {1} {2} que você serve em {3}. Obrigado!', arroba(m.nome), m.anos, m.anos === 1 ? 'ano' : 'anos', ministerio));
  return partes.join('\n');
}
