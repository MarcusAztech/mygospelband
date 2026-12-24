import { tr, LOCALE } from '@/lib/idioma';
import { MAX_AULAS_INDICADAS, type AulaIndicada, type AulasDoCulto, type IndicacaoEmGrupo, type InstrumentoEnsino, type MembroDoMinisterio, type MinhasAulasIndicadas, type Trilha } from '@mgb/contratos';

const diaMes = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const primeiroNome = (nome: string | null) => nome?.split(' ')[0] ?? null;

/** O que a liderança vê de cada pedido: feita ou não. A nota não chega aqui. */
export function situacaoDaIndicada({ feitaEm, criadoEm, indicadaPor }: AulaIndicada): string {
  if (feitaEm) return tr('Feita em {0}', diaMes(feitaEm));
  const quem = primeiroNome(indicadaPor);
  return tr('Ainda não fez · pedida em {0}{1}', diaMes(criadoEm), quem ? tr(' por {0}', quem) : '');
}

/** Embaixo do título, para quem recebeu. */
export function subtituloDaMinha({ indicadaPor, recado, igreja }: MinhasAulasIndicadas['itens'][number], variasIgrejas: boolean): string {
  const quem = primeiroNome(indicadaPor) ?? tr('Liderança');
  return `${recado ? `${quem}: "${recado}"` : `${quem} indicou`}${variasIgrejas ? ` · ${igreja}` : ''}`;
}

/** Aulas do módulo que ainda não estão pedidas em aberto. */
export function aulasParaIndicar(trilhas: Trilha[], instrumento: InstrumentoEnsino, moduloId: string, indicadas: AulaIndicada[]) {
  const abertas = new Set(indicadas.filter((i) => !i.feitaEm).map((i) => i.aulaId));
  const modulo = trilhas.find((t) => t.instrumento === instrumento)?.modulos.find((m) => m.id === moduloId);
  return modulo?.aulas.filter((a) => !abertas.has(a.id)) ?? [];
}

/** Quem já vem marcado ao indicar para um grupo. */
export const quemToca = (pessoas: readonly { membroId: string; instrumentos: readonly MembroDoMinisterio['instrumentos'][number][] }[], instrumento: InstrumentoEnsino) =>
  pessoas.filter((p) => p.instrumentos.includes(instrumento)).map((p) => p.membroId);

export function fraseDoGrupo({ indicadas, puladas }: IndicacaoEmGrupo): string {
  return [
    indicadas === 0 ? tr('Ninguém novo recebeu.') : tr('Indicada para {0}.', indicadas === 1 ? tr('1 pessoa') : tr('{0} pessoas', indicadas)),
    ...puladas.map((p) => (p.motivo === 'ja_indicada' ? tr('{0} já tinha esta aula por fazer.', p.nome) : tr('{0} já está com {1} aulas por fazer.', p.nome, MAX_AULAS_INDICADAS))),
  ].join(' ');
}

type AulaDoCulto = AulasDoCulto['itens'][number];

/** Uma frase por música: '"Título" tem Bm.' */
export const porQueAAula = ({ musicas }: AulaDoCulto) => musicas.map((m) => m.motivo.replace(/^Esta música/, `"${m.titulo}"`));

/** Quem ainda não recebeu esta aula da liderança. */
export const faltaIndicar = ({ pessoas }: AulaDoCulto) => pessoas.filter((p) => !p.situacao).map((p) => p.membroId);

export const resumoDaAula = ({ situacao }: AulaDoCulto['pessoas'][number]) =>
  (situacao === 'feita' ? 'fez' : situacao === 'indicada' ? 'indicada' : tr('ainda não indicada'));

export const recadoDoCulto = (data: string) => tr('Para o culto de {0}.', diaMes(data));
