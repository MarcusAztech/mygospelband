import { tr } from '@/lib/idioma';
import { TEMAS, type Musica } from '@mgb/contratos';
import { andamentoDaMusica, ROTULO_ANDAMENTO, type Andamento } from './andamento';
import { emUso, NOME_TEMA, nossa } from './dados';

export interface Fatia { chave: string; nome: string; musicas: Musica[]; tocadas: number }
export interface Equilibrio { total: number; momentos: Fatia[]; semNenhuma: string[]; semMomento: number; andamentos: Fatia[]; semAndamento: number }

const porNome = (a: Musica, b: Musica) => (b.uso?.vezesRecentes ?? 0) - (a.uso?.vezesRecentes ?? 0) || a.titulo.localeCompare(b.titulo, 'pt-BR');
const fatia = (chave: string, nome: string, musicas: Musica[]): Fatia =>
  ({ chave, nome, musicas: [...musicas].sort(porNome), tocadas: musicas.filter((m) => (m.uso?.vezesRecentes ?? 0) > 0).length });

/** Como se dividem as músicas que a igreja toca. As guardadas e as só do catálogo público ficam de fora. */
export function equilibrio(todas: Musica[]): Equilibrio {
  const lista = todas.filter((m) => nossa(m) && emUso(m));
  const momentos = TEMAS.map((t) => fatia(t, NOME_TEMA[t], lista.filter((m) => m.temas.includes(t))));
  const andamentos = (Object.keys(ROTULO_ANDAMENTO) as Andamento[]).map((a) => fatia(a, ROTULO_ANDAMENTO[a], lista.filter((m) => andamentoDaMusica(m) === a)));
  return {
    total: lista.length,
    momentos: momentos.filter((f) => f.musicas.length > 0).sort((a, b) => b.musicas.length - a.musicas.length),
    semNenhuma: momentos.filter((f) => f.musicas.length === 0).map((f) => f.nome),
    // O momento de uma música do catálogo vale para todas as igrejas: aqui não dá para marcar.
    semMomento: lista.filter((m) => m.camada === 'igreja' && m.temas.length === 0).length,
    andamentos: andamentos.filter((f) => f.musicas.length > 0),
    semAndamento: lista.filter((m) => andamentoDaMusica(m) === null).length,
  };
}

/** "3 músicas, 2 tocadas nos últimos 6 meses" */
export function textoDaFatia({ musicas, tocadas }: Fatia): string {
  const n = musicas.length;
  const quantas = n === 1 ? tr('1 música') : tr('{0} músicas', n);
  if (tocadas === 0) return tr('{0}, {1} nos últimos 6 meses', quantas, n === 1 ? tr('não tocada') : tr('nenhuma tocada'));
  return tr('{0}, {1} nos últimos 6 meses', quantas, tocadas === n ? (n === 1 ? tr('tocada') : tr('todas tocadas')) : tocadas === 1 ? tr('1 tocada') : tr('{0} tocadas', tocadas));
}
