/** Ao entrar pela primeira vez, o nome é o começo do e-mail: "joao.silva22". A banda não reconhece ninguém assim. */
export const nomeDoEmail = (nome: string, email: string): boolean => nome.trim() === email.split('@')[0];

/** Pergunta uma vez só: quem já disse o nome ou o que toca não vê mais. */
export const faltaApresentar = (usuario: { nome: string; email: string }, instrumentos: string[]): boolean =>
  instrumentos.length === 0 && nomeDoEmail(usuario.nome, usuario.email);
