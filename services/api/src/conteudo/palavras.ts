import type { InstrumentoEnsino, NivelOuvido, PerguntaDePalavra, RodadaPalavras, TermoDoDicionario } from '@mgb/contratos';
import { DICIONARIO, textoSemAPalavra } from './dicionario.js';
import { sorteio, type Embaralhar } from './ouvido.js';

/*
 * Treino das palavras do dicionário. Sem banco: a mesma semente, para a mesma pessoa, dá sempre a mesma rodada.
 */

const PERGUNTAS = 6;
/** Quantas podem sair das aulas feitas. O resto é novidade, senão quem fez poucas aulas veria sempre as mesmas. */
const DAS_AULAS = 4;

/** As opções erradas, da melhor para a pior. O nível muda só o quanto elas se parecem com a certa. */
function erradas(certo: TermoDoDicionario, nivel: NivelOuvido, embaralhar: Embaralhar): TermoDoDicionario[] {
  const outras = embaralhar(DICIONARIO.filter((t) => t.id !== certo.id));
  if (nivel === 1) return outras.filter((t) => t.tema !== certo.tema).slice(0, 2);
  const doTema = outras.filter((t) => t.tema === certo.tema);
  if (nivel === 2) return doTema.slice(0, 3);
  const parecidas = certo.veja.flatMap((id) => outras.find((t) => t.id === id) ?? []);
  return [...new Set([...parecidas, ...doTema])].slice(0, 3);
}

export function montarRodadaDePalavras(semente: number, nivel: NivelOuvido, { aulasFeitas, instrumentos }: { aulasFeitas: string[]; instrumentos: InstrumentoEnsino[] }): RodadaPalavras {
  const embaralhar = sorteio(semente);
  const feitas = new Set(aulasFeitas);
  const vistas = DICIONARIO.filter((t) => t.aulas.some((a) => feitas.has(a.id)));
  const novas = DICIONARIO.filter((t) => !vistas.includes(t) && (!instrumentos.length || !t.aulas.length || t.aulas.some((a) => instrumentos.includes(a.instrumento))));
  const [dasAulas, daVez] = [embaralhar(vistas), embaralhar(novas)];
  // Se um dos lados não chega, o outro completa.
  const escolhidas = [...dasAulas.slice(0, DAS_AULAS), ...daVez, ...dasAulas.slice(DAS_AULAS)].slice(0, PERGUNTAS);
  return {
    nivel,
    perguntas: embaralhar(escolhidas).map((certo): PerguntaDePalavra => {
      const opcoes = embaralhar([certo, ...erradas(certo, nivel, embaralhar)]);
      return {
        termoId: certo.id, texto: textoSemAPalavra(certo.id), opcoes: opcoes.map((t) => ({ rotulo: t.termo })), certa: opcoes.indexOf(certo),
        explicacao: `${certo.termo}. ${certo.texto}`,
      };
    }),
  };
}
