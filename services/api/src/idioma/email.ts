import { sql } from 'drizzle-orm';
import type { EnviadorEmail, Mensagem } from '../auth/email.js';
import type { Banco } from '../db/cliente.js';
import { emTres, type Idioma } from '../servicos/pagina.js';
import { traduzirAviso } from './push.js';

const LOCALE = { pt: 'pt-BR', es: 'es-419', en: 'en-US' } as const;
const ENCONTRO = { culto: ['culto', 'culto', 'service'], ensaio: ['ensaio', 'ensayo', 'rehearsal'], evento: ['evento', 'evento', 'event'] } as const;

/** O e-mail escrito nos três idiomas: sai em português e leva junto como escrever no idioma de quem recebe. */
export function nosTresIdiomas(usuarioId: string, escrever: (idioma: Idioma) => { assunto: string; texto: string }) {
  return { ...escrever('pt'), usuarioId, em: escrever };
}

/** As palavras que se repetem nos e-mails. */
export function vocabulario(idioma: Idioma) {
  const t = emTres(idioma);
  return {
    t,
    locale: LOCALE[idioma],
    /** Data por extenso, função, regra ou outra frase que já veio pronta em português. */
    de: (frase: string) => (idioma === 'pt' ? frase : traduzirAviso(frase, idioma === 'es' ? 0 : 1)),
    /** Como o e-mail chama o encontro: "no culto", "en el culto", "at the service", com o nome entre aspas se houver. */
    encontro(a: { tipo_evento?: 'culto' | 'ensaio' | 'evento' | null | undefined; titulo?: string | null | undefined }) {
      const palavra = ENCONTRO[a.tipo_evento ?? 'culto'][idioma === 'pt' ? 0 : idioma === 'es' ? 1 : 2];
      const titulo = a.titulo?.trim();
      const nome = titulo ? `${palavra} “${titulo}”` : palavra;
      return {
        ao: t(`ao ${nome}`, `al ${nome}`, `to the ${nome}`),
        no: t(`no ${nome}`, `en el ${nome}`, `at the ${nome}`),
        do: t(`do ${nome}`, `del ${nome}`, `for the ${nome}`),
        o: t(`o ${nome}`, `el ${nome}`, `the ${nome}`),
        curto: titulo ? `“${titulo}”` : palavra,
      };
    },
    rodape: (igreja: string, parar: string) => `\n\n—\nMyGospelBand · ${igreja}\n${t(
      'Não quer mais receber estes avisos por e-mail?', '¿No quieres recibir más estos avisos por correo?', 'Don\'t want these emails anymore?')} ${parar}`,
  };
}

/**
 * Entrega cada e-mail no idioma guardado de quem recebe. Se a consulta falhar, sai em português.
 * `despachados` espera as consultas em andamento (não o envio), para o e-mail já estar entregue ao
 * enviador quando a resposta do pedido sai.
 */
export function comIdioma(banco: Banco, base: EnviadorEmail): EnviadorEmail & { despachados(): Promise<unknown> } {
  const consultando = new Set<Promise<unknown>>();
  return {
    enviarCodigo: (email, codigo, idioma) => base.enviarCodigo(email, codigo, idioma),
    despachados: () => Promise.allSettled([...consultando]),
    async enviar(m: Mensagem) {
      const { usuarioId, em, ...pronta } = m;
      if (!usuarioId || !em) return base.enviar(pronta);
      const despacho = banco.execute<{ idioma: string } & Record<string, unknown>>(sql`select * from mgb_idiomas_de(${`{${usuarioId}}`}::uuid[])`)
        .then((r) => r.rows[0]?.idioma, () => undefined)
        // Dentro de um objeto para a espera parar aqui, sem aguardar o envio.
        .then((idioma) => ({ envio: base.enviar(idioma === 'es' || idioma === 'en' ? { ...pronta, ...em(idioma) } : pronta) }));
      consultando.add(despacho);
      try {
        await (await despacho).envio;
      } finally {
        consultando.delete(despacho);
      }
    },
  };
}
