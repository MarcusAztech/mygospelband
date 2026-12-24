import { traduzirResumo } from '../idioma/lideranca.js';
import { listarLixeira, listarLixeiraMinisterios, lixeiraVencendo } from './lixeira.js';
import { enquetesPoucoVotadas, listarDenuncias } from './conversa.js';
import { sugestoesNaoLidas } from './sugestoes-ministerio.js';
import { metasDaSemana } from './metas-ministerio.js';
import { equipamentosComProblema } from './equipamentos.js';
import { passosDaSemana } from './passos-ministerio.js';
import { comprasEsperando } from './compras-ministerio.js';
import { obrigadosDaSemana } from './obrigados.js';
import { encontrosSemCulto, fraseDaChegada, fraseDoMarco, nomeDoEncontro, nomeDoMes, aniversariosDaSemana, pausasDaSemana, pendenciasDaEscala, type Culto, type Vaga } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import { contarSugestoesEsperando } from './sugestoes-musica.js';
import type { Mensagem } from '../auth/email.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { assinar, dataPorExtenso, FUSO_AVISOS, type OpcoesAvisos } from './avisos.js';
import { listarMinisterios } from './ministerios.js';
import { listarCultos } from './ministerio.js';
import type { NotaDoEncontro } from '@mgb/contratos';
import { notasDoPeriodo } from './retornos.js';
import { cuidadoDoMinisterio, pausasDoMinisterio } from './cuidado-equipe.js';
import { listarAniversariantes } from './aniversarios.js';
import { coberturaDoMinisterioNoBanco } from './cobertura.js';
import { listarMarcos } from './marcos.js';
import { indicadoresDoMinisterioNoBanco } from './indicadores.js';
import { listarPedidos } from './pedidos-ministerio.js';
import { listarRecados } from './recados.js';
import type { Recado } from '@mgb/contratos';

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

/**
 * Do dia 20 em diante (Brasília): por ministério, quantos encontros do mês que vem ainda estão sem ninguém escalado,
 * ou se o mês nem tem encontro criado (só para ministério com dia de encontro cadastrado). Antes do dia 20: nada.
 */
export function mesQueVem(
  cultosDoMes: Pick<Culto, 'ministerioId' | 'escala'>[], ministerios: { id: string; nome: string; encontros: unknown[] }[], agora: Date,
): { ministerio: string; frase: string }[] {
  const local = new Date(agora.getTime() - 3 * 3600_000);
  if (local.getUTCDate() < 20) return [];
  const proximo = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1));
  const mes = nomeDoMes(`${proximo.getUTCFullYear()}-${String(proximo.getUTCMonth() + 1).padStart(2, '0')}`);
  return ministerios.flatMap((m) => {
    const deles = cultosDoMes.filter((c) => c.ministerioId === m.id);
    if (deles.length === 0) return m.encontros.length ? [{ ministerio: m.nome, frase: `${mes} ainda não tem encontros criados` }] : [];
    const vazios = deles.filter((c) => !c.escala.some((e) => e.confirmacao !== 'recusado')).length;
    if (vazios === 0) return [];
    return [{ ministerio: m.nome, frase: vazios === deles.length
      ? (deles.length === 1 ? `o encontro de ${mes} ainda não tem gente escalada` : `nenhum dos ${deles.length} encontros de ${mes} tem gente escalada`)
      : `${vazios} de ${deles.length} encontros de ${mes} ainda sem ninguém escalado` }];
  });
}

/** Por ministério com horário fixo: encontros das próximas 2 semanas que ainda não foram criados. */
export function faltaCriarNosMinisterios(
  ministerios: { id: string; nome: string; encontros: { dia: number; hora: string; nome: string }[] }[],
  cultos: Pick<Culto, 'ministerioId' | 'data'>[], agora: Date,
): { ministerio: string; frase: string }[] {
  return ministerios.flatMap((m) => {
    const faltam = encontrosSemCulto(m.encontros, cultos.filter((c) => c.ministerioId === m.id), agora);
    if (!faltam.length) return [];
    const quais = faltam.map((f) => `${f.encontro.nome} ${diaCurto(f.data)}`).join(', ');
    return [{ ministerio: m.nome, frase: `${faltam.length === 1 ? 'falta criar 1 encontro' : `faltam criar ${faltam.length} encontros`} (${quais})` }];
  });
}

export interface DestinoResumo { igreja_id: string; igreja: string; usuario_id: string; email: string; nome: string }

