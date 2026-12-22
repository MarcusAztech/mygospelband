/** Funções da escala. Sem React Native, para testar. */

export const FUNCOES = ['Ministro', 'Voz', 'Teclado', 'Violão', 'Guitarra', 'Baixo', 'Bateria'] as const;

/** Quem cuida do som, da letra no telão, da transmissão e das luzes também entra na escala. */
export const FUNCOES_TECNICAS = ['Som', 'Projeção', 'Transmissão', 'Iluminação'] as const;

/** Escreve a função do jeito da escala: "back vocal" vira "Back vocal". */
export function funcaoLivre(t: string): string {
  const s = t.trim().replace(/\s+/g, ' ').slice(0, 60);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}
