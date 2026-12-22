interface Tecla { key: string; repeat?: boolean; preventDefault(): void; stopPropagation(): void }

const ATIVA = new Set(['Enter', ' ']);

/** Enter ou espaço na tecla em foco valem um toque: para quem usa o app sem mouse nem tela de toque. */
export function peloTeclado(tocar: () => void, soltar?: () => void) {
  const se = (f?: () => void) => (e: Tecla) => {
    if (!ATIVA.has(e.key)) return;
    e.preventDefault();
    // A espera pelo espaço na tela toda (tocar no tempo) contaria o mesmo toque duas vezes.
    e.stopPropagation();
    if (!e.repeat) f?.();
  };
  return {
    onKeyDown: se(tocar), onKeyUp: se(soltar),
    // Clicar não leva o foco para a tecla, senão o próximo espaço tocaria ela em vez de marcar o tempo.
    onMouseDown: (e: Pick<Tecla, 'preventDefault'>) => e.preventDefault(),
  };
}
