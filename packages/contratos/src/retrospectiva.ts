import { z } from 'zod';

/** "Seu ano no ministério": números do ano para a pessoa e para a igreja. */
const Contagem = z.object({ nome: z.string(), vezes: z.number().int() });

export const Retrospectiva = z.object({
  ano: z.number().int(),
  eu: z.object({
    encontros: z.number().int(),
    cultos: z.number().int(), ensaios: z.number().int(), eventos: z.number().int(),
    funcoes: z.array(Contagem),
    musicas: z.array(Contagem),
    musicasDiferentes: z.number().int(),
    ministerios: z.array(Contagem),
    mesMaisAtivo: z.string().nullable(),
    primeiroEncontro: z.iso.datetime().nullable(),
  }),
  igreja: z.object({
    encontros: z.number().int(),
    cultos: z.number().int(), ensaios: z.number().int(), eventos: z.number().int(),
    pessoas: z.number().int(),
    musicas: z.array(Contagem),
    musicasDiferentes: z.number().int(),
    /** Só para a liderança: quem mais serviu. */
    quemMaisServiu: z.array(Contagem).nullable(),
  }),
});
export type Retrospectiva = z.infer<typeof Retrospectiva>;

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

interface EncontroDoAno {
  id: string; data: string; tipo: 'culto' | 'ensaio' | 'evento'; ministerioId: string | null;
  escala: { usuarioId: string | null; nome: string; funcao: string; confirmacao: 'pendente' | 'confirmado' | 'recusado'; presente?: boolean | null }[];
  repertorio: { musicaId: string; titulo: string }[];
}

const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).slice(0, n).map(([nome, vezes]) => ({ nome, vezes }));
const somar = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
/** Mês em Brasília (UTC−3). */
const mesDe = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).getUTCMonth();

/**
 * Monta a retrospectiva a partir dos encontros do ano que já aconteceram (sem rascunho).
 * Conta quem não recusou e não teve falta marcada; duas funções no mesmo encontro contam um encontro.
 */
export function montarRetrospectiva(ano: number, encontros: EncontroDoAno[], usuarioId: string, nomesMinisterios: Map<string, string>, lideranca: boolean): Retrospectiva {
  const serviu = (e: EncontroDoAno['escala'][number]) => e.confirmacao !== 'recusado' && e.presente !== false;
  const meus = encontros.filter((c) => c.escala.some((e) => e.usuarioId === usuarioId && serviu(e))).sort((a, b) => a.data.localeCompare(b.data));
  const funcoes = new Map<string, number>(); const musicasEu = new Map<string, number>(); const ministerios = new Map<string, number>(); const meses = new Map<string, number>();
  for (const c of meus) {
    for (const f of new Set(c.escala.filter((e) => e.usuarioId === usuarioId && serviu(e)).map((e) => e.funcao))) somar(funcoes, f);
    for (const t of new Set(c.repertorio.map((m) => m.titulo))) somar(musicasEu, t);
    if (c.ministerioId && nomesMinisterios.has(c.ministerioId)) somar(ministerios, nomesMinisterios.get(c.ministerioId)!);
    somar(meses, String(mesDe(c.data)));
  }
  const musicasIgreja = new Map<string, number>(); const pessoas = new Map<string, number>(); const nomes = new Map<string, string>();
  for (const c of encontros) {
    if (c.tipo !== 'ensaio') for (const t of new Set(c.repertorio.map((m) => m.titulo))) somar(musicasIgreja, t);
    for (const u of new Set(c.escala.filter((e) => e.usuarioId && serviu(e)).map((e) => e.usuarioId!))) somar(pessoas, u);
    for (const e of c.escala) if (e.usuarioId) nomes.set(e.usuarioId, e.nome);
  }
  const porTipo = (lista: EncontroDoAno[]) => ({
    cultos: lista.filter((c) => c.tipo === 'culto').length, ensaios: lista.filter((c) => c.tipo === 'ensaio').length, eventos: lista.filter((c) => c.tipo === 'evento').length,
  });
  const mes = top(meses, 1)[0];
  return {
    ano,
    eu: {
      encontros: meus.length, ...porTipo(meus),
      funcoes: top(funcoes, 5), musicas: top(musicasEu, 5), musicasDiferentes: musicasEu.size, ministerios: top(ministerios, 5),
      mesMaisAtivo: mes ? MESES[Number(mes.nome)]! : null,
      primeiroEncontro: meus[0] ? new Date(meus[0].data).toISOString() : null,
    },
    igreja: {
      encontros: encontros.length, ...porTipo(encontros), pessoas: pessoas.size,
      musicas: top(musicasIgreja, 5), musicasDiferentes: musicasIgreja.size,
      quemMaisServiu: lideranca ? top(new Map([...pessoas].map(([u, n]) => [nomes.get(u) ?? 'Alguém', n])), 5) : null,
    },
  };
}

/** Texto para mandar no grupo ou guardar. */
export function textoDaRetrospectiva(r: Retrospectiva, igreja: string): string {
  const l = [`🎉 Meu ${r.ano} no ministério da ${igreja}`, ''];
  if (!r.eu.encontros) l.push('Ainda não toquei este ano, mas vem aí!');
  else {
    l.push(`• Servi em ${r.eu.encontros} ${r.eu.encontros === 1 ? 'encontro' : 'encontros'}`);
    if (r.eu.funcoes[0]) l.push(`• Mais como ${r.eu.funcoes[0].nome}`);
    if (r.eu.musicasDiferentes) l.push(`• ${r.eu.musicasDiferentes} ${r.eu.musicasDiferentes === 1 ? 'música diferente' : 'músicas diferentes'}`);
    if (r.eu.musicas[0]) l.push(`• A que mais toquei: ${r.eu.musicas[0].nome} (${r.eu.musicas[0].vezes}x)`);
    if (r.eu.mesMaisAtivo) l.push(`• Mês mais corrido: ${r.eu.mesMaisAtivo}`);
  }
  l.push('', `A igreja toda: ${r.igreja.encontros} encontros, ${r.igreja.pessoas} pessoas servindo e ${r.igreja.musicasDiferentes} músicas.`);
  return l.join('\n');
}
