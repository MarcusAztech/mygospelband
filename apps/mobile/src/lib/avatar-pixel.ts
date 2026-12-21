/*
 * Avatar em pixel art 16x16 gerado da foto, no próprio aparelho (a foto não é enviada).
 * Formato guardado (o mesmo validado pela API): "p1:" + paleta (até 8 cores hex) + ":" + 256 índices
 * ("." = transparente). Sem React Native aqui, para dar para testar com vitest.
 */

export const LADO = 16;
const CORES_FOTO = 6;

export interface AvatarDecodificado { paleta: string[]; pixels: (number | null)[] }

export function decodificarAvatar(texto: string | null | undefined): AvatarDecodificado | null {
  const m = /^p1:([0-9A-F]{6}(?:,[0-9A-F]{6}){0,7}):([0-7.]{256})$/.exec(texto ?? '');
  if (!m) return null;
  const paleta = m[1]!.split(',').map((c) => `#${c}`);
  const pixels = [...m[2]!].map((c) => (c === '.' ? null : Number(c)));
  if (pixels.some((p) => p !== null && p >= paleta.length)) return null;
  return { paleta, pixels };
}

export function codificarAvatar(paleta: string[], pixels: (number | null)[]): string {
  return `p1:${paleta.map((c) => c.replace('#', '').toUpperCase()).join(',')}:${pixels.map((p) => (p === null ? '.' : String(p))).join('')}`;
}

type Rgb = [number, number, number];
const hex = (c: Rgb) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const dist2 = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const luz = (c: Rgb) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/** Deixa as cores mais "de jogo": mais contraste e saturação. */
function realcar([r, g, b]: Rgb): Rgb {
  const media = (r + g + b) / 3;
  const sat = 1.35;
  const cont = 1.12;
  return [r, g, b].map((v) => (media + (v - media) * sat - 128) * cont + 128) as Rgb;
}

/** k-means simples e determinístico (começa pelas cores em faixas de brilho). */
function quantizar(cores: Rgb[], k: number): { paleta: Rgb[]; indices: number[] } {
  const ordenadas = [...cores].sort((a, b) => luz(a) - luz(b));
  let centros: Rgb[] = Array.from({ length: k }, (_, i) => ordenadas[Math.floor(((i + 0.5) / k) * ordenadas.length)]!);
  let indices = new Array<number>(cores.length).fill(0);
  for (let volta = 0; volta < 12; volta++) {
    indices = cores.map((c) => {
      let melhor = 0;
      for (let j = 1; j < centros.length; j++) if (dist2(c, centros[j]!) < dist2(c, centros[melhor]!)) melhor = j;
      return melhor;
    });
    centros = centros.map((centro, j) => {
      const grupo = cores.filter((_, i) => indices[i] === j);
      if (grupo.length === 0) return centro;
      return [0, 1, 2].map((e) => grupo.reduce((s, c) => s + c[e]!, 0) / grupo.length) as Rgb;
    });
  }
  // Junta cores quase iguais para não gastar paleta à toa.
  const unicas: Rgb[] = [];
  const mapa = centros.map((c) => {
    const igual = unicas.findIndex((u) => dist2(u, c) < 18 ** 2);
    if (igual >= 0) return igual;
    unicas.push(c);
    return unicas.length - 1;
  });
  return { paleta: unicas, indices: indices.map((i) => mapa[i]!) };
}

/**
 * Recebe os pixels RGBA da foto já reduzida para 16x16 e devolve o avatar codificado:
 * cores reduzidas, recorte redondo e contorno escuro, como um personagem de jogo.
 */
export function gerarAvatar(rgba: Uint8ClampedArray | number[]): string {
  if (rgba.length !== LADO * LADO * 4) throw new Error('A imagem precisa ter 16x16 pixels.');
  const cores: Rgb[] = [];
  for (let i = 0; i < LADO * LADO; i++) cores.push(realcar([rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!]));
  const { paleta, indices } = quantizar(cores, CORES_FOTO);

  // Contorno: um tom bem escuro da cor mais escura da foto.
  const maisEscura = [...paleta].sort((a, b) => luz(a) - luz(b))[0]!;
  const contorno: Rgb = maisEscura.map((v) => v * 0.35) as Rgb;
  const iContorno = paleta.length;
  const paletaFinal = [...paleta, contorno].map(hex);

  const centro = (LADO - 1) / 2;
  const raio = LADO / 2;
  const dentro = (x: number, y: number) => Math.hypot(x - centro, y - centro) <= raio - 0.35;
  const pixels: (number | null)[] = [];
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      if (!dentro(x, y)) { pixels.push(null); continue; }
      const borda = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || !dentro(x, y + 1);
      pixels.push(borda ? iContorno : indices[y * LADO + x]!);
    }
  }
  return codificarAvatar(paletaFinal, pixels);
}

/** Abre o seletor de foto (ou câmera, no celular) e gera o avatar. Só no navegador. */
export function fotoParaAvatar(): Promise<string | null> {
  return new Promise((resolver) => {
    if (typeof document === 'undefined') { resolver(null); return; }
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = 'image/*';
    entrada.setAttribute('capture', 'user');
    entrada.onchange = () => {
      const arquivo = entrada.files?.[0];
      if (!arquivo) { resolver(null); return; }
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        // Corta o quadrado do meio (um pouco acima, onde costuma estar o rosto) e reduz em duas etapas.
        const lado = Math.min(img.width, img.height);
        const sx = (img.width - lado) / 2;
        const sy = Math.max(0, (img.height - lado) / 2 - lado * 0.08);
        const meio = document.createElement('canvas');
        meio.width = meio.height = 64;
        const c1 = meio.getContext('2d');
        const final = document.createElement('canvas');
        final.width = final.height = LADO;
        const c2 = final.getContext('2d');
        if (!c1 || !c2) { resolver(null); return; }
        c1.imageSmoothingQuality = 'high';
        c1.drawImage(img, sx, sy, lado, lado, 0, 0, 64, 64);
        c2.imageSmoothingQuality = 'high';
        c2.drawImage(meio, 0, 0, 64, 64, 0, 0, LADO, LADO);
        URL.revokeObjectURL(url);
        resolver(gerarAvatar(c2.getImageData(0, 0, LADO, LADO).data));
      };
      img.onerror = () => resolver(null);
      img.src = url;
    };
    entrada.click();
  });
}
