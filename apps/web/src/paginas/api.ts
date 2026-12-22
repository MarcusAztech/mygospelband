import { CODIGO, URL_PUBLICA, type Pagina } from '../html.js';

export const api: Pagina = {
  caminho: 'api',
  titulo: 'Para quem programa',
  descricao: 'API REST com OpenAPI e servidor MCP só de leitura para ligar o MyGospelBand a outros programas e assistentes de IA.',
  corpo: `<section class="largura cabeca">
<h1>Ligue o MyGospelBand ao que a igreja já usa</h1>
<p class="grande">O app usa uma API REST documentada em OpenAPI. Assistentes de IA podem consultar os mesmos dados por MCP. Cada pessoa só alcança o que já vê no app.</p>
<div class="acoes"><a class="botao" href="/v1/openapi.json">Abrir o OpenAPI</a><a class="botao botao-claro" href="${CODIGO}">Ver o código</a></div>
</section>
<section class="largura codigo">
<h2>1. Peça um código por e-mail</h2>
<pre tabindex="0"><code>curl -X POST ${URL_PUBLICA}/v1/auth/codigo \\
  -H "Content-Type: application/json" \\
  -d '{"email":"voce@exemplo.com"}'</code></pre>
<h2>2. Troque o código por um token</h2>
<pre tabindex="0"><code>curl -X POST ${URL_PUBLICA}/v1/auth/entrar \\
  -H "Content-Type: application/json" \\
  -d '{"email":"voce@exemplo.com","codigo":"123456"}'</code></pre>
<h2>3. Use o token</h2>
<pre tabindex="0"><code>curl ${URL_PUBLICA}/v1/eu \\
  -H "Authorization: Bearer SEU_TOKEN"</code></pre>
<p>O token abre a sua conta inteira. Guarde como uma senha e não ponha em página pública.</p>
<h2>Assistentes de IA (MCP)</h2>
<p>O servidor MCP fica em <code>${URL_PUBLICA}/mcp</code>, usa o mesmo token e só lê: nenhum assistente muda a escala ou manda aviso por ele.</p>
<p>Com ele dá para perguntar, por exemplo, “quem ainda não respondeu a escala de domingo?”.</p>
</section>`,
};
