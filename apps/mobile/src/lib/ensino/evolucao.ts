import type { InstrumentoEnsino, TreinoFeito } from '@mgb/contratos';

/** Contas do histórico de treinos, sem React, para poder testar. */

const MOSTRAR = 10;
/** Uma parte só é "a fraca" se pesa em mais de uma das últimas passadas e fica abaixo desta média. */
const ULTIMAS = 3;
const PARTE_BOA = 85;

/** `feitos` vem do mais novo para o mais antigo. Nulo quando ainda não há treino desse tipo. */
export function evolucao(feitos: TreinoFeito[], instrumento: InstrumentoEnsino, inteira: boolean):
  { notas: number[]; frase: string; parteFraca: string | null } | null {
  const lista = feitos.filter((f) => f.instrumento === instrumento && f.inteira === inteira);
  if (lista.length === 0) return null;
  const agora = lista[0]!.nota;
  const melhor = Math.max(...lista.map((f) => f.nota));
  return {
    notas: lista.slice(0, MOSTRAR).map((f) => f.nota).reverse(),
    frase: lista.length === 1 ? `Primeiro treino guardado: ${agora}. Volte amanhã e compare.`
      : `Você começou com ${lista.at(-1)!.nota} e no último fez ${agora}. Sua melhor nota é ${melhor}.`,
    parteFraca: parteFraca(lista.slice(0, ULTIMAS)),
  };
}

function parteFraca(passadas: TreinoFeito[]): string | null {
  const porParte = new Map<string, { soma: number; notas: number; passadas: Set<string> }>();
  for (const f of passadas) {
    for (const p of f.partes) {
      if (p.nota === null) continue;
      // "Refrão (1 de 2)" e "Refrão (2 de 2)" são a mesma parte.
      const nome = p.nome.replace(/ \(\d+ de \d+\)$/, '');
      const d = porParte.get(nome) ?? { soma: 0, notas: 0, passadas: new Set() };
      porParte.set(nome, { soma: d.soma + p.nota, notas: d.notas + 1, passadas: d.passadas.add(f.id) });
    }
  }
  const [pior] = [...porParte].filter(([, d]) => d.passadas.size > 1).map(([nome, d]) => ({ nome, media: d.soma / d.notas }))
    .sort((a, b) => a.media - b.media);
  return pior && pior.media < PARTE_BOA ? pior.nome : null;
}
