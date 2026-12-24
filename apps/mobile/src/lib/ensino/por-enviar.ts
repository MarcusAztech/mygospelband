import { tr } from '@/lib/idioma';
import type { EnviarResultado, RegistrarPraticaLivre, RegistrarTreino, RegistrarTrocas } from '@mgb/contratos';

/** O que cada tipo de nota leva. `ids` são os da rota: a aula, ou a igreja e a música. */
export interface CorposDeNota { aula: EnviarResultado; treino: RegistrarTreino; livre: RegistrarPraticaLivre; trocas: RegistrarTrocas }
export type TipoDeNota = keyof CorposDeNota;
export interface Nota { tipo: TipoDeNota; ids: string[]; corpo: Record<string, unknown> & { envioId: string; feitoEm: string } }

const ESPERA_MS = 12_000;
const VALIDADE_MS = 30 * 86_400_000;

/** Sem resposta, ou com o servidor fora do ar, a nota espera. Recusa da API é resposta: repetir não muda nada. */
export function oQueFazer(erro: unknown): 'guardar' | 'desistir' | 'entrar' {
  const status = (erro as { status?: unknown } | null)?.status;
  if (typeof status !== 'number' || status >= 500 || status === 408 || status === 429) return 'guardar';
  return status === 401 ? 'entrar' : 'desistir';
}

/** Só precisa não se repetir entre as notas de uma pessoa. O `crypto.randomUUID` falta no celular e em página sem https. */
const novoCodigo = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

interface Partes {
  ler: () => Promise<string | null>;
  gravar: (valor: string) => Promise<void>;
  lerDono: () => Promise<string | null>;
  gravarDono: (usuarioId: string) => Promise<void>;
  enviar: (token: string, nota: Nota) => Promise<unknown>;
  agora?: () => number;
  esperaMs?: number;
}

/** As notas que ainda não chegaram ao servidor. São de uma pessoa só: sair da conta apaga. */
export function criarFila({ ler, gravar, lerDono, gravarDono, enviar, agora = Date.now, esperaMs = ESPERA_MS }: Partes) {
  let total = 0;
  let aulas: string[] = [];
  let sessao = 0;
  let enviando: Promise<number> | null = null;
  let vez: Promise<unknown> = Promise.resolve();
  const olhando = new Set<() => void>();

  const lerNotas = async (): Promise<Nota[]> => {
    try {
      const notas: unknown = JSON.parse((await ler()) ?? '[]');
      return Array.isArray(notas) ? notas.filter((n: Nota) => agora() - Date.parse(n?.corpo?.feitoEm) < VALIDADE_MS) : [];
    } catch { return []; }
  };
  const contar = (notas: Nota[]) => {
    if (notas.length === total) return;
    total = notas.length;
    aulas = notas.flatMap((n) => (n.tipo === 'aula' ? n.ids : []));
    olhando.forEach((f) => f());
  };
  /** Uma mudança de cada vez: duas notas juntas não podem apagar uma à outra. */
  const mudar = (como: (notas: Nota[]) => Nota[]) => {
    const feita = vez.then(async () => { const novas = como(await lerNotas()); await gravar(JSON.stringify(novas)); contar(novas); });
    vez = feita.catch(() => undefined);
    return feita;
  };
  const comPrazo = async (token: string, nota: Nota) => {
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const demorou = new Promise<never>((_, recusar) => { relogio = setTimeout(() => recusar(new Error(tr('A internet não respondeu.'))), esperaMs); });
    try { return await Promise.race([enviar(token, nota), demorou]); } finally { clearTimeout(relogio); }
  };

  const enviarGuardadas = async (token: string) => {
    const minha = sessao;
    let foram = 0;
    await vez;
    for (const nota of await lerNotas()) {
      try {
        await comPrazo(token, nota);
        foram++;
      } catch (erro) {
        const acao = oQueFazer(erro);
        if (acao === 'entrar') break;
        if (acao === 'guardar') {
          // O servidor respondeu mal só a esta; sem resposta nenhuma, as outras também não iriam.
          if (typeof (erro as { status?: unknown }).status === 'number') continue;
          break;
        }
      }
      if (minha !== sessao) break;
      await mudar((notas) => notas.filter((n) => n.corpo.envioId !== nota.corpo.envioId));
    }
    return foram;
  };

  return {
    quantas: () => total,
    /** As aulas com nota ainda no aparelho. É a mesma lista até a fila mudar. */
    aulasEsperando: () => aulas,
    assinar: (f: () => void) => { olhando.add(f); return () => { olhando.delete(f); }; },
    abrir: async () => { await vez; contar(await lerNotas()); },
    esquecer: async () => { sessao++; await mudar(() => []); await gravarDono(''); },
    /** Quem está na conta agora. Sessão vencida não apaga nada, mas a nota de uma pessoa nunca vai na conta de outra. */
    async deQuem(usuarioId: string) {
      const dono = await lerDono();
      if (dono === usuarioId) return;
      if (dono) { sessao++; await mudar(() => []); }
      await gravarDono(usuarioId);
    },
    /** Devolve a resposta do servidor ou, sem internet, null: a nota ficou no aparelho. */
    async enviarOuGuardar<T extends TipoDeNota>(token: string, tipo: T, ids: string[], corpo: CorposDeNota[T]): Promise<unknown> {
      const minha = sessao;
      const nota: Nota = { tipo, ids, corpo: { ...corpo, envioId: novoCodigo(), feitoEm: new Date(agora()).toISOString() } };
      try { return await comPrazo(token, nota); } catch (erro) {
        if (oQueFazer(erro) !== 'guardar' || minha !== sessao) throw erro;
        await mudar((notas) => [...notas, nota]);
        return null;
      }
    },
    /** Manda o que espera e diz quantas foram. Chamado de novo enquanto envia, é o mesmo envio. */
    enviarTudo: (token: string) => (enviando ??= enviarGuardadas(token).finally(() => { enviando = null; })),
  };
}

export const fraseDaFila = (quantas: number) => (quantas === 1
  ? tr('Sem conexão agora. Sua nota ficou guardada neste aparelho e vai sozinha quando a internet voltar, sem perder o dia.')
  : tr('Sem conexão agora. Suas {0} notas ficaram guardadas neste aparelho e vão sozinhas quando a internet voltar, sem perder o dia.', quantas));
