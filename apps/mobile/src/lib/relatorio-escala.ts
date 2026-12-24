import { tr } from '@/lib/idioma';
import type { RelatorioEscala } from '@mgb/contratos';

type Pessoa = RelatorioEscala['pessoas'][number];

export const PERIODOS = [
  { valor: '30', rotulo: tr('30 dias') },
  { valor: '90', rotulo: '3 meses' },
  { valor: '180', rotulo: '6 meses' },
  { valor: '365', rotulo: '1 ano' },
] as const;

const vezes = (n: number) => (n === 1 ? tr('1 vez') : tr('{0} vezes', n));

/** "Tocou 3 vezes: Voz (2), Violão" ou "Não tocou no período". */
export function fraseDaPessoa(p: Pessoa): string {
  if (p.vezes === 0) return tr('Não tocou no período');
  const funcoes = p.funcoes.map((f) => (f.vezes > 1 ? `${tr(f.funcao)} (${f.vezes})` : tr(f.funcao))).join(', ');
  return tr('Tocou {0}: {1}', vezes(p.vezes), funcoes);
}

/** Respostas resumidas, sem as que são zero. */
export function respostasDaPessoa(p: Pessoa): string[] {
  const r: string[] = [];
  if (p.confirmou) r.push(`${p.confirmou} confirmou`);
  if (p.recusou) r.push(tr('{0} não pôde', p.recusou));
  if (p.semResposta) r.push(tr('{0} sem resposta', p.semResposta));
  if (p.faltou) r.push(tr('faltou {0}', p.faltou === 1 ? tr('1 vez') : tr('{0} vezes', p.faltou)));
  return r;
}

/** Quem está acima do dobro da média de quem tocou: risco de cansar. */
export function sobrecarregados(r: RelatorioEscala): Set<string> {
  const ativos = r.pessoas.filter((p) => p.vezes > 0);
  if (ativos.length < 3) return new Set();
  const media = ativos.reduce((s, p) => s + p.vezes, 0) / ativos.length;
  return new Set(ativos.filter((p) => p.vezes >= Math.max(3, media * 2)).map((p) => p.membroId));
}

/** Resumo do Tico no topo da tela. */
export function resumoDoTico(r: RelatorioEscala): string {
  if (r.cultos === 0) return tr('Nenhum culto nesse período. Quando tiver escala, eu conto quem tocou quanto.');
  const parados = r.pessoas.filter((p) => p.vezes === 0).length;
  const muito = sobrecarregados(r).size;
  const partes = [tr('{0} no período.', r.cultos === 1 ? tr('1 culto') : tr('{0} cultos', r.cultos))];
  if (muito) partes.push(tr('{0} tocando demais: dá um descanso.', muito === 1 ? tr('1 pessoa está') : tr('{0} pessoas estão', muito)));
  if (parados) partes.push(tr('{0}: chama pro rodízio.', parados === 1 ? tr('1 pessoa não tocou') : tr('{0} pessoas não tocaram', parados)));
  if (!muito && !parados) partes.push(tr('Rodízio equilibrado. Assim que eu gosto.'));
  return partes.join(' ');
}
