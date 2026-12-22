import { duracaoLegivel, montarRoteiro, soPublicado, type FichaEncontro } from '@mgb/contratos';
import { eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, igrejas, ministerios } from '../db/esquema/index.js';
import { listarCultos } from './ministerio.js';
import { itensPorCulto } from './repertorios.js';
import { momentosDoCulto, segundosDaMusica } from './roteiro.js';
import { listarTarefas } from './tarefas.js';
import { SCRIPT_IMPRIMIR } from './planilha.js';

const FUSO = 'America/Sao_Paulo';
const TIPO = { culto: 'Culto', ensaio: 'Ensaio', evento: 'Evento' } as const;

/**
 * Tudo de um encontro numa folha: equipe, músicas com tom e mapa, roteiro com horários e tarefas.
 * Só o que já foi publicado na escala. Roda dentro de comContexto.
 */
export async function fichaDoEncontro(tx: Transacao, cultoId: string, usuarioId: string): Promise<{ ficha: FichaEncontro; igreja: string } | null> {
  const [base] = await tx.select({ data: cultos.data, ministerioId: cultos.ministerioId, igrejaId: cultos.igrejaId }).from(cultos).where(eq(cultos.id, cultoId));
  if (!base) return null;
  const [c] = (await listarCultos(tx, base.data, base.data)).filter((x) => x.id === cultoId).map(soPublicado);
  if (!c) return null;
  const [mi] = base.ministerioId ? await tx.select({ nome: ministerios.nome }).from(ministerios).where(eq(ministerios.id, base.ministerioId)) : [];
  const [ig] = await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, base.igrejaId));
  const itens = [...((await itensPorCulto(tx, [cultoId])).get(cultoId) ?? [])].sort((a, b) => a.ordem - b.ordem);
  const r = montarRoteiro(await momentosDoCulto(tx, cultoId), itens.map((m) => ({ titulo: m.titulo, tom: m.tom, duracaoSegundos: segundosDaMusica(m) })));
  const tarefas = (await listarTarefas(tx, cultoId, { usuarioId, lideranca: false })) ?? [];
  const equipe = new Map<string, string[]>();
  for (const e of c.escala) if (e.confirmacao !== 'recusado') equipe.set(e.funcao, [...(equipe.get(e.funcao) ?? []), e.nome]);
  return {
    igreja: ig?.nome ?? '',
    ficha: {
      encontro: {
        id: c.id, data: c.data, tipo: c.tipo, titulo: c.titulo ?? null, local: c.local ?? null, ministerio: mi?.nome ?? null,
        chegadaMin: c.chegadaMin ?? null, observacao: c.observacao ?? null,
      },
      equipe: [...equipe].map(([funcao, pessoas]) => ({ funcao, pessoas })),
      musicas: itens.map((m, i) => ({
        numero: i + 1, titulo: m.titulo, tom: m.tom ?? m.versao?.tom ?? null, interprete: m.versao?.interprete ?? null,
        bpm: m.versao?.bpm ?? null, compasso: m.versao?.compasso ?? null,
        mapa: (m.versao?.mapa ?? []).map((p) => (p.vezes > 1 ? `${p.parte} ×${p.vezes}` : p.parte)), observacoes: m.versao?.observacoes ?? null,
      })),
      roteiro: r.itens.map((i) => ({
        horario: new Date(base.data.getTime() + i.inicioMin * 60_000).toISOString(), titulo: i.titulo, tipo: i.tipo,
        detalhe: i.tipo === 'musica' ? [i.tom && `Tom ${i.tom}`, `${i.minutos} min${i.estimado ? ' (estimado)' : ''}`].filter(Boolean).join(' · ')
          : [i.responsavel, i.minutos ? `${i.minutos} min` : null].filter(Boolean).join(' · ') || null,
      })),
      totalMin: r.totalMin,
      tarefas: tarefas.map((t) => ({ texto: t.texto, responsavel: t.responsavel?.nome ?? null, feita: t.feita })),
    },
  };
}

const html = (v: string) => v.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));

