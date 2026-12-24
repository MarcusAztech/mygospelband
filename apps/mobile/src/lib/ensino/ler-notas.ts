import { tr } from '@/lib/idioma';
import { type Clave, LINHA_DE_BAIXO, midiEscrito, type NivelOuvido, type NotaEscrita } from '@mgb/contratos';

/** Regras da leitura de notas no app, sem som nem tela. Posição na pauta: 0 é a linha de baixo, 1 o espaço acima dela, 8 a linha de cima. */

export const posicao = ({ passo }: NotaEscrita, clave: Clave) => passo - LINHA_DE_BAIXO[clave];

/** `erros`: quantas vezes errou a nota da vez. `deprimeira`: uma por nota já lida. */
export interface Leitura { em: number; erros: number; errada: number | null; deprimeira: boolean[] }
export const COMECO: Leitura = { em: 0, erros: 0, errada: null, deprimeira: [] };

export const lerTecla = (e: Leitura, tecla: number, notas: NotaEscrita[]) => andar(e, tecla, notas.map(midiEscrito));

/** Uma nota tocada por vez, na ordem de `alvos`: a certa anda, a errada fica no lugar. */
export function andar(e: Leitura, tecla: number, alvos: number[], igual = (a: number, b: number) => a === b): Leitura {
  const alvo = alvos[e.em];
  if (alvo === undefined) return e;
  if (!igual(tecla, alvo)) return { ...e, erros: e.erros + 1, errada: tecla };
  return { em: e.em + 1, erros: 0, errada: null, deprimeira: [...e.deprimeira, e.erros === 0] };
}

export const notaDaLeitura = ({ deprimeira }: Leitura, total: number) => Math.round((deprimeira.filter(Boolean).length / total) * 100);

/** Linhas curtas que a nota de fora da pauta precisa, da mais perto para a mais longe. */
export function suplementares(pos: number): number[] {
  const linhas: number[] = [];
  for (let l = -2; l >= pos; l -= 2) linhas.push(l);
  for (let l = 10; l <= pos; l += 2) linhas.push(l);
  return linhas;
}

/** O lugar em palavras: vale de dica e de leitura de tela, sem dizer o nome da nota. */
export function ondeFica(nota: NotaEscrita, clave: Clave): string {
  const pos = posicao(nota, clave);
  const lado = pos < 0 ? 'abaixo' : 'acima';
  const fora = pos < 0 ? -pos : pos - 8;
  const lugar = fora <= 0 || (pos >= 0 && pos <= 8) ? (pos % 2 === 0 ? `na ${pos / 2 + 1}ª linha` : tr('no {0}º espaço', (pos + 1) / 2))
    : fora === 1 ? tr('logo {0} da pauta', lado)
      : fora % 2 === 0 ? tr('na {0}ª linha extra {1} da pauta', fora / 2, lado) : tr('{0} da {1}ª linha extra {2} da pauta', lado, (fora - 1) / 2, lado);
  return `${lugar}${nota.acidente === 1 ? tr(', com sustenido') : nota.acidente === -1 ? tr(', com bemol') : ''}`;
}

export const teclasDaLeitura = (notas: NotaEscrita[]) => [60, ...notas.map(midiEscrito)];

export const NOME_CLAVE: Record<Clave, string> = { sol: tr('Clave de sol'), fa: tr('Clave de fá') };
/** Como achar qualquer nota a partir do desenho da clave. */
export const DICA_CLAVE: Record<Clave, string> = {
  sol: tr('A volta da clave abraça a 2ª linha: ali é o Sol. De linha para espaço, a nota anda uma tecla branca.'),
  fa: tr('Os dois pontos abraçam a 4ª linha: ali é o Fá. De linha para espaço, a nota anda uma tecla branca.'),
};

export const NIVEIS_LEITURA: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Cinco notas na clave de sol, do Dó ao Sol.') },
  2: { nome: tr('Normal'), explica: tr('Uma oitava em cada clave, de sol e de fá.') },
  3: { nome: tr('Difícil'), explica: tr('Linhas extras, sustenidos e bemóis nas duas claves.') },
};
