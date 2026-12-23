import qrcode from 'qrcode-generator';

/** Os quadradinhos de um QR code: true = escuro. Nível M aguenta tela riscada ou projetor fraco. */
export function matrizDoQr(texto: string): boolean[][] {
  const qr = qrcode(0, 'M');
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, l) => Array.from({ length: n }, (_, c) => qr.isDark(l, c)));
}

/** Um caminho SVG só (um quadrado por módulo escuro), com 4 módulos de margem em volta, como o padrão pede. */
export function caminhoDoQr(matriz: boolean[][]): { lado: number; d: string } {
  const margem = 4;
  const partes: string[] = [];
  matriz.forEach((linha, l) => linha.forEach((escuro, c) => {
    if (escuro) partes.push(`M${c + margem} ${l + margem}h1v1h-1z`);
  }));
  return { lado: matriz.length + margem * 2, d: partes.join('') };
}
