import { simples } from './dados';

/** Recados que as bandas mais usam, para tocar em vez de escrever. O texto continua livre. */
export const COMBINADOS = ['Emenda na próxima', 'Só voz no começo', 'Repete o refrão', 'Termina baixo'];

const partes = (recado: string) => recado.split('·').map((t) => t.trim()).filter(Boolean);

export const temCombinado = (recado: string, combinado: string): boolean => partes(recado).some((p) => simples(p) === simples(combinado));

/** Põe ou tira o combinado, sem mexer no que a pessoa escreveu. Se não couber, o recado fica como está. */
export function alternarCombinado(recado: string, combinado: string, maximo: number): string {
  if (temCombinado(recado, combinado)) return partes(recado).filter((p) => simples(p) !== simples(combinado)).join(' · ');
  const novo = [...partes(recado), combinado].join(' · ');
  return novo.length <= maximo ? novo : recado;
}

/** O recado diz que não há pausa até a próxima música? Vale também para quem escreveu do seu jeito. */
export function emendaNaProxima(recado: string | null | undefined): boolean {
  const t = simples(recado ?? '');
  return /\bemend/.test(t) && !/\b(nao|sem)\s+emend/.test(t);
}
