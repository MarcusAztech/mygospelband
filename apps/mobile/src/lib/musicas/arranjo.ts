import { tr } from '@/lib/idioma';
import { comArranjo, type ParteMapa, type Repertorio, type SalvarVersao, type VersaoMusica } from '@mgb/contratos';
import { paraVersao, rascunhoDaVersao } from './rascunhos';
import { semMomentos } from './trechos-do-video';

/** Arranjo de uma música só para um repertório: outra ordem das partes, sem mexer na versão da igreja. */

export const MAXIMO_DE_PARTES = 40;

/** Põe a parte no fim, com os compassos, a luz e quem toca que ela já tem na versão. */
export function porNoFim(arranjo: ParteMapa[], parte: string, daVersao: ParteMapa[]): ParteMapa[] {
  if (arranjo.length >= MAXIMO_DE_PARTES) return arranjo;
  const base = daVersao.find((p) => p.parte === parte);
  return [...arranjo, ...(base ? semMomentos([{ ...base, vezes: 1 }]) : [{ parte, vezes: 1 }])];
}

/** O tom muda no começo desta parte e fica assim dali em diante. Zero tira a marca. */
export const mudarTomNaParte = (arranjo: ParteMapa[], n: number, semitons: number): ParteMapa[] => arranjo.map((p, k) => {
  if (k !== n) return p;
  const { mudaTom: _antes, ...resto } = p;
  return semitons ? { ...resto, mudaTom: semitons } : resto;
});

/** A mudança de tom é só do encontro: a letra da versão já está escrita no tom dela. */
export const semMudarTom = (arranjo: ParteMapa[]): ParteMapa[] => arranjo.map(({ mudaTom: _t, ...p }) => p);

/** Compara o que a banda percebe, sem depender da ordem dos campos. */
const retrato = (mapa: ParteMapa[]) => JSON.stringify(mapa.map((p) => [p.parte, p.vezes, p.observacao || null, p.compassos ?? null, p.cena ?? null, p.tocam ?? null, p.mudaTom ?? null]));

/** Voltou a ser igual ao da versão, ou ficou vazio: não é arranjo próprio, e segue a versão se ela mudar. */
export const arranjoOuNulo = (arranjo: ParteMapa[], daVersao: ParteMapa[]): ParteMapa[] | null =>
  (arranjo.length === 0 || retrato(arranjo) === retrato(daVersao) ? null : arranjo);

/** A versão com esta ordem no lugar do mapa dela, para guardar. O resto do cadastro fica como está. */
export const versaoComOArranjo = (versao: VersaoMusica, arranjo: ParteMapa[]): SalvarVersao => paraVersao(rascunhoDaVersao(comArranjo(versao, semMudarTom(arranjo))))!;

export interface ArranjoUsado { arranjo: ParteMapa[]; /** Nome do repertório pronto; nulo quando foi num encontro. */ nome: string | null; data: string | null }

/** Os arranjos que esta versão já teve em outros repertórios, do encontro mais novo ao mais antigo, cada um uma vez. */
export function arranjosUsados(lista: Repertorio[], versaoId: string, atual: ParteMapa[], maximo = 4): ArranjoUsado[] {
  const vistos = new Set([retrato(atual)]);
  return [...lista].sort((a, b) => (b.cultoData ?? '').localeCompare(a.cultoData ?? ''))
    .flatMap((r) => r.itens.flatMap((i) => (i.arranjo && i.versao?.id === versaoId ? [{ arranjo: i.arranjo, nome: r.cultoId ? null : r.nome, data: r.cultoData }] : [])))
    .filter((u) => !vistos.has(retrato(u.arranjo)) && !!vistos.add(retrato(u.arranjo))).slice(0, maximo);
}

/** Muda um item da lista. O arranjo é das partes de uma versão: com outra versão, ele sai. */
export const mudarItem = <T extends { versaoId: string | null; arranjo: ParteMapa[] | null }>(item: T, mudanca: Partial<T>): T => {
  const novo = { ...item, ...mudanca };
  return novo.versaoId === item.versaoId ? novo : { ...novo, arranjo: null };
};

/** Por que a letra não seguiu o arranjo do encontro. Nulo quando seguiu ou não há arranjo. */
export const avisoDaOrdem = (fora: string[] | undefined): string | null => (fora?.length
  ? tr('A letra e a cifra estão como na versão, sem seguir o arranjo. Falta pôr no mapa da versão: {0}.', fora.join(', '))
  : null);
