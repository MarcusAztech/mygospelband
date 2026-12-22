import { indicadoresDoMinisterio, type EncontroParaIndicador, type IndicadoresMinisterio, type Vaga } from '@mgb/contratos';
import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultoRetornos, cultos, escalas, ministerios } from '../db/esquema/index.js';

/**
 * Como a escala do ministério andou mês a mês: confirmação, recusas, presença, vagas completas e a nota do "como foi".
 * Só encontros que já aconteceram e escala publicada. Roda dentro de comContexto (liderança). Nulo = ministério não existe.
 */
export async function indicadoresDoMinisterioNoBanco(tx: Transacao, ministerioId: string, meses: number, agora = new Date()): Promise<IndicadoresMinisterio | null> {
  const [m] = await tx.select({ id: ministerios.id, vagas: ministerios.vagas }).from(ministerios).where(eq(ministerios.id, ministerioId));
  if (!m) return null;
  const desde = new Date(agora.getTime() - (meses * 31 + 1) * 86_400_000);
  const lista = await tx.select({ id: cultos.id, data: cultos.data }).from(cultos)
    .where(and(eq(cultos.ministerioId, m.id), gte(cultos.data, desde), lte(cultos.data, agora)));
  const ids = lista.map((c) => c.id);
  const linhas = ids.length === 0 ? [] : await tx.select({
    cultoId: escalas.cultoId, membroId: escalas.membroId, funcao: escalas.funcao, confirmacao: escalas.confirmacao,
    presente: escalas.presente, aprendiz: escalas.aprendiz,
  }).from(escalas).where(and(inArray(escalas.cultoId, ids), eq(escalas.rascunho, false)));
  const notas = ids.length === 0 ? [] : await tx.select({ cultoId: cultoRetornos.cultoId, nota: cultoRetornos.nota })
    .from(cultoRetornos).where(inArray(cultoRetornos.cultoId, ids));
  const encontros: EncontroParaIndicador[] = lista.map((c) => ({
    data: c.data,
    escala: linhas.filter((l) => l.cultoId === c.id),
    notas: notas.filter((n) => n.cultoId === c.id).map((n) => n.nota),
  }));
  return { ministerioId: m.id, ...indicadoresDoMinisterio(encontros, (m.vagas ?? []) as Vaga[], meses, agora) };
}
