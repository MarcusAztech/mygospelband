import { fraseDaChegada, fraseDoMarco, nomeDoEncontro, pendenciasDaEscala, type Culto, type Vaga } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { contarSugestoesEsperando } from './sugestoes-musica.js';
import type { Mensagem } from '../auth/email.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { assinar, dataPorExtenso, FUSO_AVISOS, type OpcoesAvisos } from './avisos.js';
import { listarMinisterios } from './ministerios.js';
import { listarCultos } from './ministerio.js';
import type { NotaDoEncontro } from '@mgb/contratos';
import { notasDoPeriodo } from './retornos.js';
import { cuidadoDoMinisterio } from './cuidado-equipe.js';
import { coberturaDoMinisterioNoBanco } from './cobertura.js';
import { listarMarcos } from './marcos.js';
import { indicadoresDoMinisterioNoBanco } from './indicadores.js';
import { listarPedidos } from './pedidos-ministerio.js';

const DIA = 86_400_000;
const MARCA = { confirmado: '✓', pendente: '⏳', recusado: '✗' } as const;
const caraDaMedia = (m: number | null) => (m === null ? '' : m >= 2.5 ? '🤩' : m >= 1.75 ? '🙂' : '😕');

/** Segunda-feira da semana (Brasília), "AAAA-MM-DD", se agora já passou das 8h de segunda; senão null. */
export function semanaDoResumo(agora: Date): string | null {
  const b = new Date(agora.getTime() - 3 * 3600_000);
  if (b.getUTCDay() !== 1 || b.getUTCHours() < 8) return null;
  return b.toISOString().slice(0, 10);
}

const diaCurto = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_AVISOS, day: '2-digit', month: '2-digit' }).format(d);

export interface DestinoResumo { igreja_id: string; igreja: string; usuario_id: string; email: string; nome: string }

/** O e-mail da semana: o que falta resolver primeiro, depois cada encontro com quem toca. */
export function mensagemDoResumo(
  d: DestinoResumo, cultos: Culto[], agora: Date, urlPublica: string, segredo: string,
  vagasPorMinisterio: Map<string, Vaga[]> = new Map(), nomesMinisterios: Map<string, string> = new Map(), pedidos = 0,
  notas: NotaDoEncontro[] = [],
  extras: { cuidado?: { ministerio: string; frase: string }[]; pedidosEntrar?: number; mesPassado?: { ministerio: string; frase: string }[]; semReserva?: { ministerio: string; frase: string }[]; celebrar?: string[] } = {},
): Mensagem {
  const base = urlPublica.replace(/\/$/, '');
  const fim = new Date(agora.getTime() + 7 * DIA);
  const daSemana = cultos.filter((c) => { const t = new Date(c.data).getTime(); return t >= agora.getTime() && t < fim.getTime(); });
  const pendencias = pendenciasDaEscala(daSemana, agora, 7, vagasPorMinisterio);
  const nomeDe = (c: Culto) => nomeDoEncontro({ tipo: c.tipo, titulo: c.titulo, ministerio: c.ministerioId ? nomesMinisterios.get(c.ministerioId) ?? null : null });
  const porId = new Map(daSemana.map((c) => [c.id, c]));

  const linhas = [`Oi, ${d.nome.split(' ')[0]}!`, '', `Resumo da semana na ${d.igreja} (${diaCurto(agora)} a ${diaCurto(new Date(fim.getTime() - DIA))}).`, ''];
  if (pendencias.length) {
    linhas.push(`Para resolver (${pendencias.length}):`);
    for (const p of pendencias) linhas.push(`• ${dataPorExtenso(p.data)} · ${nomeDe(porId.get(p.cultoId)!)}: ${p.texto}`);
  } else {
    linhas.push('Nada pendente na escala desta semana. 🎉');
  }
  if (pedidos > 0) {
    linhas.push('', `${pedidos === 1 ? '1 música pedida' : `${pedidos} músicas pedidas`} pelas pessoas da igreja ${pedidos === 1 ? 'espera' : 'esperam'} resposta (no app, em Músicas → Sugeridas).`);
  }
  if (extras.pedidosEntrar) {
    linhas.push('', `${extras.pedidosEntrar === 1 ? '1 pessoa pediu' : `${extras.pedidosEntrar} pessoas pediram`} para entrar num ministério (no app, na aba Ministério → Querem entrar).`);
  }
  if (extras.cuidado?.length) {
    linhas.push('', 'Cuidar da equipe:');
    for (const c of extras.cuidado) linhas.push(`• ${c.ministerio}: ${c.frase}`);
  }
  if (extras.mesPassado?.length) {
    linhas.push('', 'Como a escala andou no mês passado:');
    for (const c of extras.mesPassado) linhas.push(`• ${c.ministerio}: ${c.frase}`);
  }
  if (extras.celebrar?.length) {
    linhas.push('', 'Para celebrar nesta semana:');
    for (const c of extras.celebrar) linhas.push(`• ${c}`);
  }
  if (extras.semReserva?.length) {
    linhas.push('', 'Funções sem reserva (no app, na página do ministério → Quem cobre cada função):');
    for (const c of extras.semReserva) linhas.push(`• ${c.ministerio}: ${c.frase}`);
  }
  if (notas.length) {
    linhas.push('', 'Como foram os encontros da semana passada (segundo quem tocou):');
    for (const n of notas) {
      const nome = nomeDoEncontro({ tipo: n.tipo as Culto['tipo'], titulo: n.titulo, ministerio: n.ministerioId ? nomesMinisterios.get(n.ministerioId) ?? null : null });
      linhas.push(`• ${nome} · ${diaCurto(new Date(n.data))}: ${caraDaMedia(n.media)} ${String(n.media).replace('.', ',')} de 3 (${n.responderam} de ${n.naEscala} contaram)`);
      for (const m of n.melhorar) linhas.push(`   Melhorar: ${m}`);
    }
  }
  linhas.push('', 'Encontros:');
  for (const c of daSemana) {
    linhas.push('', `${nomeDe(c)} · ${dataPorExtenso(c.data)}${c.local ? ` · ${c.local}` : ''}`);
    const chegada = fraseDaChegada(c.data, c.chegadaMin);
    if (chegada) linhas.push(chegada);
    const quem = c.escala.filter((e) => e.confirmacao !== 'recusado').map((e) => `${e.funcao}: ${e.nome.split(' ')[0]} ${MARCA[e.confirmacao]}`);
    linhas.push(quem.length ? quem.join(', ') : 'Ninguém escalado ainda.');
    linhas.push(c.repertorio.length ? `Repertório: ${c.repertorio.length} ${c.repertorio.length === 1 ? 'música' : 'músicas'}` : 'Sem repertório.');
    linhas.push(`${base}/culto/${c.id}`);
  }
  const parar = `${base}/v1/avisos/parar?u=${d.usuario_id}&t=${assinar(segredo, 'parar', d.usuario_id)}`;
  linhas.push('', `—\nMyGospelBand · ${d.igreja}\nVocê recebe este resumo toda segunda porque está na liderança. Não quer mais receber e-mails? ${parar}`);
  const n = daSemana.length;
  return {
    para: d.email,
    assunto: `Semana na ${d.igreja}: ${n} ${n === 1 ? 'encontro' : 'encontros'}${pendencias.length ? `, ${pendencias.length} para resolver` : ', tudo certo'}`,
    texto: linhas.join('\n'),
  };
}

