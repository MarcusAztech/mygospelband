/** O cabeçalho das faixas que a escuta grava (packages/escuta/src/wav.ts): um canal, 16 bits. */
export const CABECA = 44;

/** Várias faixas da mesma música numa só, do mesmo tamanho e no mesmo formato. Somar antes evita vários tocadores fora de tempo. */
export function somar(faixas: ArrayBuffer[]): ArrayBuffer {
  const saida = faixas[0]!.slice(0);
  // Só prende nos limites a cada soma: com quatro instrumentos o erro não se ouve.
  const soma = new Int16Array(saida, CABECA);
  for (const f of faixas.slice(1)) {
    const outra = new Int16Array(f, CABECA);
    for (let i = 0; i < soma.length; i += 1) soma[i] = Math.max(-32768, Math.min(32767, soma[i]! + (outra[i] ?? 0)));
  }
  return saida;
}

export interface Batida { em: number; forte: boolean }
/** Os tempos de cada compasso. A banda acelera e segura, então valem os compassos ouvidos, e não o BPM. */
export const temposDaMusica = (compassos: readonly { em: number; ate: number }[], porCompasso: number): Batida[] =>
  compassos.flatMap(({ em, ate }, n) => {
    // A música pode começar ou acabar no meio de um compasso. O pedaço do começo não tem o 1.
    const vizinho = n === 0 ? compassos[1] : n === compassos.length - 1 ? compassos[n - 1] : undefined;
    const quantos = vizinho ? Math.min(porCompasso, Math.max(1, Math.round(((ate - em) * porCompasso) / (vizinho.ate - vizinho.em)))) : porCompasso;
    return Array.from({ length: quantos }, (_, i) => ({ em: em + ((ate - em) * i) / quantos, forte: i === 0 && (n > 0 || quantos === porCompasso) }));
  });

const DURA = 0.04;
/** Com o clique, a música desce um pouco: os dois juntos no máximo distorcem. */
const MUSICA = 0.7;
/** O clique dentro do próprio som: assim ele não escorrega ao mudar a velocidade nem ao repetir. */
export function comClique(wav: ArrayBuffer, batidas: readonly Batida[], hertz: number): ArrayBuffer {
  const saida = wav.slice(0);
  const som = new Int16Array(saida, CABECA);
  for (let i = 0; i < som.length; i += 1) som[i] = Math.round(som[i]! * MUSICA);
  const quantas = Math.round(DURA * hertz);
  for (const { em, forte } of batidas) {
    const de = Math.round(em * hertz);
    const [altura, volume] = forte ? [1760, 15_000] : [1320, 9_000];
    for (let i = 0; i < quantas && de + i < som.length; i += 1) {
      const x = Math.sin((2 * Math.PI * altura * i) / hertz) * volume * (1 - i / quantas) ** 2;
      som[de + i] = Math.max(-32768, Math.min(32767, Math.round(som[de + i]! + x)));
    }
  }
  return saida;
}
