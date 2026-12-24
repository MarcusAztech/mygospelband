import { tr } from '@/lib/idioma';
/** Regras da cópia para usar sem internet, sem nada do navegador, para poder testar. */
const ESPERA_MS = 6000;

const UUID = '[0-9a-f-]{36}';
// Os treinos rápidos: os de rodada sorteada e os que vêm prontos, com ou sem a música pedida.
const RODADAS = 'ouvido|intervalos|tonica|cifra|frases|ritmo|eco|puxar|compasso|leitura|tom|inversoes|ligar-acordes|decorar|numeros|palavras';
const PRONTOS = 'pulso|escalas|batidas|trocas-de-acordes|dedilhado|graus|vozes|aquecimento';
const GUARDAVEIS = new RegExp(`^/v1/(eu|eu/voz|dicionario|conquistas|praticas-livres|praticas-livres/evolucao|praticas/pontos|praticas/mes\\?mes=[0-9-]{7}|praticas/dia\\?dia=[0-9-]{10}|((${RODADAS})/rodada|${PRONTOS})(\\?.+)?|trilhas|progresso|revisao-rapida|caderno|treino-do-dia|aulas/[a-z0-9-]+|igrejas/${UUID}/(cultos|ministerios|anotacoes|musicas\\?limite=1000|repertorios\\?limite=100|musicas/${UUID}/versoes/${UUID}/letra|cultos/${UUID}/(letras|partituras|roteiro|musicas/${UUID}/treino\\?.+)))$`);
export const guardavel = (caminho: string) => GUARDAVEIS.test(caminho);

/** O plano de ontem não serve hoje. O Brasil não tem horário de verão: Brasília é sempre três horas a menos. */
export const copiaVale = (caminho: string, dados: unknown, agora: number) =>
  caminho !== '/v1/treino-do-dia' || (dados as { dia?: string }).dia === new Date(agora - 3 * 3_600_000).toISOString().slice(0, 10);

/** O navegador diz "Failed to fetch"; quem usa o app precisa ler o que houve. */
export const falhaDeRede = (e: unknown): unknown => ((e as Error | null)?.name === 'AbortError' ? e : new Error(tr('Sem conexão com a internet agora.')));

/** Rede primeiro; sem ela, a cópia. Erro que a API respondeu é resposta, e não falta de internet. */
export async function redeOuCopia<T>(rede: Promise<T>, copia: () => Promise<{ em: number; dados: T } | null>, respondeu: (e: unknown) => boolean, esperaMs = ESPERA_MS): Promise<{ dados: T; em: number | null }> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const demorou = new Promise<'demorou'>((r) => { relogio = setTimeout(() => r('demorou'), esperaMs); });
  try {
    const primeiro = await Promise.race([rede.then((dados) => ({ dados, em: null })), demorou]);
    if (primeiro !== 'demorou') return primeiro;
  } catch (e) {
    const guardada = respondeu(e) ? null : await copia();
    if (guardada) return guardada;
    throw e;
  } finally { clearTimeout(relogio); }
  return (await copia()) ?? { dados: await rede, em: null };
}
