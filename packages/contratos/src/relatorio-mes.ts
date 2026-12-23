import { z } from 'zod';
import { nomeDoMes } from './dias-fixos.js';
import { MesIndicador } from './indicadores.js';
import { reais } from './planos.js';

/** Relatório do mês de um ministério, para a liderança: escala, chegadas, gente nova, metas, equipamentos, compras e primeiros passos. */
export const RelatorioMesMinisterio = z.object({
  ministerioId: z.uuid(),
  ministerio: z.string(),
  /** AAAA-MM (Brasília). */
  mes: z.string(),
  /** Como a escala andou no mês (os mesmos números dos indicadores). */
  escala: MesIndicador,
  /** Quantas vezes alguém marcou "Cheguei" nos encontros do mês. */
  chegadas: z.number().int(),
  /** Quem entrou no ministério no mês (primeiro nome). */
  entraram: z.array(z.string()),
  /** Metas cumpridas no mês e quantas seguem em andamento. */
  metasCumpridas: z.array(z.string()),
  metasEmAndamento: z.number().int(),
  /** Equipamentos agora: com defeito ou em conserto, e emprestados atrasados. */
  equipamentosComProblema: z.number().int(),
  equipamentosAtrasados: z.number().int(),
  /** Equipamentos com a revisão periódica vencida (agora). */
  equipamentosRevisao: z.number().int(),
  /** Compras feitas no mês (itens e soma estimada, em centavos) e pedidos esperando decisão agora. */
  comprasNoMes: z.number().int(),
  comprasNoMesCentavos: z.number().int(),
  comprasEsperando: z.number().int(),
  /** Primeiros passos agora: quantas pessoas fizeram todos, de quantas (null se o ministério não tem passos). */
  passosCompletos: z.number().int().nullable(),
  passosPessoas: z.number().int().nullable(),
  /** Frases prontas para ler ou mandar para a equipe. */
  frases: z.array(z.string()),
});
export type RelatorioMesMinisterio = z.infer<typeof RelatorioMesMinisterio>;

/** As frases do relatório, a partir dos números. */
export function frasesDoRelatorio(r: Omit<RelatorioMesMinisterio, 'frases'>): string[] {
  const f: string[] = [];
  const e = r.escala;
  if (e.encontros === 0) f.push(`Nenhum encontro realizado em ${nomeDoMes(r.mes, true)} até agora.`);
  else {
    f.push(`${e.encontros} ${e.encontros === 1 ? 'encontro' : 'encontros'}, com ${e.pessoas} ${e.pessoas === 1 ? 'pessoa servindo' : 'pessoas diferentes servindo'}.`);
    if (e.confirmadas !== null) f.push(`${e.confirmadas}% das escalas confirmadas${e.recusas ? `, ${e.recusas} ${e.recusas === 1 ? 'recusa' : 'recusas'}` : ''}.`);
    if (e.presenca !== null) f.push(`Presença de ${e.presenca}% na chamada${r.chegadas ? ` (${r.chegadas} ${r.chegadas === 1 ? 'marcou' : 'marcaram'} "Cheguei")` : ''}.`);
    if (e.vagasCompletas !== null) f.push(`${e.vagasCompletas}% dos encontros com todas as vagas preenchidas.`);
    if (e.nota !== null) f.push(`Nota média do "como foi": ${String(e.nota).replace('.', ',')} de 3.`);
  }
  if (r.entraram.length) f.push(`Chegaram: ${r.entraram.join(', ')}. Bem-vindos!`);
  if (r.metasCumpridas.length) f.push(`Metas cumpridas: ${r.metasCumpridas.map((t) => `"${t}"`).join(', ')} 🎉`);
  if (r.metasEmAndamento) f.push(`${r.metasEmAndamento} ${r.metasEmAndamento === 1 ? 'meta segue' : 'metas seguem'} em andamento.`);
  if (r.equipamentosComProblema || r.equipamentosAtrasados || r.equipamentosRevisao) {
    const partes = [r.equipamentosComProblema && `${r.equipamentosComProblema} com problema`, r.equipamentosAtrasados && `${r.equipamentosAtrasados} emprestado${r.equipamentosAtrasados === 1 ? '' : 's'} atrasado${r.equipamentosAtrasados === 1 ? '' : 's'}`,
      r.equipamentosRevisao && `${r.equipamentosRevisao} para revisar`].filter(Boolean) as string[];
    f.push(`Equipamentos: ${partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]}.`);
  }
  if (r.comprasNoMes) f.push(`Compras: ${r.comprasNoMes} ${r.comprasNoMes === 1 ? 'item comprado' : 'itens comprados'}${r.comprasNoMesCentavos ? ` (${reais(r.comprasNoMesCentavos)})` : ''}.`);
  if (r.comprasEsperando) f.push(`${r.comprasEsperando} ${r.comprasEsperando === 1 ? 'pedido de compra esperando' : 'pedidos de compra esperando'} a liderança.`);
  if (r.passosPessoas) f.push(`Primeiros passos: ${r.passosCompletos} de ${r.passosPessoas} ${r.passosPessoas === 1 ? 'pessoa fez' : 'pessoas fizeram'} todos.`);
  return f;
}
