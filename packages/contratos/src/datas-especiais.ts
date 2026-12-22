import { z } from 'zod';

/** Datas especiais do calendário cristão e brasileiro, para a liderança planejar com antecedência. */
export const DataEspecial = z.object({
  chave: z.string(), nome: z.string(), dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dica: z.string(),
  /** Encontros já marcados nesse dia. */
  encontros: z.array(z.object({ id: z.uuid(), tipo: z.enum(['culto', 'ensaio', 'evento']), titulo: z.string().nullable() })),
});
export type DataEspecial = z.infer<typeof DataEspecial>;
export const ListaDatasEspeciais = z.object({ itens: z.array(DataEspecial) });
export type ListaDatasEspeciais = z.infer<typeof ListaDatasEspeciais>;

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), como "AAAA-MM-DD". */
export function pascoa(ano: number): string {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** n-ésimo domingo do mês (mes 1–12). */
const domingo = (ano: number, mes: number, n: number) => {
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1, 12));
  const ate = (7 - primeiro.getUTCDay()) % 7;
  return new Date(primeiro.getTime() + (ate + (n - 1) * 7) * 86_400_000).toISOString().slice(0, 10);
};
const fixo = (ano: number, mes: number, dia: number) => `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

/** As datas de um ano, em ordem. */
export function datasDoAno(ano: number): Omit<DataEspecial, 'encontros'>[] {
  const p = pascoa(ano);
  return [
    { chave: 'ano-novo', nome: 'Primeiro culto do ano', dia: domingo(ano, 1, 1), dica: 'Começar o ano com louvor de gratidão.' },
    { chave: 'sexta-santa', nome: 'Sexta-feira Santa', dia: somarDias(p, -2), dica: 'Repertório mais contemplativo, sobre a cruz.' },
    { chave: 'pascoa', nome: 'Páscoa', dia: p, dica: 'Ressurreição: músicas de vitória e celebração. Costuma lotar.' },
    { chave: 'maes', nome: 'Dia das Mães', dia: domingo(ano, 5, 2), dica: 'Vale preparar uma homenagem e uma música especial.' },
    { chave: 'pentecostes', nome: 'Pentecostes', dia: somarDias(p, 49), dica: 'Músicas sobre o Espírito Santo.' },
    { chave: 'pais', nome: 'Dia dos Pais', dia: domingo(ano, 8, 2), dica: 'Homenagem aos pais; dá para chamar pais da igreja para cantar.' },
    { chave: 'reforma', nome: 'Dia da Reforma', dia: fixo(ano, 10, 31), dica: 'Hinos clássicos da Reforma combinam com a data.' },
    { chave: 'biblia', nome: 'Dia da Bíblia', dia: domingo(ano, 12, 2), dica: 'Músicas com texto bíblico; leitura em conjunto.' },
    { chave: 'natal', nome: 'Natal', dia: fixo(ano, 12, 25), dica: 'Cantata ou culto especial: comece a ensaiar com um mês de antecedência.' },
    { chave: 'virada', nome: 'Culto da virada', dia: fixo(ano, 12, 31), dica: 'Culto longo: monte um roteiro com folga e duas equipes.' },
  ].sort((a, b) => a.dia.localeCompare(b.dia));
}

/** Datas de hoje (em "AAAA-MM-DD") até `dias` à frente, juntando os encontros já marcados em cada dia. */
export function datasEspeciaisAte(hoje: string, dias: number, encontrosPorDia: Map<string, DataEspecial['encontros']>): DataEspecial[] {
  const fim = somarDias(hoje, dias);
  const ano = Number(hoje.slice(0, 4));
  return [...datasDoAno(ano), ...datasDoAno(ano + 1)]
    .filter((d) => d.dia >= hoje && d.dia <= fim)
    .map((d) => ({ ...d, encontros: encontrosPorDia.get(d.dia) ?? [] }));
}
