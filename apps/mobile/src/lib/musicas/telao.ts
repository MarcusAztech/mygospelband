import { tr } from '@/lib/idioma';
import { lerLetra, type ItemRepertorio, type Letra, type MomentoRoteiro, type TelaTelao } from '@mgb/contratos';

import { contraste, DESTAQUES, misturar } from '../cor';

export type { TelaTelao };

/** Como a letra aparece no projetor. `fundo` é 'preto', 'igreja', uma das cores do app ou 'imagem:' com o id dela. */
export interface VisualTelao { fundo: string; maiusculas: boolean }

/** Escurece a cor até a letra branca ler bem lá do fundo (contraste 10). */
export function fundoEscuro(cor: string): string {
  let c = cor.toUpperCase();
  for (let i = 0; i < 40 && contraste(c, '#FFFFFF') < 10; i++) c = misturar(c, '#000000', 0.1);
  return c;
}

/** Fundos que a pessoa pode escolher. O da igreja só entra quando ela tem cor. */
export const fundosDoTelao = (corIgreja: string | null | undefined): { id: string; nome: string; cor: string }[] => [
  { id: 'preto', nome: tr('Preto'), cor: '#000000' },
  ...(corIgreja ? [{ id: 'igreja', nome: tr('Cor da igreja'), cor: fundoEscuro(corIgreja) }] : []),
  ...DESTAQUES.filter((d) => d.id !== 'laranja').map((d) => ({ id: d.id, nome: d.nome, cor: fundoEscuro(d.cor) })),
];

const DE_IMAGEM = 'imagem:';
export const fundoDaImagem = (id: string) => DE_IMAGEM + id;

/** A tela com a aparência escolhida. Fundo preto e letra normal não acrescentam nada. */
export function vestir(tela: TelaTelao, visual: VisualTelao, corIgreja: string | null | undefined): TelaTelao {
  const fundo = fundosDoTelao(corIgreja).find((f) => f.id === visual.fundo);
  const imagem = visual.fundo.startsWith(DE_IMAGEM) ? visual.fundo.slice(DE_IMAGEM.length) : null;
  return { ...tela, ...(imagem ? { imagem } : {}), ...(fundo && fundo.id !== 'preto' ? { fundo: fundo.cor } : {}), ...(visual.maiusculas ? { maiusculas: true } : {}) };
}

export const LINHAS_POR_TELA = 4;

/** Linha da tela e a fileira da folha de cifra de onde ela veio. */
interface Linha { texto: string; fileira: number }

/** Divide a letra em telas, sem acordes: cada parte e cada linha em branco começam outra tela. */
function cortar(conteudo: string): { parte: string | null; linhas: Linha[] }[] {
  const blocos: { parte: string | null; linhas: Linha[]; novaParte: boolean }[] = [{ parte: null, linhas: [], novaParte: true }];
  for (const [fileira, l] of lerLetra(conteudo).entries()) {
    const atual = blocos.at(-1)!;
    if (l.tipo === 'secao') blocos.push({ parte: l.nome, linhas: [], novaParte: true });
    else if (l.tipo === 'vazia') { if (atual.linhas.length > 0) blocos.push({ parte: atual.parte, linhas: [], novaParte: false }); }
    else {
      const texto = l.palavras.flat().map((t) => t.texto).join('').replace(/\s+/g, ' ').trim();
      if (texto) atual.linhas.push({ texto, fileira });
    }
  }
  const telas: { parte: string | null; linhas: Linha[] }[] = [];
  // "[Refrão]" escrito de novo, sem a letra embaixo, repete o refrão que já apareceu.
  const jaVistas = new Map<string, Linha[][]>();
  blocos.forEach((b, i) => {
    const chave = b.parte?.toLocaleLowerCase('pt-BR') ?? '';
    if (b.linhas.length > 0) {
      const pedacos = repartir(b.linhas);
      if (b.parte) jaVistas.set(chave, b.novaParte ? pedacos : [...(jaVistas.get(chave) ?? []), ...pedacos]);
      telas.push(...pedacos.map((linhas) => ({ parte: b.parte, linhas })));
    } else if (b.parte && b.novaParte && !(blocos[i + 1] && !blocos[i + 1]!.novaParte)) {
      telas.push(...(jaVistas.get(chave) ?? []).map((linhas) => ({ parte: b.parte, linhas })));
    }
  });
  return telas;
}

export const telasDaLetra = (conteudo: string): { parte: string | null; linhas: string[] }[] =>
  cortar(conteudo).map((t) => ({ parte: t.parte, linhas: t.linhas.map((l) => l.texto) }));

/** Em que fileiras da folha de cifra (as linhas de `lerLetra`) está cada tela do culto. O título não tem nenhuma. */
export function fileirasDoCulto(repertorio: ItemRepertorio[], letras: Letra[]): number[][] {
  return repertorio.flatMap((item) => {
    const letra = letras.find((l) => l.versaoId === item.versao?.id)?.conteudo;
    return [[], ...(letra ? cortar(letra).map((t) => t.linhas.map((l) => l.fileira)) : [])];
  });
}

/** Acha a tela que está no ar no culto deste aparelho. Se a letra mudou no meio do caminho, vale o texto; sem ele, a música. */
export function acharTela(telas: TelaTelao[], noAr: TelaTelao): number {
  const igual = (t: TelaTelao | undefined) => !!t && t.musica === noAr.musica && t.abertura === noAr.abertura && t.linhas.join('\n') === noAr.linhas.join('\n');
  if (noAr.indice !== undefined && igual(telas[noAr.indice])) return noAr.indice;
  const peloTexto = telas.findIndex(igual);
  return peloTexto >= 0 ? peloTexto : telas.findIndex((t) => t.musica === noAr.musica);
}

