import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import fp from 'fastify-plugin';
import { SCRIPT_IMPRIMIR } from './servicos/planilha.js';

const resumo = (script: string) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

/** Scripts escritos dentro da página do app: o Expo põe alguns, e só esses podem rodar. */
export function scriptsDaPagina(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!).filter((s) => s.trim() !== '');
}

/**
 * O que uma página do app pode carregar. Script só do próprio endereço ou conhecido, então texto digitado
 * por alguém nunca vira código. As abas que o app abre (folha de impressão, partitura) herdam estas regras.
 * O estilo dentro da página fica liberado porque o React Native Web e a folha de impressão dependem dele.
 */
function regrasDoApp(liberados: string[]): string {
  return [
    "default-src 'self'",
    `script-src ${["'self'", ...liberados].join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self' data: blob:",
    "worker-src 'self' blob:",
    "object-src 'self' blob:",
    "frame-src 'self' blob:",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** Resposta de dados não carrega nada, mesmo se alguém a abrir como página. */
const REGRAS_DOS_DADOS = "default-src 'none'; frame-ancestors 'none'";

/**
 * O trabalhador que ouve a música (packages/escuta) roda WebAssembly. Ele segue as regras da própria resposta, então só
 * esta pasta libera isso: a página do app continua sem poder.
 */
const DA_ESCUTA = /^\/escuta\//;
/**
 * A conta de separar os instrumentos usa vários núcleos, e o navegador só deixa em página isolada de outros sites. Como a
 * janela isolada perde o contato com outras que ela abrir, vale só para a tela que precisa.
 */
const TELA_ISOLADA = /^\/ouvir-musica\/?(\?|$)/;

const DA_API = /^\/(v1|mcp|saude)(\/|\?|$)/;

/** Cabeçalhos de segurança do navegador em todas as respostas. Uma rota pode definir o seu, e ele vale. */
export const protecoesDoNavegador = fp<{ pastaWeb?: string }>(async (app, { pastaWeb }) => {
  const scripts = [SCRIPT_IMPRIMIR, ...(pastaWeb ? scriptsDaPagina(readFileSync(join(pastaWeb, 'index.html'), 'utf8')) : [])];
  const doApp = regrasDoApp(scripts.map(resumo));
  const daEscuta = regrasDoApp(["'wasm-unsafe-eval'"]);

  app.addHook('onSend', async (req, res) => {
    const padrao = (nome: string, valor: string) => { if (!res.hasHeader(nome)) res.header(nome, valor); };
    const daApi = DA_API.test(req.url);
    const pagina = String(res.getHeader('content-type') ?? '').startsWith('text/html');
    const escuta = DA_ESCUTA.test(req.url) && !pagina;
    padrao('content-security-policy', daApi && !pagina ? REGRAS_DOS_DADOS : escuta ? daEscuta : doApp);
    if (escuta || (pagina && TELA_ISOLADA.test(req.url))) {
      padrao('cross-origin-embedder-policy', 'require-corp');
      padrao('cross-origin-opener-policy', 'same-origin');
    }
    padrao('strict-transport-security', 'max-age=31536000');
    padrao('x-content-type-options', 'nosniff');
    padrao('x-frame-options', 'DENY');
    // Links assinados e códigos de convite ficam no endereço: não vão para outro site.
    padrao('referrer-policy', 'same-origin');
    padrao('permissions-policy', 'microphone=(self), midi=(self), camera=(), geolocation=(self), payment=(), usb=(), display-capture=()');
    // Dados da igreja não ficam guardados em proxy nem no navegador; quem precisa de cópia é o próprio app.
    if (daApi) padrao('cache-control', 'private, no-store');
  });
}, { name: 'protecoes-do-navegador' });
