import { gerarAvatar, LADO } from './avatar-pixel';

export type OrigemFoto = 'camera' | 'galeria';

/** No navegador, um seletor só serve para câmera e galeria (o celular oferece as duas). */
export const ORIGENS_SEPARADAS = false;

/** Abre o seletor de foto (ou câmera, no celular) e gera o avatar no navegador. */
export function fotoParaAvatar(_origem: OrigemFoto = 'galeria'): Promise<string | null> {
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
