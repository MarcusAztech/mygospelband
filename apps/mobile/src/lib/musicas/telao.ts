import { lerLetra, type ItemRepertorio, type Letra, type TelaTelao } from '@mgb/contratos';

export type { TelaTelao };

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

/** O culto inteiro em ordem. Música sem letra guardada mostra só o título. */
export function telasDoCulto(repertorio: ItemRepertorio[], letras: Letra[]): TelaTelao[] {
  const telas = repertorio.flatMap((item) => {
    const letra = letras.find((l) => l.versaoId === item.versao?.id)?.conteudo;
    const base = { musica: item.ordem, titulo: item.titulo };
    return [
      { ...base, parte: null, linhas: [item.titulo], abertura: true },
      ...(letra ? telasDaLetra(letra).map((t) => ({ ...base, ...t, abertura: false })) : []),
    ];
  });
  return telas.map((t, indice) => ({ ...t, indice }));
}

/** Maior letra que cabe na tela. Linha comprida demais quebra em vez de ficar ilegível de longe. */
export function tamanhoDaLetra(linhas: string[], largura: number, altura: number): number {
  const maior = Math.max(1, ...linhas.map((l) => l.length));
  const pelaLargura = (largura * 0.9) / (maior * 0.56);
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
