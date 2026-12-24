import { chaveDaLetra, lerLetra, semitonsEntre, subirTom, transporTexto, type Letra } from './letra.js';
import type { ParteMapa } from './musicas.js';
import { blocosDaParte } from './partes.js';

/*
 * A letra na ordem do arranjo de um encontro. A guardada não muda: isto é feito na hora de entregar as letras do culto,
 * e por isso o telão, a cifra, a luz, a impressão e o Holyrics seguem a mesma ordem.
 */

interface Bloco { nome: string | null; corpo: string; versos: string }

/** Só as palavras cantadas, para saber se o bloco tem letra e se é repetição de outro. */
const versosDe = (texto: string) => chaveDaLetra(lerLetra(texto).flatMap((l) => (l.tipo === 'verso' ? [l.palavras.flat().map((t) => t.texto).join('')] : [])).join(' '));

function emBlocos(conteudo: string): Bloco[] {
  const blocos: { nome: string | null; linhas: string[] }[] = [{ nome: null, linhas: [] }];
  for (const linha of conteudo.replace(/\r\n?/g, '\n').split('\n')) {
    const [lida] = lerLetra(linha);
    if (lida?.tipo === 'secao') blocos.push({ nome: lida.nome, linhas: [] });
    else blocos.at(-1)!.linhas.push(linha);
  }
  return blocos.map(({ nome, linhas }) => {
    const corpo = linhas.join('\n').replace(/^\s*\n|\s+$/g, '');
    return { nome, corpo, versos: versosDe(corpo) };
  });
}

/**
 * Reordena a letra pelo arranjo, com os acordes já no tom novo da parte em que ele muda em diante. Trecho cantado que o mapa da versão não conhece não pode sumir sem ninguém ver:
 * nesse caso a letra volta como foi escrita e `fora` diz quais partes são.
 * Se o tom muda no meio e se sabe o da letra e o do culto, ela já volta no do culto (`tom`): só aqui dá para escrever os
 * acordes de cada parte do jeito do tom dela (Bb em F, A# em B).
 */
export function letraNoArranjo(conteudo: string, daVersao: ParteMapa[], arranjo: ParteMapa[], tons: { letra: string | null; culto: string | null } = { letra: null, culto: null }): { conteudo: string; fora: string[]; tom: string | null } {
  const [antes, ...blocos] = emBlocos(conteudo);
  const nomes = blocos.map((b) => b.nome!);
  const acharBlocos = (mapa: ParteMapa[]) => {
    const partes = mapa.map((p) => ({ nome: p.parte, compassos: null }));
    return partes.map((_, i) => blocosDaParte(nomes, partes, i));
  };
  // "[Refrão]" escrito de novo, sem nada embaixo, é o refrão que já apareceu.
  const escolhidos = acharBlocos(arranjo).map((quais) => quais.findLast((i) => blocos[i]!.corpo) ?? null);

  // Versão sem mapa: quem mandou embora uma parte viu só o arranjo, e os nomes da letra bastam.
  const conhecidos = new Set([...(daVersao.length ? acharBlocos(daVersao).flat() : blocos.keys()), ...escolhidos.filter((i) => i !== null)]);
  const cantados = new Set([...conhecidos].map((i) => blocos[i]!.versos));
  const fora = [
    ...(antes!.versos ? ['o começo, sem nome de parte'] : []),
    ...blocos.flatMap((b, i) => (b.versos && !conhecidos.has(i) && !cantados.has(b.versos) ? [b.nome!] : [])),
  ];
  const semNomes = escolhidos.every((i) => i === null);
  // Sem saber onde começa a parte, os acordes ficariam no tom de antes sem ninguém avisar.
  if (semNomes && fora.length === 0 && arranjo.some((p) => p.mudaTom)) fora.push(...(nomes.length ? nomes : ['o começo, sem nome de parte']));
  if (fora.length > 0 || semNomes) return { conteudo, fora: [...new Set(fora)], tom: tons.letra };

  const ateOCulto = arranjo.some((p) => p.mudaTom) ? semitonsEntre(tons.letra, tons.culto) : null;
  const tom = ateOCulto === null ? tons.letra : tons.culto;
  const noTom = (corpo: string, subiu: number) => transporTexto(corpo, ((ateOCulto ?? 0) + subiu) % 12, subirTom(tom, subiu));
  let subiu = 0;
  const novo = arranjo.map((p, n) => {
    const i = escolhidos[n]!;
    subiu += p.mudaTom ?? 0;
    return `[${p.parte}${p.vezes > 1 ? ` ${p.vezes}x` : ''}]${i === null ? '' : `\n${noTom(blocos[i]!.corpo, subiu)}`}`;
  });
  return { conteudo: [...(antes!.corpo ? [noTom(antes!.corpo, 0)] : []), ...novo].join('\n\n'), fora: [], tom };
}

/**
 * A letra guardada na versão, do jeito que ela é tocada num repertório. `vezes`: cada vez que essa versão entra nele.
 * Com dois arranjos da mesma versão não dá para seguir os dois: fica como foi escrita.
 */
export function letraDoRepertorio(letra: Letra, daVersao: ParteMapa[], vezes: { arranjo?: ParteMapa[] | null; tom: string | null }[]): Letra {
  const { arranjo, tom: culto } = vezes[0] ?? { tom: null };
  if (!letra.conteudo || !arranjo?.length || vezes.some((v) => JSON.stringify(v.arranjo) !== JSON.stringify(arranjo))) return letra;
  // Em dois tons no mesmo repertório, a letra fica no tom em que foi escrita e cada tela leva para o seu.
  const { conteudo, fora, tom } = letraNoArranjo(letra.conteudo, daVersao, arranjo, { letra: letra.tom, culto: vezes.every((v) => v.tom === culto) ? culto : null });
  return { ...letra, conteudo, tom, ...(fora.length ? { foraDoArranjo: fora } : {}) };
}
