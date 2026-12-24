import { tr } from '@/lib/idioma';
import type { MesDePratica, PontosDaPratica, ProgressoAula, Trilha } from '@mgb/contratos';
import { NOTA_FIRME } from '@mgb/contratos';
import { fraseDoMes, NO_INSTRUMENTO, nomeDoMes } from './mes-de-pratica';
import { fraseDaMudanca, NOME_DA_AREA, ondeDoPonto } from './pontos-da-pratica';

/** Mais do que isto vira lista, e o professor quer saber por onde começar. */
const AULAS_FRACAS = 3;

function daTrilha({ instrumento, modulos }: Trilha, porAula: Map<string, ProgressoAula>): string[] {
  const aulas = modulos.flatMap((m) => m.aulas);
  const tentadas = aulas.flatMap(({ id, titulo }) => { const p = porAula.get(id); return p ? [{ titulo, nota: p.melhorNota }] : []; });
  if (!tentadas.length) return [];
  const nome = NO_INSTRUMENTO[instrumento].slice(3);
  const feitas = aulas.filter((a) => porAula.get(a.id)?.concluida).length;
  const proxima = aulas.find((a) => !porAula.get(a.id)?.concluida);
  const fracas = tentadas.filter((a) => a.nota < NOTA_FIRME).sort((x, y) => x.nota - y.nota).slice(0, AULAS_FRACAS);
  return [
    `${nome[0]!.toUpperCase()}${nome.slice(1)}: ${tr('{0} de {1}', feitas, aulas.length)} ${aulas.length === 1 ? tr('aula concluída') : tr('aulas concluídas')}.${proxima ? tr(' A próxima é "{0}".', proxima.titulo) : ''}`,
    ...(fracas.length ? [tr('Aulas com nota abaixo de {0}: {1}.', NOTA_FIRME, fracas.map((a) => `"${a.titulo}" (${a.nota})`).join(', '))] : []),
    '',
  ];
}

/** O texto que a pessoa manda, se quiser, para quem ensina música a ela. Nulo quando ainda não há o que contar. */
export function resumoParaProfessor({ mes, pontos, trilhas, aulas }: { mes: MesDePratica; pontos: PontosDaPratica['itens']; trilhas: Trilha[]; aulas: ProgressoAula[] }): string | null {
  if (!mes.dias.length && !aulas.length) return null;
  const porAula = new Map(aulas.map((a) => [a.aulaId, a]));
  const nome = nomeDoMes(mes.mes);
  return [
    tr('Meu estudo de música em {0}{1}', nome[0]!.toLowerCase(), nome.slice(1)),
    fraseDoMes(mes),
    '',
    ...trilhas.flatMap((t) => daTrilha(t, porAula)),
    ...(pontos.length ? [
      tr('Nota média dos últimos 30 dias, de 0 a 100:'),
      ...pontos.map((p) => `${[NOME_DA_AREA[p.area], ondeDoPonto(p, pontos)].filter(Boolean).join(' ')}: ${p.nota}.${fraseDaMudanca(p) ? ` ${fraseDaMudanca(p)}` : ''}`),
      '',
    ] : []),
    tr('O que você acha que eu devo treinar agora?'),
  ].join('\n');
}
