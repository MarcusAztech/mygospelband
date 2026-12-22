import type { Musica, SalvarMusica, SalvarVersao } from '@mgb/contratos';
import { paraMusica, paraVersao, rascunhoDaMusica, rascunhoDaVersao, versaoVazia, type RascunhoVersao } from './rascunhos';
import { duracaoDoMapa, semAndamento, semAutor, semLink, tomSugerido, versaoPrincipal } from './dados';

export interface Resposta { autores: string; interprete: string; tom: string; bpm: string; duracao: string; temas: string[]; links: string[] }
export const semResposta: Resposta = { autores: '', interprete: '', tom: '', bpm: '', duracao: '', temas: [], links: [] };

/** O que a sequência pergunta desta música: só o que ela ainda não tem. */
export function perguntas(m: Musica) {
  const v = versaoPrincipal(m);
  return {
    autores: semAutor(m),
    links: semLink(m),
    interprete: !v?.interprete,
    tom: !tomSugerido(m, v),
    bpm: semAndamento(m),
    duracao: !(v && (v.duracaoSegundos ?? duracaoDoMapa(v.mapa, v.bpm, v.compasso))),
    // A do catálogo é igual para todas as igrejas: aqui não dá para marcar.
    temas: m.camada === 'igreja' && m.temas.length === 0,
  };
}

export interface Gravar { musica: SalvarMusica | null; versao: { corpo: SalvarVersao; id?: string } | null }

/** Junta as respostas ao que já existe, sem mexer no resto. Nulo se algum campo está errado ou nada foi respondido. */
export function paraGravar(m: Musica, r: Resposta): Gravar | null {
  const principal = versaoPrincipal(m);
  // A versão de referência do catálogo não é da igreja: os dados dela viram a primeira versão da igreja.
  const base: RascunhoVersao = principal ? { ...rascunhoDaVersao(principal), principal: principal.daIgreja && principal.principal } : versaoVazia;
  const contou = !!(r.interprete.trim() || r.tom || r.bpm.trim() || r.duracao.trim() || r.links.length > 0);
  const corpo = contou
    ? paraVersao({ ...base, interprete: r.interprete.trim() || base.interprete, tom: r.tom || base.tom, bpm: r.bpm.trim() || base.bpm, duracao: r.duracao.trim() || base.duracao, links: r.links.length > 0 ? r.links : base.links })
    : null;
  if (contou && !corpo) return null;
  const autores = r.autores.split(',').some((a) => a.trim());
  const temas = r.temas.length > 0;
  if (!corpo && !autores && !temas) return null;
  return {
    musica: autores || temas
      ? paraMusica({ ...rascunhoDaMusica(m), ...(autores ? { autores: r.autores } : {}), ...(temas ? { temas: r.temas } : {}) }) : null,
    versao: corpo ? { corpo, ...(principal?.daIgreja ? { id: principal.id } : {}) } : null,
  };
}
