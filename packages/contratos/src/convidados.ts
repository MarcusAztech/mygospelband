import { z } from 'zod';

/** Alguém de fora que já tocou com a igreja: para chamar de novo sem digitar tudo. */
export const ConvidadoAnterior = z.object({
  nome: z.string(),
  /** WhatsApp, se a liderança anotou (só a liderança vê). */
  contato: z.string().nullable(),
  /** Funções que já fez, da mais comum para a menos. */
  funcoes: z.array(z.string()),
  vezes: z.number().int(),
  ultimaVez: z.iso.datetime({ offset: true }),
});
export type ConvidadoAnterior = z.infer<typeof ConvidadoAnterior>;
export const ListaConvidados = z.object({ itens: z.array(ConvidadoAnterior) });
export type ListaConvidados = z.infer<typeof ListaConvidados>;

/** Junta as escalas de convidado por pessoa (nome sem diferença de maiúsculas/espaços), do mais recente ao mais antigo. */
export function juntarConvidados(linhas: { nome: string; contato: string | null; funcao: string; data: Date | string; recusou: boolean }[]): ConvidadoAnterior[] {
  const chave = (n: string) => n.trim().toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ');
  const mapa = new Map<string, { nome: string; contato: string | null; funcoes: Map<string, number>; encontros: Set<string>; ultima: number }>();
  for (const l of [...linhas].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())) {
    if (l.recusou) continue;
    const k = chave(l.nome);
    const t = new Date(l.data).getTime();
    const p = mapa.get(k) ?? { nome: l.nome.trim().replace(/\s+/g, ' '), contato: null, funcoes: new Map(), encontros: new Set(), ultima: t };
    p.contato ??= l.contato?.trim() || null;
    p.funcoes.set(l.funcao, (p.funcoes.get(l.funcao) ?? 0) + 1);
    p.encontros.add(String(t));
    mapa.set(k, p);
  }
  return [...mapa.values()].map((p) => ({
    nome: p.nome, contato: p.contato, vezes: p.encontros.size, ultimaVez: new Date(p.ultima).toISOString(),
    funcoes: [...p.funcoes].sort((a, b) => b[1] - a[1]).map(([f]) => f),
  })).sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez));
}
