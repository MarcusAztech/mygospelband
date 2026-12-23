/** Um canal em WAV de 16 bits. */
export function gravarWav(som: Float32Array, hertz: number): ArrayBuffer {
  const v = new DataView(new ArrayBuffer(44 + som.length * 2));
  const texto = (em: number, t: string) => { for (let i = 0; i < t.length; i += 1) v.setUint8(em + i, t.charCodeAt(i)); };
  texto(0, 'RIFF');
  v.setUint32(4, 36 + som.length * 2, true);
  texto(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, hertz, true);
  v.setUint32(28, hertz * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, 'data');
  v.setUint32(40, som.length * 2, true);
  for (let i = 0; i < som.length; i += 1) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, som[i]!)) * 32767), true);
  return v.buffer as ArrayBuffer;
}

/** O som de um WAV feito por `gravarWav`. */
export function lerWav(wav: ArrayBuffer): Float32Array {
  return Float32Array.from(new Int16Array(wav, 44), (x) => x / 32767);
}

/** Os canais somados num só. */
export function emMono(canais: Float32Array[]): Float32Array {
  if (canais.length === 1) return canais[0]!;
  const saida = new Float32Array(canais[0]!.length);
  for (const c of canais) for (let i = 0; i < saida.length; i += 1) saida[i]! += c[i]! / canais.length;
  return saida;
}
