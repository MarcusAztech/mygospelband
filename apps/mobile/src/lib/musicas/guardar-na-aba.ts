/*
 * Rascunhos que duram enquanto a aba está aberta. O navegador do celular descarta a página quando a pessoa vai para outro
 * site e a recarrega na volta: por isso sessionStorage, e não só a memória. No app nativo a memória basta.
 */
const memoria = new Map<string, string>();
const PREFIXO = 'mgb.rascunho.';

const daAba = (): Storage | null => {
  try { return typeof window === 'undefined' ? null : window.sessionStorage ?? null; } catch { return null; }
};

export function guardarNaAba(chave: string, valor: unknown): void {
  const texto = JSON.stringify(valor);
  memoria.set(PREFIXO + chave, texto);
  try { daAba()?.setItem(PREFIXO + chave, texto); } catch { /* sem espaço: fica só na memória */ }
}

export function lerDaAba<T>(chave: string): T | null {
  try {
    const texto = memoria.get(PREFIXO + chave) ?? daAba()?.getItem(PREFIXO + chave);
    return texto ? (JSON.parse(texto) as T) : null;
  } catch { return null; }
}

export function tirarDaAba(chave: string): void {
  memoria.delete(PREFIXO + chave);
  try { daAba()?.removeItem(PREFIXO + chave); } catch { /* nada guardado */ }
}

/** Ao sair da conta: a próxima pessoa no aparelho não vê os rascunhos da anterior. */
export function esquecerRascunhos(): void {
  memoria.clear();
  try {
    const aba = daAba();
    if (aba) Object.keys(aba).filter((k) => k.startsWith(PREFIXO)).forEach((k) => aba.removeItem(k));
  } catch { /* nada guardado */ }
}
