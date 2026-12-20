import { Convite, Eu, IgrejaCriada, ListaCultos, ListaMembros, ListaMusicas, Saude, Sessao } from '@mgb/contratos';
import { z } from 'zod';

/**
 * Endereço da API. No celular com Expo Go, "localhost" é o próprio celular:
 * use o IP do computador na rede ou o endereço publicado da API.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export class ErroApi extends Error {
  constructor(readonly status: number, mensagem: string) {
    super(mensagem);
  }
}

interface Opcoes {
  metodo?: 'GET' | 'POST';
  corpo?: unknown;
  token?: string | null;
}

async function pedir<T extends z.ZodType>(caminho: string, esquema: T, opcoes: Opcoes = {}): Promise<z.infer<T>> {
  const cabecalhos: Record<string, string> = {};
  if (opcoes.corpo !== undefined) cabecalhos['content-type'] = 'application/json';
  if (opcoes.token) cabecalhos.authorization = `Bearer ${opcoes.token}`;
  const resposta = await fetch(`${API_URL}${caminho}`, {
    method: opcoes.metodo ?? 'GET',
    headers: cabecalhos,
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new ErroApi(resposta.status, erro?.mensagem ?? `A API respondeu ${resposta.status}`);
  }
  if (resposta.status === 204) return esquema.parse(null);
  // Valida a resposta com o mesmo contrato do servidor.
  return esquema.parse(await resposta.json());
}

export const api = {
  saude: () => pedir('/saude', Saude),
  musicas: () => pedir('/v1/musicas', ListaMusicas),
  pedirCodigo: (email: string) =>
    pedir('/v1/auth/codigo', z.object({ enviado: z.literal(true) }), { metodo: 'POST', corpo: { email } }),
  entrar: (email: string, codigo: string, aparelho?: string) =>
    pedir('/v1/auth/entrar', Sessao, { metodo: 'POST', corpo: { email, codigo, aparelho } }),
  sair: (token: string) => pedir('/v1/auth/sair', z.null(), { metodo: 'POST', token }),
  eu: (token: string) => pedir('/v1/eu', Eu, { token }),
  criarIgreja: (token: string, nome: string) =>
    pedir('/v1/igrejas', IgrejaCriada, { metodo: 'POST', corpo: { nome }, token }),
  criarConvite: (token: string, igrejaId: string) =>
    pedir(`/v1/igrejas/${igrejaId}/convites`, Convite, { metodo: 'POST', corpo: {}, token }),
  aceitarConvite: (token: string, codigo: string) =>
    pedir('/v1/convites/aceitar', z.object({ igrejaId: z.uuid() }), { metodo: 'POST', corpo: { codigo }, token }),
  cultos: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/cultos`, ListaCultos, { token }),
  confirmarEscala: (token: string, igrejaId: string, escalaId: string, confirmacao: 'confirmado' | 'recusado') =>
    pedir(`/v1/igrejas/${igrejaId}/escalas/${escalaId}/confirmacao`, z.object({ confirmacao: z.string() }),
      { metodo: 'POST', corpo: { confirmacao }, token }),
  membros: (token: string, igrejaId: string) => pedir(`/v1/igrejas/${igrejaId}/membros`, ListaMembros, { token }),
};
