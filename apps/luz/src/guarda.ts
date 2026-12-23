import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Culto, PontoPalco } from '@mgb/contratos';
import { z } from 'zod';
import { TIPOS } from './artnet.js';

/** Configuração e último culto baixado, numa pasta do usuário. O token fica legível só para o dono do computador. */

export const PASTA = process.env.MGB_LUZ_PASTA ?? join(homedir(), '.mygospelband-luz');

const Config = z.object({
  servidor: z.url().default('https://mygospelband.aztech.dev.br'),
  token: z.string().nullable().default(null),
  igrejaId: z.uuid().nullable().default(null),
  fitas: z.array(z.string()).default([]),
  refletores: z.array(z.object({ ip: z.string(), universo: z.number().int(), canal: z.number().int(), canais: z.string(),
    trechos: z.number().int().optional(), nome: z.string().optional(), controlador: z.string().optional(),
    tipo: z.enum(TIPOS).optional(), modelo: z.object({ id: z.string(), modo: z.string() }).optional(),
    disco: z.array(z.object({ cor: z.string(), valor: z.number().int() })).optional() })).default([]),
  holyrics: z.object({ endereco: z.url(), token: z.string() }).nullable().default(null),
  senha: z.string().nullable().default(null),
});
export type Config = z.infer<typeof Config>;

const Baixado = z.object({ em: z.string(), cultos: z.array(Culto) });
export type Baixado = z.infer<typeof Baixado>;

const Mira = z.object({ pan: z.number().min(0).max(1), tilt: z.number().min(0).max(1) });
const Marcacao = z.object({
  miras: z.record(z.string(), z.object({ palco: Mira.optional(), alto: Mira.optional() })).default({}),
  foto: z.number().nullable(), marcas: z.record(z.string(), z.array(PontoPalco).min(1).max(2)) });
export type Marcacao = z.infer<typeof Marcacao>;

async function ler<T>(nome: string, tipo: z.ZodType<T>, pasta: string): Promise<T | null> {
  try {
    return tipo.parse(JSON.parse(await readFile(join(pasta, nome), 'utf8')));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error(`O arquivo ${join(pasta, nome)} está estragado. Apague-o e configure de novo.`);
  }
}

/** Grava ao lado e troca: faltar luz no meio não deixa o arquivo pela metade. */
async function gravar(nome: string, dados: unknown, pasta: string) {
  await mkdir(pasta, { recursive: true, mode: 0o700 });
  const destino = join(pasta, nome);
  await writeFile(`${destino}.novo`, JSON.stringify(dados, null, 2), { mode: 0o600 });
  await rename(`${destino}.novo`, destino);
}

export const lerConfig = async (pasta = PASTA): Promise<Config> => (await ler('config.json', Config, pasta)) ?? Config.parse({});
export const gravarConfig = (c: Config, pasta = PASTA) => gravar('config.json', c, pasta);
export const gravarBaixado = (b: Baixado, pasta = PASTA) => gravar('cultos.json', b, pasta);
/** O culto guardado é só uma cópia: se estragou, segue sem ele em vez de impedir o programa de abrir. */
export const lerBaixado = (pasta = PASTA): Promise<Baixado | null> => ler('cultos.json', Baixado, pasta).catch(() => null);

/** Marcação estragada não pode impedir a luz do culto: segue sem ela, e a pessoa marca de novo. */
export const lerPalco = async (pasta = PASTA): Promise<Marcacao> => (await ler('palco.json', Marcacao, pasta).catch(() => null)) ?? { foto: null, marcas: {}, miras: {} };
export const gravarPalco = (m: Marcacao, pasta = PASTA) => gravar('palco.json', m, pasta);
