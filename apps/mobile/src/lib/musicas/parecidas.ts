import type { Musica, Tema } from '@mgb/contratos';
import { passaFacil } from '../tom';
import { NOME_TEMA, tomSugerido, versaoPrincipal } from './dados';

/** Outra música para o mesmo lugar da lista: mesmo momento, andamento perto e tom que combina com as vizinhas. Sem IA. */

const DIA = 86_400_000;
/** Só servem de troca para outra da mesma época. */
const SO_ENTRE_SI: Tema[] = ['natal', 'pascoa', 'infantil'];

export interface Vizinhas {
  /** Tom da música de antes e da de depois na lista, se houver. */
  antes: string | null;
  depois: string | null;
  naLista: string[];
  /** Quem canta a que vai sair. */
  cantaId: string | null;
  /** Dia do encontro ou hoje, para contar há quanto tempo cada uma não toca. */
  data: Date;
}
export interface Parecida { musica: Musica; motivo: string; /** Fica com quem ia cantar, se a pessoa já cantou esta. */ canta: { id: string; tom: string } | null }

const andamento = (m: Musica) => versaoPrincipal(m)?.bpm ?? m.bpm;

export function parecidas(sai: Musica, lista: Musica[], v: Vizinhas, quantas = 4): Parecida[] {
  const bpm = andamento(sai);
  return lista.flatMap((m) => {
    const daIgreja = m.camada === 'igreja' || m.versoes.some((x) => x.daIgreja);
    if (!daIgreja || m.situacao || m.id === sai.id || v.naLista.includes(m.id)) return [];
    if (SO_ENTRE_SI.some((t) => m.temas.includes(t) !== sai.temas.includes(t))) return [];
    const iguais = sai.temas.filter((t) => m.temas.includes(t));
    const outro = andamento(m);
    const distancia = bpm && outro ? Math.abs(bpm - outro) / bpm : null;
    const perto = distancia !== null && distancia <= 0.12;
    // Sem momento nem andamento em comum, não há por que chamar de parecida.
    if (iguais.length === 0 && !perto) return [];
    const jaCantou = v.cantaId ? m.tons?.find((t) => t.membroId === v.cantaId) : undefined;
    const tom = jaCantou?.tom ?? tomSugerido(m, versaoPrincipal(m));
    const vizinhas = [v.antes, v.depois].filter((t) => !!t);
    const combina = !!tom && vizinhas.length > 0 && vizinhas.every((t) => passaFacil(t, tom));
    const dias = m.uso?.ultimaVez ? (v.data.getTime() - Date.parse(m.uso.ultimaVez)) / DIA : null;
    const pontos = Math.min(iguais.length, 3) * 30 + (perto ? 25 : distancia !== null && distancia > 0.35 ? -25 : 0)
      + (combina ? 15 : 0) + (jaCantou ? 15 : 0) - (dias !== null && Math.abs(dias) < 14 ? 40 : 0);
    const motivo = [
      iguais.length > 0 ? `Também é de ${iguais.map((t) => NOME_TEMA[t as Tema] ?? t).join(' e ')}` : null,
      perto ? 'andamento parecido' : null,
      combina ? 'tom combina com as vizinhas' : null,
      jaCantou ? 'quem canta já cantou esta' : null,
    ].filter((t) => t !== null).join(', ');
    return [{ musica: m, motivo: motivo.charAt(0).toUpperCase() + motivo.slice(1), canta: jaCantou ? { id: v.cantaId!, tom: jaCantou.tom } : null, pontos }];
  })
    .sort((a, b) => b.pontos - a.pontos || a.musica.titulo.localeCompare(b.musica.titulo))
    .slice(0, quantas)
    .map(({ musica, motivo, canta }) => ({ musica, motivo, canta }));
}
