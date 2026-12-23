import { FERRAMENTAS_DA_ESCOLA } from './ferramentas-da-escola';

/** Palavra do dicionário que dá para ouvir, ver ou fazer em uma ferramenta que abre sem login. */
const DA_PALAVRA = new Map([
  ['afinacao', 'afinador'], ['metronomo', 'metronomo'], ['bpm', 'metronomo'], ['pulso', 'metronomo'],
  ['acorde', 'acordes'], ['cifra', 'acordes'], ['inversao', 'acordes'], ['progressao', 'banda'], ['harmonia', 'banda'],
  ['dedilhado', 'dedilhado'], ['batida', 'violao-nos-acordes'], ['capotraste', 'violao-nos-acordes'], ['power-chord', 'power-chords'], ['rudimento', 'maos'], ['virada', 'viradas'], ['segunda-voz', 'vozes-de-apoio'], ['vibrato', 'ver-voz'], ['apoio', 'respirar'], ['fundo-musical', 'fundo'],
]);

export function ferramentaDoTermo(termoId: string) {
  const id = DA_PALAVRA.get(termoId);
  return FERRAMENTAS_DA_ESCOLA.find((f) => f.id === id) ?? null;
}
