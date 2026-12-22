/** Onde o site fica no servidor. Mudar o endereço é mudar aqui e em services/api/src/servicos/site.ts. */
export const BASE = '/site';
export const URL_PUBLICA = process.env.URL_PUBLICA ?? 'https://mygospelband.aztech.dev.br';
export const CODIGO = 'https://github.com/MarcusAztech/mygospelband';
export const APP = '/';

export interface Pagina {
  /** Pasta da página dentro do site; vazio é o início. */
  caminho: string;
  titulo: string;
  descricao: string;
  corpo: string;
}

const MENU = [
  ['', 'Início'],
  ['planos', 'Planos'],
  ['equipamentos', 'Equipamentos'],
  ['api', 'API'],
] as const;

export const link = (caminho: string) => `${BASE}/${caminho ? `${caminho}/` : ''}`;

/** Tico, o metrônomo. O mesmo desenho de apps/mobile/src/lib/tico.tsx; o pêndulo fica num grupo para o CSS mexer. */
export function tico(classe: string, rotulo?: string): string {
  const nome = rotulo ? `role="img" aria-label="${rotulo}"` : 'aria-hidden="true"';
  return `<svg class="${classe}" viewBox="0 0 120 140" ${nome}>
<ellipse cx="60" cy="136" rx="40" ry="4" fill="#17162B" opacity=".12"/>
<path d="M50 18 h20 a6 6 0 0 1 5.9 4.9 L93 122 a6 6 0 0 1 -5.9 7 H32.9 a6 6 0 0 1 -5.9 -7 L44.1 22.9 A6 6 0 0 1 50 18z" fill="#4B42DB"/>
<path d="M53 26 h14 l12 64 H41z" fill="#ECEAFB" opacity=".16"/>
<rect x="24" y="118" width="72" height="14" rx="6" fill="#332D95"/>
<circle cx="60" cy="14" r="6" fill="#F2B544"/>
<g class="pendulo"><path d="M80 104 L108 52" stroke="#F2B544" stroke-width="5" stroke-linecap="round"/><rect x="92.6" y="61.6" width="14" height="12" rx="3" fill="#F2B544" stroke="#17162B" stroke-width="1.5"/></g>
<ellipse cx="50" cy="62" rx="8.5" ry="9.5" fill="#fff"/><ellipse cx="70" cy="62" rx="8.5" ry="9.5" fill="#fff"/>
<circle cx="52" cy="64" r="4.2" fill="#17162B"/><circle cx="72" cy="64" r="4.2" fill="#17162B"/>
<circle cx="53.5" cy="62.5" r="1.3" fill="#fff"/><circle cx="73.5" cy="62.5" r="1.3" fill="#fff"/>
<circle cx="42" cy="76" r="4" fill="#FF9DB0" opacity=".55"/><circle cx="78" cy="76" r="4" fill="#FF9DB0" opacity=".55"/>
<path d="M51 80 q9 9 18 0" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/>
</svg>`;
}

export function celular(arquivo: string, descricao: string, prioridade = false): string {
  return `<div class="celular"><img src="${BASE}/${arquivo}" width="640" height="1391" alt="${descricao}"${prioridade ? ' fetchpriority="high"' : ' loading="lazy"'}></div>`;
}

/** Página completa. Sem script nem estilo no HTML: a API pode usar uma política de conteúdo só com 'self'. */
export function montar(p: Pagina): string {
  const titulo = p.caminho ? `${p.titulo} · MyGospelBand` : `MyGospelBand · ${p.titulo}`;
  const menu = MENU.map(([c, nome]) => `<a href="${link(c)}"${c === p.caminho ? ' aria-current="page"' : ''}>${nome}</a>`).join('\n');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<meta name="description" content="${p.descricao}">
<meta name="theme-color" content="#FBF8F3">
${p.caminho === '404' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${URL_PUBLICA}${link(p.caminho)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${titulo}">
<meta property="og:description" content="${p.descricao}">
<meta property="og:url" content="${URL_PUBLICA}${link(p.caminho)}">
<meta property="og:image" content="${URL_PUBLICA}${BASE}/compartilhar.png">
<meta property="og:image:width" content="1024">
<meta property="og:image:height" content="500">
<meta name="twitter:card" content="summary_large_image">`}
<link rel="icon" href="${BASE}/icone.png">
<link rel="preload" href="${BASE}/fredoka.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${BASE}/site.css">
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo">
<nav class="largura" aria-label="Principal">
<a class="marca" href="${link('')}">${tico('marca-tico')}MyGospelBand</a>
<div class="menu">
${menu}
</div>
<a class="botao botao-escuro" href="${APP}">Abrir o app</a>
</nav>
</header>
<main id="conteudo">
${p.corpo}
</main>
<footer class="rodape">
<div class="largura">
<p><b>MyGospelBand</b><br>Código-fonte aberto, para uso não comercial. Este site não usa cookies nem rastreadores.</p>
<nav aria-label="Rodapé">
<a href="${APP}">Abrir o app</a>
<a href="${CODIGO}">Código no GitHub</a>
<a href="/direitos">Pedir a retirada de uma obra</a>
<a href="/privacidade">Privacidade</a>
<a href="/termos">Termos de uso</a>
</nav>
</div>
</footer>
</body>
</html>
`;
}
