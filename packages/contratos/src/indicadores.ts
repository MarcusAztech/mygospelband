import { z } from 'zod';
import { mesDe } from './dias-fixos.js';
import { faltamNasVagas, type Vaga } from './ministerios.js';

/** Um mês do ministério: como a escala andou nos encontros que já aconteceram. */
export const MesIndicador = z.object({
  /** AAAA-MM (Brasília). */
  mes: z.string(),
  encontros: z.number().int(),
  /** Pessoas diferentes que serviram (sem recusa). */
  pessoas: z.number().int(),
  /** % das escalas confirmadas (convidado de fora e aprendiz não contam). Nulo sem escala. */
  confirmadas: z.number().int().nullable(),
  recusas: z.number().int(),
  /** % de quem veio, entre as chamadas feitas. Nulo sem chamada. */
  presenca: z.number().int().nullable(),
  /** % dos encontros com todas as vagas do ministério preenchidas. Nulo se o ministério não tem vagas. */
  vagasCompletas: z.number().int().nullable(),
  /** Média do "como foi" (1 a 3), com uma casa. Nulo sem resposta. */
  nota: z.number().nullable(),
});
export type MesIndicador = z.infer<typeof MesIndicador>;

export const IndicadoresMinisterio = z.object({
  ministerioId: z.uuid(),
  /** Do mais antigo para o mais recente; o mês atual entra até hoje. */
  meses: z.array(MesIndicador),
  /** Frases do que mudou do penúltimo para o último mês com encontros. */
  destaques: z.array(z.string()),
});
export type IndicadoresMinisterio = z.infer<typeof IndicadoresMinisterio>;

export interface EncontroParaIndicador {
  data: Date;
  escala: { membroId: string | null; funcao: string; confirmacao: 'pendente' | 'confirmado' | 'recusado'; presente: boolean | null; aprendiz: boolean }[];
  notas: number[];
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (m: string) => MESES[Number(m.slice(5, 7)) - 1]!;

/** Os últimos `meses` meses (contando o atual), mesmo os sem encontro, e o que mudou. */
export function indicadoresDoMinisterio(encontros: EncontroParaIndicador[], vagas: Vaga[], meses: number, agora = new Date()): Omit<IndicadoresMinisterio, 'ministerioId'> {
  const chaves: string[] = [];
  const atual = mesDe(agora);
  let [ano, mes] = atual.split('-').map(Number) as [number, number];
  for (let i = 0; i < meses; i++) {
    chaves.unshift(`${ano}-${String(mes).padStart(2, '0')}`);
    mes -= 1; if (mes === 0) { mes = 12; ano -= 1; }
  }
  const lista: MesIndicador[] = chaves.map((chave) => {
    const doMes = encontros.filter((e) => e.data.getTime() <= agora.getTime() && mesDe(e.data) === chave);
    const escalas = doMes.flatMap((e) => e.escala.filter((x) => x.membroId && !x.aprendiz));
    const chamadas = escalas.filter((x) => x.presente !== null && x.confirmacao !== 'recusado');
    const notas = doMes.flatMap((e) => e.notas);
    return {
      mes: chave,
      encontros: doMes.length,
      pessoas: new Set(doMes.flatMap((e) => e.escala.filter((x) => x.membroId && x.confirmacao !== 'recusado').map((x) => x.membroId))).size,
      confirmadas: pct(escalas.filter((x) => x.confirmacao === 'confirmado').length, escalas.length),
      recusas: escalas.filter((x) => x.confirmacao === 'recusado').length,
      presenca: pct(chamadas.filter((x) => x.presente).length, chamadas.length),
      vagasCompletas: vagas.length ? pct(doMes.filter((e) => faltamNasVagas(vagas, e.escala).length === 0).length, doMes.length) : null,
      nota: notas.length ? Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10 : null,
    };
  });
  const comEncontro = lista.filter((m) => m.encontros > 0);
  const destaques: string[] = [];
  const [antes, depois] = comEncontro.slice(-2);
  if (antes && depois) {
    const comparar = (rotulo: string, a: number | null, b: number | null) => {
      if (a === null || b === null || Math.abs(b - a) < 15) return;
      destaques.push(`${rotulo} ${b < a ? 'caiu' : 'subiu'} de ${a}% para ${b}% em ${nomeMes(depois.mes)}.`);
    };
    comparar('A confirmação', antes.confirmadas, depois.confirmadas);
    comparar('A presença', antes.presenca, depois.presenca);
    comparar('A cobertura das vagas', antes.vagasCompletas, depois.vagasCompletas);
    if (antes.nota !== null && depois.nota !== null && Math.abs(depois.nota - antes.nota) >= 0.5) {
      destaques.push(`A nota do "como foi" ${depois.nota < antes.nota ? 'caiu' : 'subiu'} de ${String(antes.nota).replace('.', ',')} para ${String(depois.nota).replace('.', ',')}.`);
    }
  }
  return { meses: lista, destaques };
}