/** Folha de uma página para imprimir: cabeçalho, equipe e músicas lado a lado, roteiro e tarefas. */
export function folhaDoEncontro(igreja: string, f: FichaEncontro): string {
  const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(f.encontro.data));
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
  const titulo = [f.encontro.titulo ? `${TIPO[f.encontro.tipo]}: ${f.encontro.titulo}` : TIPO[f.encontro.tipo], f.encontro.ministerio].filter(Boolean).join(' · ');
  const sub = [quando, f.encontro.local, f.encontro.chegadaMin ? `chegar ${f.encontro.chegadaMin} min antes` : null].filter(Boolean).join(' · ');
  const equipe = f.equipe.map((e) => `<tr><th>${html(e.funcao)}</th><td>${html(e.pessoas.join(', '))}</td></tr>`).join('') || '<tr><td>Escala ainda não montada</td></tr>';
  const musicas = f.musicas.map((m) => `<li><b>${html(m.titulo)}</b>${m.tom ? ` <span class="tom">${html(m.tom)}</span>` : ''}`
    + `<div class="d">${html([m.interprete, m.bpm && `${m.bpm} bpm`, m.compasso].filter(Boolean).join(' · '))}</div>`
    + (m.mapa.length ? `<div class="d">${html(m.mapa.join(' → '))}</div>` : '')
    + (m.observacoes ? `<div class="d">${html(m.observacoes)}</div>` : '') + '</li>').join('') || '<li>Repertório ainda não montado</li>';
  const roteiro = f.roteiro.map((i) => `<tr><td class="h">${html(hora.format(new Date(i.horario)))}</td><td>${i.tipo === 'musica' ? '♪ ' : ''}${html(i.titulo)}</td><td class="d">${html(i.detalhe ?? '')}</td></tr>`).join('');
  const tarefas = f.tarefas.map((t) => `<li>${t.feita ? '☑' : '☐'} ${html(t.texto)}${t.responsavel ? ` <span class="d">(${html(t.responsavel)})</span>` : ''}</li>`).join('');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${html(`${titulo} · ${igreja}`)}</title>`
    + '<style>body{font-family:system-ui,sans-serif;margin:24px;color:#17162b;font-size:14px}h1{font-size:22px;margin:0 0 2px}'
    + 'p{margin:0 0 6px;color:#555}h2{font-size:15px;margin:16px 0 6px;border-top:1px solid #ddd;padding-top:8px}'
    + '.cols{display:flex;gap:28px;flex-wrap:wrap}.cols>div{flex:1;min-width:240px}table{border-collapse:collapse}'
    + 'th{text-align:left;padding:2px 12px 2px 0;font-weight:600;vertical-align:top}td{padding:2px 10px 2px 0;vertical-align:top}'
    + 'ol,ul{margin:0;padding-left:20px}li{margin:0 0 6px}ul{list-style:none;padding-left:0}.tom{border:1.5px solid #17162b;border-radius:6px;padding:0 6px;font-weight:700}'
    + '.d{color:#555;font-size:12.5px}.h{font-variant-numeric:tabular-nums;font-weight:600}.obs{background:#fff6dd;padding:8px 10px;border-radius:8px;margin:8px 0}'
    + '@media print{body{margin:10mm}}</style></head><body>'
    + `<h1>${html(titulo)}</h1><p>${html(sub)}</p><p>${html(igreja)}</p>`
    + (f.encontro.observacao ? `<div class="obs">${html(f.encontro.observacao)}</div>` : '')
    + `<div class="cols"><div><h2>Equipe</h2><table>${equipe}</table></div><div><h2>Músicas</h2><ol>${musicas}</ol></div></div>`
    + (roteiro ? `<h2>Roteiro <small class="d">${html(duracaoLegivel(f.totalMin))}</small></h2><table>${roteiro}</table>` : '')
    + (tarefas ? `<h2>Tarefas</h2><ul>${tarefas}</ul>` : '')
    + `<script>${SCRIPT_IMPRIMIR}</script></body></html>`;
}
