import { tr } from '@/lib/idioma';
import { montarRoteiro, type Culto, type MomentoRoteiro } from '@mgb/contratos';
import { duracaoDoMapa } from '../musicas/dados';

/** Monta o roteiro do culto com as músicas do repertório (duração cadastrada ou pelo mapa). */
export function roteiroDoCulto(culto: Pick<Culto, 'repertorio'>, momentos: MomentoRoteiro[]) {
  const musicas = [...culto.repertorio].sort((a, b) => a.ordem - b.ordem).map((m) => ({
    titulo: m.titulo,
    tom: m.tom,
    duracaoSegundos: m.versao ? m.versao.duracaoSegundos ?? duracaoDoMapa(m.versao.mapa, m.versao.bpm, m.versao.compasso) : null,
  }));
  return montarRoteiro(momentos, musicas);
}

/** "19:05" a partir do início do culto e dos minutos passados. */
export function horaPrevista(inicioIso: string, minutos: number, fuso = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' })
    .format(new Date(new Date(inicioIso).getTime() + minutos * 60_000));
}

/** Rótulos para escolher onde entra o momento: antes da 1ª música, depois da 1ª, …, no fim. */
export function opcoesDePosicao(musicas: number): { valor: string; rotulo: string }[] {
  const r = [{ valor: '0', rotulo: musicas ? tr('Antes das músicas') : tr('Início') }];
  for (let i = 1; i <= musicas; i++) r.push({ valor: String(i), rotulo: i === musicas ? tr('Depois das músicas') : tr('Depois da {0}ª', i) });
  return r;
}

/** Texto do roteiro para mandar à equipe (som, mídia, pregador). */
export function textoDoRoteiro(culto: Pick<Culto, 'data' | 'repertorio'>, momentos: MomentoRoteiro[]): string {
  const r = roteiroDoCulto(culto, momentos);
  const linhas = r.itens.map((i) => {
    const h = horaPrevista(culto.data, i.inicioMin);
    if (i.tipo === 'musica') return `${h} 🎵 ${i.titulo}${i.tom ? ` (${i.tom})` : ''}`;
    return `${h} ${i.titulo}${i.responsavel ? ` · ${i.responsavel}` : ''}${i.notas ? `\n      ${i.notas}` : ''}`;
  });
  return [tr('*Roteiro · começa às {0}*', horaPrevista(culto.data, 0)), ...linhas, tr('Fim previsto: {0}', horaPrevista(culto.data, r.totalMin))].join('\n');
}
