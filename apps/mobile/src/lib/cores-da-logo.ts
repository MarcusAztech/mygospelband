/*
 * Tira as cores principais de uma logo, no próprio navegador (a imagem não é enviada).
 * Agrupa os pixels em caixas de cor, ignora transparente, quase branco, quase preto e cinza,
 * e devolve as cores mais presentes, da mais para a menos usada.
 */

export function coresDosPixels(dados: Uint8ClampedArray, quantas = 4): string[] {
  const caixas = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < dados.length; i += 4) {
    const [r, g, b, a] = [dados[i]!, dados[i + 1]!, dados[i + 2]!, dados[i + 3]!];
    if (a < 128) continue;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const luz = (max + min) / 2;
    const saturacao = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
    if (luz > 235 || luz < 25 || saturacao < 0.25) continue;
    const chave = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const c = caixas.get(chave) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += r; c.g += g; c.b += b;
    caixas.set(chave, c);
  }
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  const ordenadas = [...caixas.values()].sort((a, b) => b.n - a.n).map((c) => ({
    cor: `#${hex(c.r / c.n)}${hex(c.g / c.n)}${hex(c.b / c.n)}`.toUpperCase(),
    rgb: [c.r / c.n, c.g / c.n, c.b / c.n],
  }));
  // Evita devolver tons quase iguais.
  const escolhidas: typeof ordenadas = [];
  for (const o of ordenadas) {
    if (escolhidas.every((e) => Math.hypot(e.rgb[0]! - o.rgb[0]!, e.rgb[1]! - o.rgb[1]!, e.rgb[2]! - o.rgb[2]!) > 60)) escolhidas.push(o);
    if (escolhidas.length === quantas) break;
  }
  return escolhidas.map((e) => e.cor);
}

/** Abre o seletor de arquivo e devolve as cores da imagem escolhida (só no navegador). */
export function escolherLogoECores(): Promise<{ cores: string[]; previa: string } | null> {
  return new Promise((resolver) => {
    if (typeof document === 'undefined') { resolver(null); return; }
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = 'image/*';
    entrada.onchange = () => {
      const arquivo = entrada.files?.[0];
      if (!arquivo) { resolver(null); return; }
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        const lado = 120;
        const escala = Math.min(1, lado / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * escala));
        canvas.height = Math.max(1, Math.round(img.height * escala));
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolver(null); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolver({ cores: coresDosPixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data), previa: url });
      };
      img.onerror = () => resolver(null);
      img.src = url;
    };
    entrada.click();
  });
}
