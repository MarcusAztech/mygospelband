import { ListaMusicas, Saude } from '@mgb/contratos';
import type { z } from 'zod';

/**
 * Endereço da API. No celular com Expo Go, "localhost" é o próprio celular:
 * use o IP do computador na rede ou o endereço publicado da API.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

async function pedir<T extends z.ZodType>(caminho: string, esquema: T): Promise<z.infer<T>> {
  const resposta = await fetch(`${API_URL}${caminho}`);
  if (!resposta.ok) throw new Error(`A API respondeu ${resposta.status}`);
  // Valida a resposta com o mesmo contrato do servidor.
  return esquema.parse(await resposta.json());
}

export const api = {
  saude: () => pedir('/saude', Saude),
  musicas: () => pedir('/v1/musicas', ListaMusicas),
};
