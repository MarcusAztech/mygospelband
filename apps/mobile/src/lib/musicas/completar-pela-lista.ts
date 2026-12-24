import { tr } from '@/lib/idioma';
import type { LinkMusica, Musica } from '@mgb/contratos';
import { paraGravar, perguntas, semResposta, type Gravar } from './completar';
import { nossa, simples, versaoPrincipal } from './dados';
import { chaveDoLink, porLink } from './links-iguais';
import type { LinhaLida } from './lista-colada';
import { idDoVideo } from './ouvir-tudo';
import { paraVersao, rascunhoDaVersao, versaoVazia } from './rascunhos';

/** A lista colada também serve para preencher o que falta nas músicas que a igreja já tem. Nunca troca o que está escrito. */

const MAXIMO_LINKS = 8;

export interface Completada { musica: Musica; versao: NonNullable<Gravar['versao']>; oQue: string[] }

/** De que site é o link, só para não juntar dois do mesmo site na mesma versão. */
const site = (url: string) => (idDoVideo(url) ? 'youtube' : /^https:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1] ?? url);
const faltaDoSite = (links: Pick<LinkMusica, 'url'>[], url: string) => links.length < MAXIMO_LINKS && links.every((l) => site(l.url) !== site(url));

function completada(l: LinhaLida, m: Musica): Completada | null {
  const v = versaoPrincipal(m);
  // Outro artista é outra gravação: o tom e o link dela não são os da versão que a igreja toca.
  if (l.interprete && v?.interprete && simples(l.interprete) !== simples(v.interprete)) return null;
  const falta = perguntas(m);
  const interprete = falta.interprete ? l.interprete : '';
  const tom = falta.tom ? l.tom ?? '' : '';
  const bpm = falta.bpm && l.bpm ? String(l.bpm) : '';
  const link = l.link && faltaDoSite(v?.links ?? [], l.link) ? l.link : null;
  const oQue = [interprete && tr('quem canta'), tom && tr('tom {0}', tom), bpm && `${bpm} BPM`, link && 'link'].filter((t): t is string => !!t);
  if (oQue.length === 0) return null;
  const gravar = paraGravar(m, { ...semResposta, interprete, tom, bpm })?.versao
    ?? { corpo: paraVersao(v ? { ...rascunhoDaVersao(v), principal: v.daIgreja && v.principal } : versaoVazia)!, ...(v?.daIgreja ? { id: v.id } : {}) };
  return { musica: m, versao: link ? { ...gravar, corpo: { ...gravar.corpo, links: [...(gravar.corpo.links ?? []), link] } } : gravar, oQue };
}

/** Uma resposta por linha. Nulo quando não há o que completar ou quando o app não sabe de qual música é. */
export function completarPelaLista(linhas: LinhaLida[], musicas: Musica[]): (Completada | null)[] {
  const daIgreja = musicas.filter(nossa);
  const achar = porLink(daIgreja);
  const porNome = new Map<string, Musica[]>();
  for (const m of daIgreja) porNome.set(simples(m.titulo), [...(porNome.get(simples(m.titulo)) ?? []), m]);
  const vistas = new Set<string>();
  return linhas.map((l) => {
    // Pelo número do hino o app sabe qual é, mesmo que a igreja ainda não tenha indicado a versão dela.
    const hino = l.hino?.musicaId ? musicas.find((x) => x.id === l.hino!.musicaId) : undefined;
    const iguais = porNome.get(simples(l.titulo)) ?? [];
    const m = hino ?? (iguais.length === 1 ? iguais[0]! : iguais.length === 0 && l.link && chaveDoLink(l.link) ? achar(l.link)?.musica : undefined);
    if (!m || vistas.has(m.id)) return null;
    const c = completada(l, m);
    if (c) vistas.add(m.id);
    return c;
  });
}
