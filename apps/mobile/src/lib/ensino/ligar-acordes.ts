import { tr } from '@/lib/idioma';
import type { TrocaParaLigar } from '@mgb/contratos';

type Ligacao = TrocaParaLigar['ligacoes'][number];

export interface EstadoDaLigacao {
  /** 0 falta a saída, 1 falta a ligação, 2 falta a chegada, 3 pronta. */
  passo: 0 | 1 | 2 | 3;
  erros: number;
  escolhida: Ligacao | null;
  aviso: string | null;
}

export const COMECO_DA_LIGACAO: EstadoDaLigacao = { passo: 0, erros: 0, escolhida: null, aviso: null };

const mesma = (a: number, b: number) => (a - b) % 12 === 0;

/** Vale qualquer oitava. Só a escolha da ligação conta erro: a saída e a chegada o app já mostra. */
export function tocarLigacao(e: EstadoDaLigacao, nota: number, { de, para, ligacoes }: TrocaParaLigar): EstadoDaLigacao {
  if (e.passo === 3) return e;
  if (e.passo === 0) return mesma(nota, de.nota) ? { ...e, passo: 1, aviso: null } : { ...e, aviso: tr('Comece em {0}.', de.nome) };
  if (e.passo === 1) {
    const escolhida = ligacoes.find((l) => mesma(nota, l.nota));
    if (escolhida) return { ...e, passo: 2, escolhida, aviso: null };
    if (mesma(nota, de.nota)) return { ...e, aviso: null };
    if (mesma(nota, para.nota)) return { ...e, aviso: tr('Antes de {0}, toque uma nota que leve até lá.', para.nome) };
    return { ...e, erros: e.erros + 1, aviso: tr('Essa não leva até {0} neste tom. Procure uma vizinha de {1}.', para.nome, para.nome) };
  }
  if (mesma(nota, para.nota)) return { ...e, passo: 3, aviso: null };
  // A mesma nota ainda soando no microfone não é um engano.
  return { ...e, aviso: mesma(nota, e.escolhida!.nota) ? null : tr('Agora chegue em {0}.', para.nome) };
}

export const explicarLigacao = ({ nome, distancia }: Ligacao, { para }: TrocaParaLigar) =>
  tr('{0} fica {1} {2} de {3}.', nome, Math.abs(distancia) === 1 ? tr('meio tom') : tr('um tom'), distancia < 0 ? 'abaixo' : 'acima', para.nome);

export function outrasLigacoes({ para, ligacoes }: TrocaParaLigar, escolhida: Ligacao): string | null {
  const outras = ligacoes.filter((l) => l.nota !== escolhida.nota).map((l) => l.nome);
  if (!outras.length) return null;
  const lista = outras.length === 1 ? outras[0] : `${outras.slice(0, -1).join(', ')}${tr(' e ')}${outras.at(-1)}`;
  return tr('Também {0} até {1}: {2}.', outras.length === 1 ? 'leva' : 'levam', para.nome, lista);
}

/** De primeira vale 100; pedir para ver as notas zera a troca. */
export const notaDaLigacao = (erros: number, viu: boolean) => (viu ? 0 : Math.max(10, 100 - erros * 30));
