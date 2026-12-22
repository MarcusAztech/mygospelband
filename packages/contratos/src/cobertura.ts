import { z } from 'zod';
import { FUNCAO_DA_VAGA, INSTRUMENTOS_DE_VAGA, type Vaga } from './ministerios.js';

/** Quem do ministério cobre uma função, com quantas vezes tocou nela nos últimos dias. */
export const PessoaNaFuncao = z.object({
  membroId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  /** Vezes que tocou nesta função de verdade (sem recusa, sem ser aprendiz). */
  vezes: z.number().int(),
});
export type PessoaNaFuncao = z.infer<typeof PessoaNaFuncao>;

/** sem_ninguem: ninguém toca; curta: tem só o que a vaga pede, sem reserva; ok: tem reserva. */
export const RiscoDaFuncao = z.enum(['sem_ninguem', 'curta', 'ok']);
export type RiscoDaFuncao = z.infer<typeof RiscoDaFuncao>;

export const FuncaoCoberta = z.object({
  instrumento: z.enum(INSTRUMENTOS_DE_VAGA),
  /** "Baixo", "Voz"… como aparece na escala. */
  funcao: z.string(),
  /** Quantas pessoas a vaga pede (1 se o ministério não definiu vagas). */
  quantidade: z.number().int(),
  /** Quem marcou o instrumento no ministério; quem tocou mais primeiro. */
  pessoas: z.array(PessoaNaFuncao),
  /** Quem acompanhou como aprendiz nesta função e ainda não está entre as pessoas. */
  aprendizes: z.array(PessoaNaFuncao),
  /** Sem reserva: gente da igreja, fora do ministério, que marcou o instrumento no cadastro (até 3). */
  naIgreja: z.array(PessoaNaFuncao),
  risco: RiscoDaFuncao,
  /** Uma frase para a liderança, ou nulo quando está tudo bem. */
  frase: z.string().nullable(),
});
export type FuncaoCoberta = z.infer<typeof FuncaoCoberta>;

export const CoberturaMinisterio = z.object({
  ministerioId: z.uuid(),
  dias: z.number().int(),
  /** Funções com risco primeiro (sem ninguém, depois curtas), depois na ordem das vagas. */
  funcoes: z.array(FuncaoCoberta),
});
export type CoberturaMinisterio = z.infer<typeof CoberturaMinisterio>;

export interface EntradaCobertura {
  vagas: Vaga[];
  membros: { membroId: string; nome: string; avatar: string | null; instrumentos: string[] }[];
  /** Pessoas da igreja que não estão no ministério, com os instrumentos do cadastro delas. */
  daIgreja?: { membroId: string; nome: string; avatar: string | null; instrumentos: string[] }[];
  /** Escalas dos últimos dias no ministério (sem recusa). */
  escalas: { membroId: string; funcao: string; aprendiz: boolean }[];
}

const primeiroNome = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const juntar = (nomes: string[]) => (nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);
const ORDEM_RISCO: Record<RiscoDaFuncao, number> = { sem_ninguem: 0, curta: 1, ok: 2 };

/**
 * Para cada função do ministério (as vagas, ou os instrumentos que alguém toca), quem cobre e se há reserva.
 * "Curta" quer dizer que basta uma pessoa faltar para a vaga ficar aberta: é hora de formar alguém como aprendiz.
 */
export function coberturaDoMinisterio(e: EntradaCobertura): FuncaoCoberta[] {
  const daVaga = new Map(e.vagas.map((v) => [v.instrumento, v.quantidade]));
  const tocados = INSTRUMENTOS_DE_VAGA.filter((i) => e.membros.some((m) => m.instrumentos.includes(i)));
  const instrumentos = e.vagas.length ? e.vagas.map((v) => v.instrumento) : tocados;
  const lista = instrumentos.map((instrumento, ordem) => {
    const funcao = FUNCAO_DA_VAGA[instrumento];
    const quantidade = daVaga.get(instrumento) ?? 1;
    const conta = (membroId: string, aprendiz: boolean) =>
      e.escalas.filter((x) => x.membroId === membroId && x.funcao === funcao && x.aprendiz === aprendiz).length;
    const pessoas = e.membros.filter((m) => m.instrumentos.includes(instrumento))
      .map((m) => ({ membroId: m.membroId, nome: m.nome, avatar: m.avatar, vezes: conta(m.membroId, false) }))
      .sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR'));
    const dentro = new Set(pessoas.map((p) => p.membroId));
    const aprendizes = e.membros.filter((m) => !dentro.has(m.membroId))
      .map((m) => ({ membroId: m.membroId, nome: m.nome, avatar: m.avatar, vezes: conta(m.membroId, true) }))
      .filter((p) => p.vezes > 0)
      .sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR'));
    const risco: RiscoDaFuncao = pessoas.length === 0 ? 'sem_ninguem' : pessoas.length <= quantidade ? 'curta' : 'ok';
    const naIgreja = risco === 'ok' ? [] : (e.daIgreja ?? []).filter((m) => m.instrumentos.includes(instrumento) && !aprendizes.some((a) => a.membroId === m.membroId))
      .map((m) => ({ membroId: m.membroId, nome: m.nome, avatar: m.avatar, vezes: conta(m.membroId, false) }))
      .sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 3);
    const formando = aprendizes.length
      ? ` ${juntar(aprendizes.map((a) => primeiroNome(a.nome)))} ${aprendizes.length === 1 ? 'está aprendendo' : 'estão aprendendo'}: na hora certa, é só marcar ${funcao.toLowerCase()} no ministério.`
      : ' Que tal escalar alguém como aprendiz junto?';
    const frase = risco === 'sem_ninguem'
      ? `Ninguém do ministério toca ${funcao.toLowerCase()}.${aprendizes.length ? formando : naIgreja.length ? ` Na igreja, ${juntar(naIgreja.map((p) => primeiroNome(p.nome)))} ${naIgreja.length === 1 ? 'toca' : 'tocam'}: dá para trazer para o ministério.` : ' Chame alguém de fora ou forme alguém como aprendiz.'}`
      : risco === 'curta'
        ? `${pessoas.length === 1 ? `Só ${primeiroNome(pessoas[0]!.nome)} toca` : `Só ${juntar(pessoas.map((p) => primeiroNome(p.nome)))} tocam`} ${funcao.toLowerCase()}: se ${pessoas.length === 1 ? 'faltar' : 'alguém faltar'}, a vaga fica aberta.${formando}`
        : null;
    return { instrumento, funcao, quantidade, pessoas, aprendizes, naIgreja, risco, frase, ordem };
  });
  return lista.sort((a, b) => ORDEM_RISCO[a.risco] - ORDEM_RISCO[b.risco] || a.ordem - b.ordem).map(({ ordem: _o, ...f }) => f);
}
