/** Idioma guardado no navegador (no celular, ver escolhido.native.ts). Lido sem esperar, antes da primeira tela. */
export function lerEscolhido(): string | null {
  try { return globalThis.localStorage?.getItem('mgb.idioma') ?? null; } catch { return null; }
}

export function gravarEscolhido(idioma: string): void {
  try { globalThis.localStorage?.setItem('mgb.idioma', idioma); } catch { /* sem onde guardar: vale só nesta sessão */ }
}

/** O idioma do navegador, como "es-AR". */
export function lerDoAparelho(): string | null {
  // Fora do navegador (testes no Node) não há aparelho a seguir.
  return typeof document === 'undefined' ? null : globalThis.navigator?.language ?? null;
}
