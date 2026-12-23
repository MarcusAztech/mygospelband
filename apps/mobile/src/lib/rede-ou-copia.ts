/** Regras da cópia para usar sem internet, sem nada do navegador, para poder testar. */
const ESPERA_MS = 6000;

const UUID = '[0-9a-f-]{36}';
const GUARDAVEIS = new RegExp(`^/v1/(eu|trilhas|progresso|aulas/[a-z0-9-]+|igrejas/${UUID}/(cultos|ministerios|anotacoes|musicas\\?limite=1000|repertorios\\?limite=100|musicas/${UUID}/versoes/${UUID}/letra|cultos/${UUID}/(letras|partituras|roteiro|musicas/${UUID}/treino\\?.+)))$`);
export const guardavel = (caminho: string) => GUARDAVEIS.test(caminho);

/** O navegador diz "Failed to fetch"; quem usa o app precisa ler o que houve. */
export const falhaDeRede = (e: unknown): unknown => ((e as Error | null)?.name === 'AbortError' ? e : new Error('Sem conexão com a internet agora.'));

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
