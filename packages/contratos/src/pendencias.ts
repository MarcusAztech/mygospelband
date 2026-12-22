import { faltamNasVagas, fraseDasVagas, type Vaga } from './ministerios.js';
import type { Culto } from './index.js';

export interface Pendencia {
  cultoId: string;
  data: string;
  texto: string;
  /** 0 = urgente (falta gente), 1 = atenção. */
  peso: 0 | 1;
}

const DIA = 86_400_000;

/**
 * O que a liderança precisa resolver nas escalas dos próximos `dias`: culto sem ninguém,
 * quem recusou, quem marcou que não pode, quem está em dois encontros no mesmo horário, quem passa do limite do mês, vagas do ministério sem gente, quem não respondeu (perto do culto), escala ainda em rascunho e culto sem repertório.
 * Também lembra a chamada de um encontro que já começou nas últimas 24 horas, quando há gente confirmada e ninguém foi marcado.
 */
export function pendenciasDaEscala(cultos: Culto[], agora: Date, dias = 14, vagasPorMinisterio: Map<string, Vaga[]> = new Map()): Pendencia[] {
  const fim = agora.getTime() + dias * DIA;
  const lista: Pendencia[] = [];
  for (const c of cultos) {
    const t = new Date(c.data).getTime();
    const add = (texto: string, peso: 0 | 1) => lista.push({ cultoId: c.id, data: c.data, texto, peso });
    if (t < agora.getTime()) {
      const confirmados = c.escala.filter((e) => !e.rascunho && e.confirmacao === 'confirmado');
      if (t >= agora.getTime() - DIA && confirmados.length > 0 && confirmados.every((e) => e.presente == null)) add('falta fazer a chamada: quem veio?', 1);
      continue;
    }
    if (t > fim) continue;
    if (c.escala.length === 0) { add('ninguém escalado', 0); continue; }
    for (const e of c.escala) {
      if (e.confirmacao === 'recusado') add(`${e.nome} não pode ir (${e.funcao})`, 0);
      else if (e.indisponivel) add(`${e.nome} marcou que não pode (${e.funcao})`, 0);
      else if (e.troca) add(`${e.nome} pediu troca (${e.funcao}): ninguém assumiu ainda`, 0);
      else if (e.choque) add(`${e.nome} (${e.funcao}): ${e.choque.charAt(0).toLowerCase()}${e.choque.slice(1)}`, 0);
      else if (e.passouDoLimite && !e.aprendiz) add(`${e.nome} (${e.funcao}): passa do tanto de vezes por mês que topa tocar`, 1);
      else if (e.semJunto && !e.rascunho && t - agora.getTime() <= 7 * DIA) add(`${e.nome}: ${e.semJunto.charAt(0).toLowerCase()}${e.semJunto.slice(1)}`, 1);
    }
    const vagas = c.ministerioId ? vagasPorMinisterio.get(c.ministerioId) : undefined;
    const faltam = vagas ? faltamNasVagas(vagas, c.escala) : [];
    if (faltam.length) add(`falta ${fraseDasVagas(faltam)}`, 0);
    if (c.escala.some((e) => e.rascunho)) add('escala em rascunho, falta publicar', t - agora.getTime() <= 7 * DIA ? 0 : 1);
    const semResposta = new Set(c.escala.filter((e) => !e.rascunho && e.confirmacao === 'pendente' && !e.convidado && !e.indisponivel && !e.troca)
      .map((e) => e.membroId)).size;
    if (semResposta > 0 && t - agora.getTime() <= 3 * DIA) {
      add(semResposta === 1 ? '1 pessoa sem resposta' : `${semResposta} pessoas sem resposta`, 1);
    }
    if (c.repertorio.length === 0 && t - agora.getTime() <= 7 * DIA) add('sem repertório', 1);
  }
  return lista.sort((a, b) => a.data.localeCompare(b.data) || a.peso - b.peso);
}
