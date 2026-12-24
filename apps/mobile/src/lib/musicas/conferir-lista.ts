import { tr } from '@/lib/idioma';
import type { Culto, Musica } from '@mgb/contratos';
import { dataBonita } from '../datas';
import { passagem } from '../tom';
import { andamentoDoBpm } from './andamento';
import { emendaNaProxima } from './combinados';
import { versaoPrincipal } from './dados';

/** Pontos de atenção de um repertório ainda em montagem. São avisos: nada impede de salvar. */

const DIA = 86_400_000;
const DIAS_PERTO = 14;
const SEGUIDAS = 4;

interface Item { musicaId: string; titulo: string; versaoId: string | null; cantaId: string | null; tom?: string; recado?: string }

/** "A, B e C" */
const juntar = (t: string[]) => (t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')}${tr(' e ')}${t[t.length - 1]}`);

/** O maior trecho seguido em que `valor` é o mesmo e não é nulo. */
function maiorSequencia<T>(valores: (T | null)[]): { de: number; ate: number } | null {
  let melhor: { de: number; ate: number } | null = null;
  let inicio = 0;
  valores.forEach((v, n) => {
    if (n === 0 || v !== valores[n - 1]) inicio = n;
    if (v !== null && (!melhor || n - inicio > melhor.ate - melhor.de)) melhor = { de: inicio, ate: n };
  });
  return melhor;
}

export function conferirLista(itens: Item[], musicas: Map<string, Musica>, culto: Pick<Culto, 'id' | 'data' | 'tipo'>, cultos: Culto[]): string[] {
  // Ensaio repete músicas de propósito, e quem canta descansa entre uma passada e outra.
  if (culto.tipo === 'ensaio') return [];
  const avisos: string[] = [];

  const vistas = new Set<string>();
  const dobradas = new Set<string>();
  for (const i of itens) {
    if (vistas.has(i.musicaId)) dobradas.add(i.titulo);
    vistas.add(i.musicaId);
  }
  if (dobradas.size > 0) avisos.push(tr('{0}: {1} duas vezes na lista.', juntar([...dobradas]), dobradas.size === 1 ? tr('está') : tr('estão')));

  const perto = cultos
    .filter((c) => c.id !== culto.id && c.tipo !== 'ensaio' && Math.abs(Date.parse(c.data) - Date.parse(culto.data)) <= DIAS_PERTO * DIA)
    .sort((a, b) => a.data.localeCompare(b.data));
  for (const c of perto) {
    const iguais = c.repertorio.filter((r) => vistas.has(r.musicaId)).map((r) => r.titulo);
    if (iguais.length > 0) avisos.push(tr('{0}: também em {1}.', juntar([...new Set(iguais)]), dataBonita(c.data)));
  }

  // A lista de cultos só traz os que vêm; os que já passaram estão no uso de cada música.
  const naLista = new Set(perto.map((c) => c.data.slice(0, 10)));
  const haPouco = [...vistas].flatMap((id) => {
    const m = musicas.get(id);
    const antes = m?.uso?.ultimaVez ? Date.parse(culto.data) - Date.parse(m.uso.ultimaVez) : 0;
    return m && antes >= DIA / 2 && antes <= DIAS_PERTO * DIA && !naLista.has(new Date(m.uso!.ultimaVez!).toISOString().slice(0, 10)) ? [m.titulo] : [];
  });
  if (haPouco.length > 0) avisos.push(tr('{0}: {1} nas duas semanas antes deste encontro.', juntar(haPouco), haPouco.length === 1 ? tr('foi tocada') : tr('foram tocadas')));

  const aprendendo = itens.filter((i) => musicas.get(i.musicaId)?.situacao === 'aprendendo').map((i) => i.titulo);
  if (aprendendo.length > 1) avisos.push(tr('A banda ainda está aprendendo {0}. Mais de uma nova no mesmo dia pesa no ensaio.', juntar(aprendendo)));

  itens.forEach((i, n) => {
    if (!emendaNaProxima(i.recado)) return;
    const proxima = itens[n + 1];
    if (!proxima) return void avisos.push(tr('{0}: o recado diz que emenda na próxima, mas é a última da lista.', i.titulo));
    // Subir ou descer até um tom é comum; mais que isso, a banda precisa de uma ponte.
    const troca = passagem(i.tom || null, proxima.tom || null);
    if (troca && /bastante|semitons/.test(troca)) avisos.push(tr('{0} emenda em {1}, de {2} para {3}. Combinem a passagem no ensaio.', i.titulo, proxima.titulo, i.tom, proxima.tom));
  });

  const canto = maiorSequencia(itens.map((i) => i.cantaId));
  if (canto && canto.ate - canto.de + 1 >= SEGUIDAS) avisos.push(tr('A mesma pessoa canta da {0}ª à {1}ª, sem descanso para a voz.', canto.de + 1, canto.ate + 1));

  const ritmos = itens.map((i) => {
    const m = musicas.get(i.musicaId);
    const bpm = m && ((m.versoes.find((v) => v.id === i.versaoId) ?? versaoPrincipal(m))?.bpm ?? m.bpm);
    const a = andamentoDoBpm(bpm);
    return a === 'animadas' ? tr('rápidas') : a === 'lentas' ? tr('lentas') : null;
  });
  const ritmo = maiorSequencia(ritmos);
  if (ritmo && ritmo.ate - ritmo.de + 1 >= SEGUIDAS) avisos.push(tr('Da {0}ª à {1}ª, todas são {2}.', ritmo.de + 1, ritmo.ate + 1, ritmos[ritmo.de]));
  return avisos;
}
