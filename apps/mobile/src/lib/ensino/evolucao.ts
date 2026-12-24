import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino, TreinoFeito } from '@mgb/contratos';
import { nomeDaParte } from './trecho';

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
    frase: lista.length === 1 ? tr('Primeiro treino guardado: {0}. Volte amanhã e compare.', agora)
      : tr('Você começou com {0} e no último fez {1}. Sua melhor nota é {2}.', lista.at(-1)!.nota, agora, melhor),
    parteFraca: parteFraca(lista.slice(0, ULTIMAS)),
  };
}

function parteFraca(passadas: TreinoFeito[]): string | null {
  const porParte = new Map<string, { soma: number; notas: number; passadas: Set<string> }>();
  for (const f of passadas) {
    for (const p of f.partes) {
      if (p.nota === null) continue;
      const nome = nomeDaParte(p.nome);
      const d = porParte.get(nome) ?? { soma: 0, notas: 0, passadas: new Set() };
      porParte.set(nome, { soma: d.soma + p.nota, notas: d.notas + 1, passadas: d.passadas.add(f.id) });
    }
  }
  const [pior] = [...porParte].filter(([, d]) => d.passadas.size > 1).map(([nome, d]) => ({ nome, media: d.soma / d.notas }))
    .sort((a, b) => a.media - b.media);
  return pior && pior.media < PARTE_BOA ? pior.nome : null;
}
