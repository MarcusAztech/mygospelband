import { randomInt } from 'node:crypto';

/** "Igreja Cen Brasília" -> "igreja-cen-brasilia" */
export function paraSubdominio(nome: string): string {
  const base = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return base || 'igreja';
}

/** Código de convite fácil de ditar: 8 caracteres sem 0/O, 1/I/L. */
export function gerarCodigoConvite(): string {
  const alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => alfabeto[randomInt(alfabeto.length)]).join('');
}

export function sufixoAleatorio(): string {
  return randomInt(36 ** 4).toString(36).padStart(4, '0');
}