/**
 * Segunda a partir das 8h (Brasília): manda o resumo da semana para cada pessoa da liderança que aceita e-mail,
 * uma vez por igreja e semana, só se a igreja tiver encontro nos próximos 7 dias.
 */
export async function rodarResumoSemanal(banco: Banco, o: OpcoesAvisos, agora = new Date()): Promise<number> {
  const semana = semanaDoResumo(agora);
  if (!semana) return 0;
  const r = await banco.execute<DestinoResumo & Record<string, unknown>>(sql`select * from mgb_resumo_reservar(${semana}, ${o.limite ?? 50})`);
  let enviados = 0;
  for (const d of r.rows) {
    try {
      const { cultos, ministerios, pedidos, notas, cuidado, pedidosEntrar, mesPassado, semReserva, celebrar } = await comContexto(banco, { usuarioId: d.usuario_id, igrejaId: d.igreja_id }, async (tx) => {
        const ministerios = await listarMinisterios(tx);
        const cuidado = [];
        for (const m of ministerios) {
          for (const p of (await cuidadoDoMinisterio(tx, m.id, agora))?.itens ?? []) cuidado.push({ ministerio: m.nome, frase: p.frase });
        }
        // Na primeira semana do mês: o que mudou no mês que fechou em relação ao anterior.
        const mesPassado = [];
        const semReserva = [];
        if (new Date(agora.getTime() - 3 * 3600_000).getUTCDate() <= 7) {
          const fim = new Date(Date.UTC(new Date(agora.getTime() - 3 * 3600_000).getUTCFullYear(), new Date(agora.getTime() - 3 * 3600_000).getUTCMonth(), 1, 3) - 1);
          for (const m of ministerios) {
            for (const frase of (await indicadoresDoMinisterioNoBanco(tx, m.id, 2, fim))?.destaques ?? []) mesPassado.push({ ministerio: m.nome, frase });
            // Também uma vez por mês: onde basta uma pessoa faltar para a vaga ficar aberta (só ministérios com vagas definidas).
            if (!m.vagas?.length) continue;
            for (const f of (await coberturaDoMinisterioNoBanco(tx, m.id, 90, agora))?.funcoes ?? []) {
              if (f.frase) semReserva.push({ ministerio: m.nome, frase: f.frase });
            }
          }
        }
        return {
          celebrar: (await listarMarcos(tx, agora, 6)).slice(0, 8).map(fraseDoMarco),
          mesPassado,
          semReserva: semReserva.slice(0, 6),
          cultos: await listarCultos(tx, agora, new Date(agora.getTime() + 7 * DIA)),
          ministerios,
          pedidos: await contarSugestoesEsperando(tx),
          notas: (await notasDoPeriodo(tx, new Date(agora.getTime() - 7 * DIA), agora)).filter((n) => n.responderam > 0),
          cuidado: cuidado.slice(0, 10),
          pedidosEntrar: (await listarPedidos(tx, d.usuario_id)).length,
        };
      });
      const vagas = new Map(ministerios.map((m) => [m.id, m.vagas ?? []]));
      const nomes = new Map(ministerios.map((m) => [m.id, m.nome]));
      await o.enviador.enviar(mensagemDoResumo(d, cultos, agora, o.urlPublica, o.segredo, vagas, nomes, pedidos, notas, { cuidado, pedidosEntrar, mesPassado, semReserva, celebrar }));
      enviados++;
    } catch (e) {
      o.log?.(`resumo semanal para ${d.usuario_id} falhou`, e);
    }
  }
  return enviados;
}
