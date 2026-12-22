# apps/web

Site de apresentação do MyGospelBand. São páginas prontas, sem JavaScript: `pnpm --filter @mgb/web build` gera tudo em `dist/`, e a API serve em `/site`, na mesma origem do app. A raiz do endereço continua abrindo o app.

- Uma página por arquivo em `src/paginas/`, com o topo e o rodapé em `src/html.ts` e o visual em `src/site.css`.
- Nome, preço e limite dos planos de grupo e igreja vêm de `@mgb/contratos`, os mesmos que a cobrança usa.
- Nada de estilo ou script dentro do HTML nem de arquivo de outro endereço: o teste confere, e a política de conteúdo da API depende disso.
- O site só afirma o que já funciona. Recurso novo no ar, ou promessa que mudou: atualize "O que já funciona e o que ainda vem".
- As telas em `public/` são fotos do app com dados inventados.

Para ver localmente: `pnpm --filter @mgb/web build && pnpm dlx serve apps/web/dist` mostra os arquivos, mas os links usam `/site`; o jeito fiel é copiar `dist` para `site/` dentro da `PASTA_WEB` da API.

O painel web da igreja será outro projeto; o telão já faz parte do app (`apps/mobile`).
