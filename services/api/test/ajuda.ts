import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { migrar } from '../src/db/migrar.js';

export const URL_DONO = process.env.DATABASE_URL;
export const URL_APP = process.env.DATABASE_URL_APP;
export const temBanco = Boolean(URL_DONO && URL_APP);

export interface Cenario {
  rodada: string;
  igrejaA: string;
  igrejaB: string;
  usuarioA: string;
  usuarioB: string;
  cultoA: string;
  cultoB: string;
  musicaPublica: string;
  musicaDeA: string;
  musicaDeB: string;
}

/**
 * Aplica as migrações e cria, com o usuário dono, duas igrejas com dados parecidos.
 * Cada rodada usa nomes únicos, então os testes não dependem de banco vazio.
 */
export async function prepararCenario(): Promise<Cenario> {
  await migrar(URL_DONO!);
  const dono = new pg.Client({ connectionString: URL_DONO });
  await dono.connect();
  try {
    const rodada = randomUUID().slice(0, 8);
    const um = async (sql: string, params: unknown[]) => (await dono.query(sql, params)).rows[0].id as string;

    const igrejaA = await um(`insert into igrejas (nome, subdominio) values ($1, $2) returning id`, [`Igreja A ${rodada}`, `a-${rodada}`]);
    const igrejaB = await um(`insert into igrejas (nome, subdominio) values ($1, $2) returning id`, [`Igreja B ${rodada}`, `b-${rodada}`]);
    const usuarioA = await um(`insert into usuarios (nome, email) values ($1, $2) returning id`, ['Ana', `ana-${rodada}@exemplo.com`]);
    const usuarioB = await um(`insert into usuarios (nome, email) values ($1, $2) returning id`, ['Bruno', `bruno-${rodada}@exemplo.com`]);
    await dono.query(`insert into membros (igreja_id, usuario_id, papel) values ($1, $2, 'lider'), ($3, $4, 'lider')`,
      [igrejaA, usuarioA, igrejaB, usuarioB]);
    const cultoA = await um(`insert into cultos (igreja_id, data) values ($1, now()) returning id`, [igrejaA]);
    const cultoB = await um(`insert into cultos (igreja_id, data) values ($1, now()) returning id`, [igrejaB]);
    const musicaPublica = await um(
      `insert into musicas (camada, titulo, origem_declarada) values ('nosso', $1, 'teste') returning id`, [`Pública ${rodada}`]);
    const musicaDeA = await um(
      `insert into musicas (igreja_id, camada, titulo, origem_declarada) values ($1, 'igreja', $2, 'teste') returning id`,
      [igrejaA, `Da A ${rodada}`]);
    const musicaDeB = await um(
      `insert into musicas (igreja_id, camada, titulo, origem_declarada) values ($1, 'igreja', $2, 'teste') returning id`,
      [igrejaB, `Da B ${rodada}`]);
    return { rodada, igrejaA, igrejaB, usuarioA, usuarioB, cultoA, cultoB, musicaPublica, musicaDeA, musicaDeB };
  } finally {
    await dono.end();
  }
}

export const SEGREDO_TESTE = 'segredo-de-teste-com-mais-de-32-caracteres';

/** Guarda os códigos "enviados" para o teste ler, em vez de mandar e-mail. */
export class EnviadorMemoria {
  ultimo = new Map<string, string>();
  mensagens: { para: string; assunto: string; texto: string }[] = [];
  async enviarCodigo(email: string, codigo: string): Promise<void> {
    this.ultimo.set(email, codigo);
  }
  async enviar(m: { para: string; assunto: string; texto: string }): Promise<void> {
    this.mensagens.push(m);
  }
}

type AppTeste = { inject: (o: { method: 'POST'; url: string; payload: unknown }) => Promise<{ json: () => any }> };

/** Faz o login completo e devolve o token. */
export async function logar(app: AppTeste, enviador: EnviadorMemoria, email: string): Promise<string> {
  await app.inject({ method: 'POST', url: '/v1/auth/codigo', payload: { email } });
  const r = await app.inject({ method: 'POST', url: '/v1/auth/entrar', payload: { email, codigo: enviador.ultimo.get(email)! } });
  return r.json().token;
}
