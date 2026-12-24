import { tr } from '@/lib/idioma';
import type { Musica, VersaoMusica } from '@mgb/contratos';
import { emUso, simples, tomSugerido, versaoPrincipal } from './dados';

/** Muita igreja guarda uma versão com o nome de quem canta, no tom da pessoa. Quem canta puxa a sua. Sem React. */

type DaMusica = Pick<Musica, 'versoes' | 'tons' | 'tomOriginal'>;
export interface Cantor { id: string; /** O nome inteiro: "Mateus Brito" não é a versão do Mateus Lima. */ nome: string }

/** Palavras que acompanham o nome da pessoa: "Versão da Ana", "Tom do Caio". */
const ACOMPANHAM = new Set(['versao', 'tom', 'voz', 'do', 'da', 'de']);
/** Matheus e Mateus, Brayan e Braian: o mesmo nome escrito de outro jeito. */
const comoSoa = (p: string) => p.replace(/y/g, 'i').replace(/h/g, '').replace(/(.)\1/g, '$1');
const palavras = (t: string) => simples(t).split(/[^a-z0-9]+/).filter(Boolean).map(comoSoa);

/** A versão que leva o nome da pessoa. Começa pelo primeiro nome, e o que vier depois precisa ser dela também. */
export function versaoDaPessoa(versoes: VersaoMusica[], nome: string): VersaoMusica | null {
  const dela = palavras(nome);
  return versoes.find((v) => {
    const daVersao = palavras(v.nome).filter((p) => !ACOMPANHAM.has(p));
    return v.daIgreja && daVersao.length > 0 && daVersao[0] === dela[0] && daVersao.every((p) => dela.includes(p));
  }) ?? null;
}

/** O tom da última vez que a pessoa cantou esta música ou, se nunca cantou, o da versão dela. */
export function tomDaPessoa(m: DaMusica | undefined, c: Cantor): string | undefined {
  return m?.tons?.find((t) => t.membroId === c.id)?.tom ?? versaoDaPessoa(m?.versoes ?? [], c.nome)?.tom ?? undefined;
}

/** Já cantou a música ou tem versão com o seu nome. */
export const cantaEsta = (m: DaMusica, c: Cantor): boolean => !!m.tons?.some((t) => t.membroId === c.id) || !!versaoDaPessoa(m.versoes, c.nome);

/**
 * Versão e tom quando muda quem canta. Se a versão era a de quem saiu, volta a principal;
 * outra versão, escolhida de propósito, fica.
 */
export function aoMudarQuemCanta(atual: { versaoId: string | null; tom: string }, m: DaMusica | undefined, antes: Cantor | null, agora: Cantor | null): { versaoId: string | null; tom: string } {
  if (!m) return { versaoId: atual.versaoId, tom: atual.tom };
  const nova = agora && versaoDaPessoa(m.versoes, agora.nome);
  const eraDeQuemSaiu = !!antes && !!atual.versaoId && versaoDaPessoa(m.versoes, antes.nome)?.id === atual.versaoId;
  const versao = nova ?? (eraDeQuemSaiu ? versaoPrincipal(m) : null);
  const tomDaVersao = versao && versao.id !== atual.versaoId ? tomSugerido(m, versao) : '';
  return { versaoId: versao?.id ?? atual.versaoId, tom: (agora && tomDaPessoa(m, agora)) || tomDaVersao || atual.tom };
}

export interface DaPessoa { musica: Musica; tom: string; versao: VersaoMusica | null }

/** Tudo que cada pessoa canta, com o tom dela, de A a Z. Quem não canta nenhuma fica de fora; quem canta mais vem antes. */
export function musicasPorPessoa(cantores: Cantor[], lista: Musica[]): { cantor: Cantor; musicas: DaPessoa[] }[] {
  const emOrdem = lista.filter(emUso).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return cantores.map((cantor) => ({
    cantor,
    musicas: emOrdem.filter((m) => cantaEsta(m, cantor)).map((musica) => ({ musica, tom: tomDaPessoa(musica, cantor) ?? '', versao: versaoDaPessoa(musica.versoes, cantor.nome) })),
  })).filter((p) => p.musicas.length > 0).sort((a, b) => b.musicas.length - a.musicas.length || a.cantor.nome.localeCompare(b.cantor.nome, 'pt-BR'));
}

/** Para o grupo da banda conferir os tons. Só nome e tom: letra e cifra não saem do app. */
export const listaDaPessoa = (p: { cantor: Cantor; musicas: DaPessoa[] }): string =>
  [tr('*{0}*: músicas e tons', p.cantor.nome), ...p.musicas.map(({ musica, tom }) => `${musica.titulo}: ${tom || tr('sem tom')}`)].join('\n');
