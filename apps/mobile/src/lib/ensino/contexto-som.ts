/** O AudioContext do navegador. No app do celular vale contexto-som.native.ts, com a mesma interface. */
export function criarContexto(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Classe = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Classe ? new Classe() : null;
}