/** Cinco linhas viram 3 e 2, e não 4 e 1: ninguém canta uma linha sozinha na tela. */
function repartir<T>(linhas: T[]): T[][] {
  const quantas = Math.ceil(linhas.length / LINHAS_POR_TELA);
  const saida: T[][] = [];
  let de = 0;
  for (let resta = quantas; resta > 0; resta -= 1) {
    const n = Math.ceil((linhas.length - de) / resta);
    saida.push(linhas.slice(de, de + n));
    de += n;
  }
  return saida;
}

const LETRAS_POR_LINHA = 40;

/** Texto corrido em linhas curtas, sem cortar palavra. A quebra de linha de quem escreveu fica. */
function quebrar(texto: string): string[] {
  return texto.split('\n').flatMap((l) => {
    const linhas: string[] = [];
    for (const p of l.trim().split(/\s+/).filter(Boolean)) {
      const atual = linhas.at(-1);
      if (atual !== undefined && atual.length + 1 + p.length <= LETRAS_POR_LINHA) linhas[linhas.length - 1] = `${atual} ${p}`;
      else linhas.push(p);
    }
    return linhas;
  });
}

/** Versículo ou aviso em telas. Linha em branco começa outra tela. */
export const telasDoTexto = (titulo: string, texto: string): TelaTelao[] =>
  texto.split(/\n\s*\n/).map(quebrar).filter((l) => l.length > 0).flatMap(repartir)
    .map((linhas) => ({ musica: 0, titulo, parte: null, linhas, abertura: false }));

const AVISO = 'Aviso';
export const ehAvisoAvulso = (t: TelaTelao) => t.musica === 0 && t.titulo === AVISO;
/** Aviso escrito na hora: cabe numa tela só. */
export function telaDoAviso(texto: string): TelaTelao | null {
  const separadas = quebrar(texto);
  const linhas = separadas.length > 8 ? quebrar(separadas.join(' ')).slice(0, 8) : separadas;
  return linhas.length ? { musica: 0, titulo: AVISO, parte: null, linhas, abertura: false } : null;
}

/** Telas seguidas da mesma música ou do mesmo momento, com o lugar de cada uma na lista. */
export function blocosDoCulto(telas: TelaTelao[]): { musica: number; titulo: string; telas: { tela: TelaTelao; lugar: number }[] }[] {
  const blocos: ReturnType<typeof blocosDoCulto> = [];
  telas.forEach((tela, lugar) => {
    const atual = blocos.at(-1);
    if (atual && atual.musica === tela.musica && atual.titulo === tela.titulo) atual.telas.push({ tela, lugar });
    else blocos.push({ musica: tela.musica, titulo: tela.titulo, telas: [{ tela, lugar }] });
  });
  return blocos;
}

/**
 * O culto inteiro em ordem. Música sem letra guardada mostra só o título.
 * Os momentos do roteiro entram só quando têm texto para o telão. Eles não levam `indice`:
 * quem acompanha a cifra não os carrega, e a conta das telas de música precisa bater.
 */
export function telasDoCulto(repertorio: ItemRepertorio[], letras: Letra[], momentos: MomentoRoteiro[] = []): TelaTelao[] {
  let indice = 0;
  const doMomento = (posicao: number) => momentos
    .filter((m) => m.telao && Math.min(m.posicao, repertorio.length) === posicao)
    .flatMap((m) => telasDoTexto(m.titulo, m.telao!));
  const daMusica = repertorio.map((item) => {
    const letra = letras.find((l) => l.versaoId === item.versao?.id)?.conteudo;
    const base = { musica: item.ordem, titulo: item.titulo };
    return [
      { ...base, parte: null, linhas: [item.titulo], abertura: true },
      ...(letra ? telasDaLetra(letra).map((t) => ({ ...base, ...t, abertura: false })) : []),
    ].map((t) => ({ ...t, indice: indice++ }));
  });
  return [...daMusica.flatMap((telas, n) => [...doMomento(n), ...telas]), ...doMomento(repertorio.length)];
}

/** Maior letra que cabe na tela. Linha comprida demais quebra em vez de ficar ilegível de longe. */
export function tamanhoDaLetra(linhas: string[], largura: number, altura: number, maiusculas = false): number {
  const maior = Math.max(1, ...linhas.map((l) => l.length));
  const pelaLargura = (largura * 0.9) / (maior * (maiusculas ? 0.7 : 0.56));
  const pelaAltura = (altura * 0.84) / (Math.max(1, linhas.length) * 1.3);
  return Math.round(Math.max(Math.min(largura, altura) * 0.06, Math.min(pelaLargura, pelaAltura, altura * 0.13)));
}

export type Comando = 'proxima' | 'anterior' | 'apagar' | 'sair';

/** Teclado e passador de slides (que envia PageUp e PageDown). */
export function comandoDaTecla(tecla: string): Comando | null {
  switch (tecla) {
    case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': return 'proxima';
    case 'ArrowLeft': case 'ArrowUp': case 'PageUp': return 'anterior';
    case 'b': case 'B': case '.': return 'apagar';
    case 'Escape': return 'sair';
    default: return null;
  }
}