/** O e-mail da semana: o que falta resolver primeiro, depois cada encontro com quem toca. */
export function mensagemDoResumo(
  d: DestinoResumo, cultos: Culto[], agora: Date, urlPublica: string, segredo: string,
  vagasPorMinisterio: Map<string, Vaga[]> = new Map(), nomesMinisterios: Map<string, string> = new Map(), pedidos = 0,
  notas: NotaDoEncontro[] = [],
  extras: { cuidado?: { ministerio: string; frase: string }[]; pedidosEntrar?: number; mesPassado?: { ministerio: string; frase: string }[]; mesQueVem?: { ministerio: string; frase: string }[]; semReserva?: { ministerio: string; frase: string }[]; celebrar?: string[]; faltaCriar?: { ministerio: string; frase: string }[]; lixeira?: string[]; pausas?: string[]; aniversarios?: string[]; denuncias?: number; recados?: string[]; agendados?: string[]; enquetes?: string[]; sugestoes?: string[]; metas?: string[]; equipamentos?: string[]; passos?: string[]; compras?: string[]; obrigados?: string[] } = {},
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
  if (extras.denuncias) {
    linhas.push('', `${extras.denuncias === 1 ? '1 mensagem denunciada na conversa espera' : `${extras.denuncias} mensagens denunciadas na conversa esperam`} a sua decisão (no app, no Hoje → Mensagens denunciadas).`);
  }
  if (extras.recados?.length) {
    linhas.push('', 'Recados do mural que pouca gente abriu (no app, no mural, dá para lembrar quem não abriu):');
    for (const c of extras.recados) linhas.push(`• ${c}`);
  }
  if (extras.agendados?.length) {
    linhas.push('', 'Recados agendados para sair no mural nesta semana:');
    for (const c of extras.agendados) linhas.push(`• ${c}`);
  }
  if (extras.enquetes?.length) {
    linhas.push('', 'Enquetes da conversa com pouca gente votando (no app, na enquete, dá para lembrar quem não votou):');
    for (const c of extras.enquetes) linhas.push(`• ${c}`);
  }
  if (extras.sugestoes?.length) {
    linhas.push('', 'Caixinha de sugestões (no app, na página de cada ministério):');
    for (const c of extras.sugestoes) linhas.push(`• ${c}`);
  }
  if (extras.metas?.length) {
    linhas.push('', 'Metas dos ministérios (no app, na página de cada ministério):');
    for (const c of extras.metas) linhas.push(`• ${c}`);
  }
  if (extras.equipamentos?.length) {
    linhas.push('', 'Equipamentos com problema (no app, na página de cada ministério):');
    for (const c of extras.equipamentos) linhas.push(`• ${c}`);
  }
  if (extras.obrigados?.length) {
    linhas.push('', 'Obrigados da semana (a equipe agradecendo umas às outras):');
    for (const c of extras.obrigados) linhas.push(`• ${c}`);
  }
  if (extras.compras?.length) {
    linhas.push('', 'Pedidos de compra esperando você (no app, na aba Recursos de cada ministério):');
    for (const c of extras.compras) linhas.push(`• ${c}`);
  }
  if (extras.passos?.length) {
    linhas.push('', 'Primeiros passos de quem chegou (no app, na aba Pessoas de cada ministério):');
    for (const c of extras.passos) linhas.push(`• ${c}`);
  }
  if (extras.cuidado?.length) {
    linhas.push('', 'Cuidar da equipe:');
    for (const c of extras.cuidado) linhas.push(`• ${c.ministerio}: ${c.frase}`);
  }
  if (extras.mesPassado?.length) {
    linhas.push('', 'Como a escala andou no mês passado:');
    for (const c of extras.mesPassado) linhas.push(`• ${c.ministerio}: ${c.frase}`);
  }
  if (extras.faltaCriar?.length) {
    linhas.push('', 'Encontros fixos das próximas 2 semanas que ainda não têm escala (no app, na página do ministério → Montar as próximas semanas):');
    for (const c of extras.faltaCriar) linhas.push(`• ${c.ministerio}: ${c.frase}`);
  }
  if (extras.aniversarios?.length) {
    linhas.push('', 'Aniversários nesta semana:');
    for (const c of extras.aniversarios) linhas.push(`• ${c}`);
  }
  if (extras.pausas?.length) {
    linhas.push('', 'Pausas nesta semana:');
    for (const c of extras.pausas) linhas.push(`• ${c}`);
  }
  if (extras.lixeira?.length) {
    linhas.push('', 'Na lixeira, saindo de vez nesta semana (no app, em Histórico → Lixeira, dá para trazer de volta):');
    for (const c of extras.lixeira) linhas.push(`• ${c}`);
  }
  if (extras.mesQueVem?.length) {
    linhas.push('', 'Escala do mês que vem (no app, na página do ministério → Montar o mês):');
    for (const c of extras.mesQueVem) linhas.push(`• ${c.ministerio}: ${c.frase}`);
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
      const { cultos, ministerios, pedidos, notas, cuidado, pedidosEntrar, mesPassado, semReserva, celebrar, proximoMes, faltaCriar, lixeira, pausas, aniversarios, denuncias, recados, agendados, enquetes, sugestoes, metas, equipamentos, passos, compras, obrigados } = await comContexto(banco, { usuarioId: d.usuario_id, igrejaId: d.igreja_id }, async (tx) => {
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
        const l = new Date(agora.getTime() - 3 * 3600_000);
        const inicioProx = new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 1, 3));
        const fimProx = new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 2, 1, 3) - 1);
        const proximoMes = l.getUTCDate() >= 20 ? mesQueVem(await listarCultos(tx, inicioProx, fimProx), ministerios, agora) : [];
        const duasSemanas = await listarCultos(tx, agora, new Date(agora.getTime() + 14 * DIA));
        const faltaCriar = faltaCriarNosMinisterios(ministerios, duasSemanas, agora);
        const todasPausas = [];
        for (const m of ministerios) { const p = await pausasDoMinisterio(tx, m.id, agora); if (p) todasPausas.push(p); }
        return {
          faltaCriar,
          pausas: pausasDaSemana(todasPausas, agora).slice(0, 10),
          aniversarios: aniversariosDaSemana(await listarAniversariantes(tx, d.igreja_id, agora, 6)).slice(0, 15),
          lixeira: lixeiraVencendo(await listarLixeira(tx, agora), await listarLixeiraMinisterios(tx, agora), agora),
          proximoMes,
          celebrar: (await listarMarcos(tx, agora, 6)).slice(0, 8).map(fraseDoMarco),
          mesPassado,
          semReserva: semReserva.slice(0, 6),
          cultos: await listarCultos(tx, agora, new Date(agora.getTime() + 7 * DIA)),
          ministerios,
          pedidos: await contarSugestoesEsperando(tx),
          notas: (await notasDoPeriodo(tx, new Date(agora.getTime() - 7 * DIA), agora)).filter((n) => n.responderam > 0),
          cuidado: cuidado.slice(0, 10),
          pedidosEntrar: (await listarPedidos(tx, d.usuario_id)).length,
          denuncias: (await listarDenuncias(tx)).length,
          enquetes: await enquetesPoucoVotadas(tx, agora),
          sugestoes: await sugestoesNaoLidas(tx),
          metas: await metasDaSemana(tx, agora),
          equipamentos: await equipamentosComProblema(tx, agora),
          passos: await passosDaSemana(tx),
          compras: await comprasEsperando(tx),
          obrigados: await obrigadosDaSemana(tx),
          ...(await listarRecados(tx, 30, { euId: d.usuario_id, lideranca: true }).then((rs) => ({ recados: recadosPoucoLidos(rs, agora), agendados: recadosAgendados(rs, agora) }))),
        };
      });
      const vagas = new Map(ministerios.map((m) => [m.id, m.vagas ?? []]));
      const nomes = new Map(ministerios.map((m) => [m.id, m.nome]));
      const resumo = mensagemDoResumo(d, cultos, agora, o.urlPublica, o.segredo, vagas, nomes, pedidos, notas, { cuidado, pedidosEntrar, mesPassado, mesQueVem: proximoMes, semReserva, celebrar, faltaCriar, lixeira, pausas, aniversarios, denuncias, recados, agendados, enquetes, sugestoes, metas, equipamentos, passos, compras, obrigados });
      await o.enviador.enviar({ ...resumo, usuarioId: d.usuario_id, em: (idioma) => traduzirResumo(resumo, idioma === 'es' ? 0 : 1) });
      enviados++;
    } catch (e) {
      o.log?.(`resumo semanal para ${d.usuario_id} falhou`, e);
    }
  }
  return enviados;
}

