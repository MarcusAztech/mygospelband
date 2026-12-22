import { z } from 'zod';

/** Inscrição que o navegador devolve em pushManager.subscribe(). */
export const InscreverPush = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  /** "Chrome no Android": para a pessoa reconhecer o aparelho na lista. */
  aparelho: z.string().trim().max(60).optional(),
});
export type InscreverPush = z.infer<typeof InscreverPush>;

export const AparelhoPush = z.object({ id: z.uuid(), aparelho: z.string().nullable(), criadoEm: z.iso.datetime({ offset: true }) });
export const AparelhosPush = z.object({ itens: z.array(AparelhoPush) });
export type AparelhosPush = z.infer<typeof AparelhosPush>;

/** Nome curto do aparelho a partir do navegador: "Chrome no Android", "Safari no iPhone". */
export function nomeDoAparelho(userAgent: string): string {
  const ua = userAgent;
  const sistema = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : null;
  const navegador = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return sistema ? `${navegador} no ${sistema}` : navegador;
}
