import type { CriarMusicaIgreja, Musica, ParteMapa, SalvarMusica, SalvarVersao, VersaoMusica } from '@mgb/contratos';
import { duracaoTexto, lerBpm, lerDuracao } from './dados';

/* O que está sendo digitado nos formulários de música e de versão, sem React Native, para testar. */

export interface RascunhoMusica { titulo: string; autores: string; tom: string; bpm: string; temas: string[]; origem: string }

export const musicaVazia: RascunhoMusica = { titulo: '', autores: '', tom: '', bpm: '', temas: [], origem: '' };

export const rascunhoDaMusica = (m: Musica): RascunhoMusica => ({
  titulo: m.titulo, autores: m.autores.join(', '), tom: m.tomOriginal ?? '', bpm: m.bpm ? String(m.bpm) : '', temas: m.temas, origem: m.origemDeclarada,
});

/** Nulo enquanto falta algo obrigatório ou algum campo está errado. */
export function paraMusica(r: RascunhoMusica): SalvarMusica | null {
  const bpm = lerBpm(r.bpm);
  if (!r.titulo.trim() || r.origem.trim().length < 3 || bpm === undefined) return null;
  return {
    titulo: r.titulo.trim(), autores: r.autores.split(',').map((a) => a.trim()).filter(Boolean), bpm,
    tomOriginal: r.tom || null, temas: r.temas as SalvarMusica['temas'], origemDeclarada: r.origem.trim(),
  };
}

export interface RascunhoVersao {
  nome: string; interprete: string; tom: string; bpm: string; compasso: string | null; duracao: string;
  links: string[]; mapa: ParteMapa[]; observacoes: string; principal: boolean;
}

export const versaoVazia: RascunhoVersao = {
  nome: '', interprete: '', tom: '', bpm: '', compasso: null, duracao: '', links: [], mapa: [], observacoes: '', principal: false,
};

export const rascunhoDaVersao = (v: VersaoMusica): RascunhoVersao => ({
  nome: v.nome, interprete: v.interprete ?? '', tom: v.tom ?? '', bpm: v.bpm ? String(v.bpm) : '', compasso: v.compasso,
  duracao: v.duracaoSegundos ? duracaoTexto(v.duracaoSegundos) : '', links: v.links.map((l) => l.url), mapa: v.mapa,
  observacoes: v.observacoes ?? '', principal: v.principal,
});

export function paraVersao(r: RascunhoVersao): SalvarVersao | null {
  const bpm = lerBpm(r.bpm);
  const duracaoSegundos = lerDuracao(r.duracao);
  if (bpm === undefined || duracaoSegundos === undefined) return null;
  return {
    nome: r.nome.trim() || r.interprete.trim().slice(0, 80) || 'Original', interprete: r.interprete.trim() || null, tom: r.tom || null, bpm,
    compasso: r.compasso as SalvarVersao['compasso'], duracaoSegundos, links: r.links,
    mapa: r.mapa.map((p) => ({ ...p, observacao: p.observacao?.trim() || undefined })), observacoes: r.observacoes.trim() || null, principal: r.principal,
  };
}

/** A pessoa já disse algo sobre a gravação, além de abrir a tela? */
export const contouDaVersao = (v: RascunhoVersao): boolean =>
  !!(v.nome || v.interprete || v.tom || v.bpm || v.compasso || v.duracao || v.links.length || v.mapa.length || v.observacoes);

/** Música nova: junta a primeira versão só quando a pessoa contou algo sobre ela. */
export function paraMusicaNova(m: RascunhoMusica, v: RascunhoVersao): CriarMusicaIgreja | null {
  const musica = paraMusica(m);
  const versao = paraVersao(v);
  if (!musica || !versao) return null;
  const { principal: _p, ...dados } = versao;
  return { ...musica, bpm: musica.bpm ?? versao.bpm, versao: contouDaVersao(v) ? dados : undefined };
}
