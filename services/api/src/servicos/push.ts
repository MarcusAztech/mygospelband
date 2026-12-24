import { categoriaDoPush } from '@mgb/contratos';
import { enderecoDePush } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import webpush from 'web-push';
import type { Banco } from '../db/cliente.js';
import { traduzirPush } from '../idioma/push.js';

/** O que aparece na notificação. `url` é o caminho do app que abre ao tocar. */
export interface CargaPush {
  titulo: string;
  corpo: string;
  /** O corpo foi escrito por uma pessoa (mensagem, recado, nota): sai como está, sem tradução. */
  escrito?: boolean;
  url: string;
  /** Notificações com a mesma etiqueta se substituem no aparelho. */
  etiqueta?: string;
  /** Botões na notificação (até 2). `url` é um POST do mesmo site que funciona sem login (link assinado). */
  /** Botões da notificação (até 2): POST no link assinado. `feito` é o texto que aparece depois. */
  acoes?: { acao: string; titulo: string; url: string; feito?: string }[];
}

export interface InscricaoPush {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Quem entrega no aparelho. Em teste, fica na memória. */
export interface EnviadorPush {
  /** "sumiu" quando o aparelho não existe mais (a inscrição é apagada). */
  enviar(inscricao: InscricaoPush, carga: CargaPush): Promise<'ok' | 'sumiu'>;
}

/** Chaves VAPID: gera um par e guarda; se outra API já guardou, usa o que está no banco. */
export async function chavesPush(banco: Banco): Promise<{ publica: string; privada: string }> {
  const novas = webpush.generateVAPIDKeys();
  const r = await banco.execute<{ publica: string; privada: string } & Record<string, unknown>>(sql`select * from mgb_push_chaves(${novas.publicKey}, ${novas.privateKey})`);
  return r.rows[0]!;
}

/** Envia pelo Web Push padrão (Chrome, Firefox, Edge e Safari com o app na tela de início). */
export function enviadorWebPush(chaves: { publica: string; privada: string }, assunto: string): EnviadorPush {
  const vapidDetails = { subject: assunto, publicKey: chaves.publica, privateKey: chaves.privada };
  return {
    async enviar(i, carga) {
      // Inscrição guardada antes da conferência do endereço: não sai pedido nenhum, e ela é apagada.
      if (!enderecoDePush(i.endpoint)) return 'sumiu';
      try {
        await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(carga),
          { vapidDetails, TTL: 24 * 3600, urgency: 'normal', timeout: 10_000 });
        return 'ok';
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) return 'sumiu';
        throw e;
      }
    },
  };
}

export class EnviadorPushMemoria implements EnviadorPush {
  enviados: { endpoint: string; carga: CargaPush }[] = [];
  sumidos = new Set<string>();
  async enviar(i: InscricaoPush, carga: CargaPush) {
    if (this.sumidos.has(i.endpoint)) return 'sumiu' as const;
    this.enviados.push({ endpoint: i.endpoint, carga });
    return 'ok' as const;
  }
}

/** Manda a notificação para todos os aparelhos dessas pessoas. Erro num aparelho não para os outros. Devolve quantos receberam. */
export async function avisarPorPush(
  banco: Banco, enviador: EnviadorPush, usuarioIds: string[], carga: CargaPush, log?: (msg: string, erro?: unknown) => void,
): Promise<number> {
  if (usuarioIds.length === 0) return 0;
  const pessoas = `{${[...new Set(usuarioIds)].join(',')}}`;
  const r = await banco.execute<InscricaoPush & { usuario_id: string } & Record<string, unknown>>(
    sql`select * from mgb_push_de(${pessoas}::uuid[], ${categoriaDoPush(carga.etiqueta)}::text)`);
  const { rows } = r.rows.length
    ? await banco.execute<{ usuario_id: string; idioma: string } & Record<string, unknown>>(sql`select * from mgb_idiomas_de(${pessoas}::uuid[])`)
    : { rows: [] };
  const idiomaDe = new Map(rows.map((l) => [l.usuario_id, l.idioma]));
  let ok = 0;
  for (const i of r.rows) {
    try {
      if ((await enviador.enviar(i, traduzirPush(carga, idiomaDe.get(i.usuario_id)))) === 'sumiu') await banco.execute(sql`select mgb_push_remover(${i.endpoint})`);
      else ok++;
    } catch (e) { log?.('push não saiu', e); }
  }
  return ok;
}

/** Push da API: chave pública para o app e envio para as pessoas. As chaves só são lidas do banco no primeiro uso. */
export interface Push {
  chave(): Promise<string>;
  avisar(usuarioIds: string[], carga: CargaPush): Promise<number>;
}

/**
 * `assunto` é o contato que os serviços de push pedem (URL https do app ou mailto:).
 * Sem `enviador`, usa o Web Push de verdade.
 */
export function criarPush(banco: Banco, o: { enviador?: EnviadorPush; assunto: string; log?: (msg: string, erro?: unknown) => void }): Push {
  let pronto: Promise<{ publica: string; enviador: EnviadorPush }> | null = null;
  const iniciar = () => {
    pronto ??= chavesPush(banco).then((c) => ({ publica: c.publica, enviador: o.enviador ?? enviadorWebPush(c, o.assunto) }))
      .catch((e: unknown) => { pronto = null; throw e; });
    return pronto;
  };
  return {
    chave: async () => (await iniciar()).publica,
    avisar: async (ids, carga) => avisarPorPush(banco, (await iniciar()).enviador, ids, carga, o.log),
  };
}