/**
 * Recados das últimas duas semanas (com pelo menos 2 dias, para dar tempo) que menos da metade da igreja abriu.
 * Só com 3 pessoas ou mais para ler. Até 3, do menos lido para o mais lido.
 */
export function recadosPoucoLidos(itens: Recado[], agora: Date): string[] {
  return itens
    .filter((r) => {
      const idade = agora.getTime() - new Date(r.criadoEm).getTime();
      return r.leituras && r.leituras.total >= 3 && r.leituras.lidos * 2 < r.leituras.total && idade >= 2 * DIA && idade <= 14 * DIA;
    })
    .sort((a, b) => a.leituras!.lidos / a.leituras!.total - b.leituras!.lidos / b.leituras!.total)
    .slice(0, 3)
    .map((r) => {
      const texto = r.texto.replace(/\s+/g, ' ');
      const trecho = texto.length > 60 ? `${texto.slice(0, 59).trimEnd()}…` : texto;
      return `"${trecho}": ${r.leituras!.lidos} de ${r.leituras!.total} abriram.`;
    });
}

/** Recados agendados para sair nos próximos 7 dias: `"trecho": qui., 24/12, 08:00` (hora de Brasília), do mais perto ao mais longe. */
export function recadosAgendados(itens: Recado[], agora: Date): string[] {
  const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return itens
    .filter((r) => r.agendadoPara && new Date(r.agendadoPara).getTime() - agora.getTime() <= 7 * DIA)
    .sort((a, b) => a.agendadoPara!.localeCompare(b.agendadoPara!))
    .map((r) => {
      const texto = r.texto.replace(/\s+/g, ' ');
      const trecho = texto.length > 60 ? `${texto.slice(0, 59).trimEnd()}…` : texto;
      return `"${trecho}": ${quando.format(new Date(r.agendadoPara!))}`;
    });
}
