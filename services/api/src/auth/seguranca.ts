import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';

/** Código de 6 números, com gerador criptográfico. */
export function gerarCodigo(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * Hash do código com o segredo do servidor. Sem o segredo, um vazamento do banco
 * não permite testar os 1 milhão de códigos possíveis.
 */
export function hashCodigo(segredo: string, email: string, codigo: string): string {
  return createHmac('sha256', segredo).update(`${email.toLowerCase()}:${codigo}`).digest('hex');
}

/** Token de sessão: 32 bytes aleatórios. Só o hash vai para o banco. */
export function gerarToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
