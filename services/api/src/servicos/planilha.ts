import type { CompraMinisterio, Equipamento, RelatorioMesMinisterio } from '@mgb/contratos';
import { nomeDoMes, reais, type Culto, type ItemHistorico, type Membro, type RelatorioEscala } from '@mgb/contratos';

const FUSO = 'America/Sao_Paulo';
const RESPOSTA = { pendente: 'sem resposta', confirmado: 'confirmou', recusado: 'não pode' } as const;
const TIPO = { culto: 'Culto', ensaio: 'Ensaio', evento: 'Evento' } as const;

/** Começo e fim do mês "2027-01" em Brasília (UTC−3, sem horário de verão). */
export function limitesDoMes(mes: string): { de: Date; ate: Date } {
  const [ano, m] = mes.split('-').map(Number);
  return { de: new Date(Date.UTC(ano!, m! - 1, 1, 3)), ate: new Date(Date.UTC(ano!, m!, 1, 3) - 1) };
}

export interface LinhaPlanilha { data: string; hora: string; encontro: string; local: string; funcao: string; pessoa: string; resposta: string }

/** Uma linha por pessoa e função. Encontro sem ninguém escalado entra com a função vazia. */
export function linhasDoMes(cultos: Culto[]): LinhaPlanilha[] {
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit' });
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
  return cultos.flatMap((c) => {
    const base = {
      data: dia.format(new Date(c.data)).replace('.', ''), hora: hora.format(new Date(c.data)),
      encontro: c.titulo ? `${TIPO[c.tipo]}: ${c.titulo}` : TIPO[c.tipo], local: c.local ?? '',
    };
    if (c.escala.length === 0) return [{ ...base, funcao: '', pessoa: '', resposta: '' }];
    return c.escala.map((e) => ({ ...base, funcao: e.funcao, pessoa: e.nome, resposta: RESPOSTA[e.confirmacao] }));
  });
}

