const igual = (a: string, b: string) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR');

/** A nova vai para o começo, no lugar da que tinha o mesmo nome. Nulo sem nome ou com a lista cheia: apagar é escolha da pessoa. */
export function guardarComNome<T extends { nome: string }>(lista: T[], nova: T, maximo: number): T[] | null {
  const nome = nova.nome.trim();
  const outras = lista.filter((m) => !igual(m.nome, nome));
  return nome && outras.length < maximo ? [{ ...nova, nome }, ...outras] : null;
}
