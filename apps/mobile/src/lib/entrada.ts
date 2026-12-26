/**
 * A ordem da entrada no app: primeiro o login, depois (no primeiro acesso) o nivelamento, e só então as telas.
 * Sem React aqui para dar para testar.
 */

/** Telas que abrem sem conta: o login, o link do convite e o que as lojas exigem aberto. */
const ABERTAS = ['entrar', 'convite', 'direitos', 'aparencia', 'excluir-conta'];

export type Passo = 'seguir' | 'login' | 'perguntar-nivel';

export function passoDaEntrada({ rota, logado, entradaFeita }: {
  /** Os segmentos do Expo Router: [] ou ['(abas)'] é a tela Hoje. */
  rota: string[];
  logado: boolean;
  entradaFeita: boolean;
}): Passo {
  if (!logado) return ABERTAS.includes(rota[0] ?? '') ? 'seguir' : 'login';
  // Só a tela Hoje desvia: quem chegou por um link (culto, convite) vê o que veio ver.
  const noInicio = rota.length === 0 || (rota.length === 1 && rota[0] === '(abas)');
  return !entradaFeita && noInicio ? 'perguntar-nivel' : 'seguir';
}
