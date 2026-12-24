import { tr } from '@/lib/idioma';
import { TAMANHO_MAXIMO_PARTITURA } from '@mgb/contratos';

/** Anexar e abrir arquivo depende do navegador; no app nativo a partitura só aparece na lista. */
export const temArquivos = typeof document !== 'undefined';

export interface ArquivoEscolhido { nome: string; base64: string }

/** Deixa escolher PDF ou foto. Foto grande de celular é reduzida até ficar legível e leve. Nulo se a pessoa desistiu. */
export const escolherPartitura = () => escolherArquivo('application/pdf,image/*', preparar);

/** Vários de uma vez. Lista vazia se a pessoa desistiu. */
export function escolherVarios(aceita = ''): Promise<File[]> {
  return new Promise((resolver) => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.multiple = true;
    entrada.accept = aceita;
    entrada.oncancel = () => resolver([]);
    entrada.onchange = () => resolver([...(entrada.files ?? [])]);
    entrada.click();
  });
}

export function escolherArquivo<T>(aceita: string, preparar: (arquivo: File) => Promise<T>): Promise<T | null> {
  return new Promise((resolver, recusar) => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = aceita;
    entrada.oncancel = () => resolver(null);
    entrada.onchange = () => {
      const arquivo = entrada.files?.[0];
      if (!arquivo) { resolver(null); return; }
      preparar(arquivo).then(resolver, recusar);
    };
    entrada.click();
  });
}

async function preparar(arquivo: File): Promise<ArquivoEscolhido> {
  const pdf = arquivo.type === 'application/pdf';
  if (!pdf && !arquivo.type.startsWith('image/')) throw new Error(tr('Escolha um PDF ou uma foto.'));
  const pronto = pdf ? arquivo : await reduzirFoto(arquivo);
  if (pronto.size > TAMANHO_MAXIMO_PARTITURA) throw new Error(tr('O arquivo passa de 5 MB. Escolha um menor.'));
  return { nome: arquivo.name.replace(/\.[^.]+$/, '').slice(0, 80), base64: await paraBase64(pronto) };
}

export async function reduzirFoto(foto: Blob, lado = 2400, qualidade = 0.85): Promise<Blob> {
  const img = await createImageBitmap(foto).catch(() => { throw new Error(tr('Não consegui ler esta foto.')); });
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * escala);
  canvas.height = Math.round(img.height * escala);
  const ctx = canvas.getContext('2d')!;
  // PNG transparente viraria preto no JPG.
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error(tr('Não consegui ler esta foto.')))), 'image/jpeg', qualidade));
}

export const paraBase64 = (b: Blob): Promise<string> => new Promise((ok, erro) => {
  const leitor = new FileReader();
  leitor.onload = () => ok((leitor.result as string).split(',')[1] ?? '');
  leitor.onerror = () => erro(new Error(tr('Não consegui ler o arquivo.')));
  leitor.readAsDataURL(b);
});

/** Abre em outra aba. A aba nasce no toque, antes de baixar, senão o navegador bloqueia. */
export async function abrirPartitura(baixar: () => Promise<Blob>): Promise<void> {
  const aba = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await baixar());
    if (aba) aba.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    aba?.close();
    throw e;
  }
}