/** Nome ou título que começa com = + - @ viraria fórmula no Excel de quem abre: o apóstrofo o mantém como texto. */
const semFormula = (v: string) => (/^\s*[=+\-@]/.test(v) ? `'${v}` : v);
const celula = (v: string) => {
  const texto = semFormula(v);
  return /[";\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};

/** CSV com ";" e BOM: o Excel em português abre certo com dois cliques. */
export function csvDoMes(linhas: LinhaPlanilha[]): string {
  const cabecalho = ['Data', 'Hora', 'Encontro', 'Local', 'Função', 'Pessoa', 'Resposta'];
  const corpo = linhas.map((l) => [l.data, l.hora, l.encontro, l.local, l.funcao, l.pessoa, l.resposta].map(celula).join(';'));
  return `\uFEFF${[cabecalho.join(';'), ...corpo].join('\r\n')}\r\n`;
}

const html = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** O único script da folha. As proteções do navegador só deixam rodar scripts conhecidos, e este é um deles. */
export const SCRIPT_IMPRIMIR = 'window.addEventListener("load",()=>setTimeout(()=>window.print(),300))';

/** Folha para imprimir e pendurar no mural: um bloco por encontro, funções e pessoas. */
export function folhaDoMes(igreja: string, mes: string, cultos: Culto[]): string {
  const titulo = `Escala de ${nomeDoMes(mes, true)}`;
  const blocos = cultos.map((c) => {
    const [l] = linhasDoMes([c]);
    const funcoes = new Map<string, string[]>();
    for (const e of c.escala) if (e.confirmacao !== 'recusado') funcoes.set(e.funcao, [...(funcoes.get(e.funcao) ?? []), e.nome]);
    const linhas = [...funcoes].map(([f, p]) => `<tr><th>${html(f)}</th><td>${html(p.join(', '))}</td></tr>`).join('');
    return `<section><h2>${html(`${l!.data} · ${l!.hora}`)} <small>${html([l!.encontro, l!.local].filter(Boolean).join(' · '))}</small></h2>`
      + `<table>${linhas || '<tr><td>Escala ainda não montada</td></tr>'}</table></section>`;
  }).join('');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${html(`${titulo} · ${igreja}`)}</title>`
    + '<style>body{font-family:system-ui,sans-serif;margin:24px;color:#17162b}h1{font-size:22px;margin:0 0 4px}'
    + 'p{margin:0 0 16px;color:#555}section{break-inside:avoid;margin:0 0 14px;border-top:1px solid #ddd;padding-top:8px}'
    + 'h2{font-size:15px;margin:0 0 6px}small{font-weight:normal;color:#555}table{border-collapse:collapse}'
    + 'th{text-align:left;padding:2px 12px 2px 0;font-weight:600;vertical-align:top}td{padding:2px 0}'
    + '@media print{body{margin:12mm}}</style></head><body>'
    + `<h1>${html(titulo)}</h1><p>${html(igreja)}</p>${blocos || '<p>Nenhum culto ou ensaio neste mês.</p>'}`
    + `<script>${SCRIPT_IMPRIMIR}</script></body></html>`;
}

/** "Quem tocou quanto" em planilha: uma linha por pessoa, com as funções e a última vez. */
export function csvDoRelatorio(r: RelatorioEscala): string {
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
  const cabecalho = ['Pessoa', 'Vezes', 'Confirmou', 'Não pôde', 'Sem resposta', 'Veio', 'Faltou', 'Funções', 'Última vez'];
  const corpo = r.pessoas.map((p) => [
    p.nome, String(p.vezes), String(p.confirmou), String(p.recusou), String(p.semResposta), String(p.veio), String(p.faltou),
    p.funcoes.map((f) => `${f.funcao} (${f.vezes})`).join(', '), p.ultima ? dia.format(new Date(p.ultima)) : '',
  ].map(celula).join(';'));
  return `\uFEFF${[cabecalho.join(';'), ...corpo].join('\r\n')}\r\n`;
}

const VIA: Record<string, string> = { api: 'app', sistema: 'link do e-mail ou automático', mcp: 'assistente (MCP)' };
/** Histórico da igreja em planilha: uma linha por mudança, da mais nova para a mais velha. */
export function csvDoHistorico(itens: ItemHistorico[]): string {
  const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const cabecalho = ['Quando', 'Quem', 'O que fez', 'Por onde'];
  const corpo = itens.map((i) => [quando.format(new Date(i.quando)).replace(',', ''), i.quem?.nome ?? '', i.frase, VIA[i.via] ?? i.via].map(celula).join(';'));
  return `\uFEFF${[cabecalho.join(';'), ...corpo].join('\r\n')}\r\n`;
}

const PAPEL: Record<Membro['papel'], string> = { admin: 'Administração', lider: 'Liderança', musico: 'Músico', professor: 'Professor', aluno: 'Aluno' };
const INSTRUMENTO: Record<Membro['instrumentos'][number], string> = {
  voz: 'Voz', teclado: 'Teclado', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro',
};

/**
 * Pessoas da igreja em planilha (liderança): nome, papel, ministérios, instrumentos, aniversário (DD/MM, sem o de menores)
 * e quantas vezes por mês topam tocar. Sem e-mail nem telefone, de propósito: a planilha costuma circular.
 */
export function csvDasPessoas(pessoas: (Membro & { aniversario?: string | null })[]): string {
  const cabecalho = ['Nome', 'Papel', 'Ministérios', 'Instrumentos', 'Aniversário', 'Até quantas vezes por mês', 'Quer tocar pelo menos'];
  const corpo = pessoas.map((p) => [
    p.nome, PAPEL[p.papel] ?? p.papel, (p.ministerios ?? []).join(', '), p.instrumentos.map((i) => INSTRUMENTO[i] ?? i).join(', '),
    p.aniversario ? p.aniversario.split('-').reverse().join('/') : '', p.maxPorMes == null ? '' : String(p.maxPorMes), p.minPorMes == null ? '' : String(p.minPorMes),
  ].map(celula).join(';'));
  return `\uFEFF${[cabecalho.join(';'), ...corpo].join('\r\n')}\r\n`;
}

const ESTADO_EQUIPAMENTO: Record<string, string> = { ok: 'Ok', defeito: 'Com defeito', conserto: 'Em conserto', emprestado: 'Emprestado' };

/** Equipamentos do ministério em planilha (Excel abre direto): nome, quantidade, estado, nota, quem mexeu por último e quando. */
export function csvDosEquipamentos(itens: Equipamento[]): string {
  const cabecalho = ['Equipamento', 'Quantidade', 'Estado', 'Nota', 'Devolver até', 'Próxima revisão', 'Quem mexeu por último', 'Quando'];
  const data = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '');
  const quando = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
  const corpo = itens.map((e) => [
    e.nome, String(e.quantidade), ESTADO_EQUIPAMENTO[e.estado] ?? e.estado, e.nota ?? '', data(e.devolverAte), data(e.revisarEm), e.alteradoPor ?? '', quando(e.alteradoEm),
  ].map(celula).join(';'));
  return `\uFEFF${[cabecalho.join(';'), ...corpo].join('\r\n')}\r\n`;
}

/** Relatório do mês do ministério numa planilha de duas colunas (o que, quanto), mais as frases. */
export function csvDoRelatorioMes(r: RelatorioMesMinisterio): string {
  const e = r.escala;
  const pct = (v: number | null) => (v === null ? '' : `${v}%`);
  const linhas: [string, string][] = [
    ['Ministério', r.ministerio], ['Mês', r.mes],
    ['Encontros', String(e.encontros)], ['Pessoas diferentes servindo', String(e.pessoas)],
    ['Escalas confirmadas', pct(e.confirmadas)], ['Recusas', String(e.recusas)], ['Presença na chamada', pct(e.presenca)],
    ['"Cheguei" marcados', String(r.chegadas)], ['Encontros com todas as vagas', pct(e.vagasCompletas)],
    ['Nota média do "como foi" (1 a 3)', e.nota === null ? '' : String(e.nota).replace('.', ',')],
    ['Entraram no ministério', r.entraram.join(', ')], ['Metas cumpridas', r.metasCumpridas.join(', ')],
    ['Metas em andamento', String(r.metasEmAndamento)], ['Equipamentos com problema (agora)', String(r.equipamentosComProblema)],
    ['Emprestados atrasados (agora)', String(r.equipamentosAtrasados)],
    ['Equipamentos para revisar (agora)', String(r.equipamentosRevisao)], ['Compras no mês', String(r.comprasNoMes)], ['Gasto estimado no mês', r.comprasNoMesCentavos ? reais(r.comprasNoMesCentavos) : ''], ['Pedidos de compra esperando (agora)', String(r.comprasEsperando)],
    ['Primeiros passos completos (agora)', r.passosPessoas === null ? '' : `${r.passosCompletos} de ${r.passosPessoas}`],
  ];
  const corpo = [['O que', 'Quanto'], ...linhas, ['', ''], ...r.frases.map((f) => ['Resumo', f] as [string, string])]
    .map((l) => l.map(celula).join(';'));
  return `\uFEFF${corpo.join('\r\n')}\r\n`;
}

const ESTADO_COMPRA: Record<string, string> = { pedido: 'Esperando', aprovado: 'Aprovado', comprado: 'Comprado', recusado: 'Agora não' };

/** Lista de compras do ministério em planilha (para a tesouraria): item, quantidade, valor, estado, quem pediu e decidiu, dia da compra. */
export function csvDasCompras(itens: CompraMinisterio[]): string {
  const cabecalho = ['Item', 'Quantidade', 'Valor estimado', 'Estado', 'Para quê', 'Pedido por', 'Decidido por', 'Comprado em', 'Pedido em'];
  const data = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '');
  const dia = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
  const corpo = itens.map((c) => [
    c.item, String(c.quantidade), c.valorCentavos === null ? '' : reais(c.valorCentavos), ESTADO_COMPRA[c.estado] ?? c.estado, c.motivo ?? '',
    c.pedidoPor ?? '', c.estado === 'pedido' ? '' : c.decididoPor ?? '', data(c.compradoEm), dia(c.criadoEm),
  ].map(celula).join(';'));
  return `\uFEFF${[cabecalho.join(';'), ...corpo].join('\r\n')}\r\n`;
}
