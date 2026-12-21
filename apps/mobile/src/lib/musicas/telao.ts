import { lerLetra, type ItemRepertorio, type Letra } from '@mgb/contratos';

/** Uma tela do telão: o título da música ou até quatro linhas de letra. */
export interface TelaTelao { musica: number; titulo: string; parte: string | null; linhas: string[]; abertura: boolean }

export const LINHAS_POR_TELA = 4;

/** Divide a letra em telas, sem acordes: cada parte e cada linha em branco começam outra tela. */
export function telasDaLetra(conteudo: string): { parte: string | null; linhas: string[] }[] {
  const blocos: { parte: string | null; linhas: string[]; novaParte: boolean }[] = [{ parte: null, linhas: [], novaParte: true }];
  for (const l of lerLetra(conteudo)) {
    const atual = blocos.at(-1)!;
    if (l.tipo === 'secao') blocos.push({ parte: l.nome, linhas: [], novaParte: true });
    else if (l.tipo === 'vazia') { if (atual.linhas.length > 0) blocos.push({ parte: atual.parte, linhas: [], novaParte: false }); }
    else {
      const texto = l.palavras.flat().map((t) => t.texto).join('').replace(/\s+/g, ' ').trim();
      if (texto) atual.linhas.push(texto);
    }
  }
  const telas: { parte: string | null; linhas: string[] }[] = [];
  // "[Refrão]" escrito de novo, sem a letra embaixo, repete o refrão que já apareceu.
  const jaVistas = new Map<string, string[][]>();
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

/** Cinco linhas viram 3 e 2, e não 4 e 1: ninguém canta uma linha sozinha na tela. */
function repartir(linhas: string[]): string[][] {
  const quantas = Math.ceil(linhas.length / LINHAS_POR_TELA);
  const saida: string[][] = [];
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
  return repertorio.flatMap((item) => {
    const letra = letras.find((l) => l.versaoId === item.versao?.id)?.conteudo;
    const base = { musica: item.ordem, titulo: item.titulo };
    return [
      { ...base, parte: null, linhas: [item.titulo], abertura: true },
      ...(letra ? telasDaLetra(letra).map((t) => ({ ...base, ...t, abertura: false })) : []),
    ];
  });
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
