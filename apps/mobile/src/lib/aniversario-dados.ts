/** Textos do aniversário. Sem React Native, para poder testar. */

/** "Ana", "Ana e Bia", "Ana, Bia e Caio". */
export function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? '';
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/** Mensagem para o grupo da igreja no dia do aniversário. */
export function mensagemDeParabens(nomes: string[]): string {
  const quem = juntarNomes(nomes.map((n) => n.split(' ')[0]!));
  return nomes.length > 1
    ? `🎂 Hoje é aniversário de ${quem}! Parabéns, que Deus abençoe muito a vida de vocês. 🎉`
    : `🎂 Hoje é aniversário de ${quem}! Parabéns, que Deus abençoe muito a sua vida. 🎉`;
}

/** "MM-DD" a partir do dia e do mês digitados; null se a data não existe. */
export function montarAniversario(dia: string, mes: number | null): string | null {
  const d = Number(dia);
  if (!mes || !Number.isInteger(d) || d < 1) return null;
  const maximo = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1]!;
  if (d > maximo) return null;
  return `${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Mensagem para o grupo: "🎉 Hoje Ana completa 2 anos servindo em Banda da noite!" (sem artigo, para não supor gênero). */
export function mensagemDeMarco(m: { nome: string; anos: number; ministerio: string }): string {
  return `🎉 Hoje ${m.nome.split(' ')[0]} completa ${m.anos} ${m.anos === 1 ? 'ano' : 'anos'} servindo em ${m.ministerio}! Obrigado por tudo, que Deus continue abençoando. 🙌`;
}

/**
 * Mensagem para a conversa do ministério no dia: chama cada pessoa por "@primeiro nome" (assim ela é avisada no celular).
 * Junta quem faz aniversário e quem completa ano(s) de ministério hoje. Vazio se não há ninguém.
 */
export function parabensNaConversa(aniversarios: string[], marcos: { nome: string; anos: number }[], ministerio: string): string {
  const arroba = (n: string) => `@${n.trim().split(/\s+/)[0]}`;
  const partes: string[] = [];
  if (aniversarios.length) partes.push(`🎂 Parabéns, ${juntarNomes(aniversarios.map(arroba))}! Feliz aniversário, que Deus abençoe muito.`);
  for (const m of marcos) partes.push(`🎉 ${arroba(m.nome)}, hoje faz ${m.anos} ${m.anos === 1 ? 'ano' : 'anos'} que você serve em ${ministerio}. Obrigado!`);
  return partes.join('\n');
}
