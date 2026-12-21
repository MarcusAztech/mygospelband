import type { EstadoPreparo, PessoaProntidao, ProntidaoCulto } from '@mgb/contratos';

export const ESTADOS: { valor: EstadoPreparo; rotulo: string }[] = [
  { valor: 'nao_comecei', rotulo: 'Não comecei' },
  { valor: 'treinando', rotulo: 'Treinando' },
  { valor: 'pronta', rotulo: 'Pronta' },
];

export const juntar = (nomes: string[]) =>
  (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

export const faltaTreinar = (p: PessoaProntidao) => p.musicas.filter((m) => m.estado !== 'pronta');

/** Resumo em uma frase para a liderança. */
export function fraseDaEquipe({ percentual, pessoas }: ProntidaoCulto): string {
  if (pessoas.length === 0) return 'Escale a equipe para acompanhar quem já está pronto.';
  if (percentual === null) return 'Escolha as músicas do culto para a equipe marcar o que já sabe.';
  const devendo = pessoas.filter((p) => faltaTreinar(p).length > 0);
  if (devendo.length === 0) return 'Equipe 100% pronta. Agora é só não correr no tempo.';
  const quem = devendo.length === 1
    ? `${devendo[0]!.nome.split(' ')[0]} precisa treinar ${juntar(faltaTreinar(devendo[0]!).map((m) => m.titulo))}.`
    : `${devendo.length} pessoas ainda têm música para treinar.`;
  return `Sua equipe está ${percentual}% pronta. ${quem}`;
}
