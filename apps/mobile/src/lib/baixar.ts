/** Baixa um texto como arquivo. Só no navegador: quem chama confere `Platform.OS === 'web'`. */
export function baixar(texto: string, nome: string, tipo = 'text/csv') {
  const url = URL.createObjectURL(new Blob([texto], { type: `${tipo};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
