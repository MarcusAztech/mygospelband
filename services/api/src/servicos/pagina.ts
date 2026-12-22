/** HTML só com texto escapado: título e nomes vêm do que as pessoas digitam. */
export const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Página simples (sem o app) para quem abre um link assinado. */
export function pagina(titulo: string, corpo: string, estilo = ''): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${escapar(titulo)} · MyGospelBand</title>
<style>body{font-family:system-ui,sans-serif;background:#FBF8F3;color:#1B1838;margin:0;padding:24px;display:flex;justify-content:center}
main{max-width:420px;width:100%;background:#fff;border-radius:24px;padding:24px;box-shadow:0 2px 0 #E8E2D6}
h1{font-size:22px;margin:0 0 12px}p{line-height:1.5}form{display:inline}
button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:12px 20px;margin:6px 6px 0 0;cursor:pointer}
.sim{background:#4F46E5;color:#fff}.nao{background:#F1EEF8;color:#1B1838}a{color:#4F46E5}${estilo}</style></head>
<body><main><h1>${escapar(titulo)}</h1>${corpo}</main></body></html>`;
}
