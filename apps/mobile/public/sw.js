// Faz o app abrir sem internet. Guarda só os arquivos do app: os dados da igreja ficam com o próprio app
// (src/lib/sem-internet.ts), que sabe de quem são e apaga tudo quando a pessoa sai da conta.
//
// A página vem sempre da rede primeiro. Assim, uma versão nova chega na hora e este arquivo nunca prende ninguém numa antiga.
const APP = 'mgb-app-1';
const PAGINA = '/index.html';
const ESPERA_MS = 5000;
const DO_SERVIDOR = /^\/(v1|mcp|saude|site|privacidade|termos)(\/|$)/;
const COM_HASH = /^\/(_expo\/static|assets)\//;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(fetch(PAGINA, { cache: 'no-cache' }).then(guardarPagina));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome.startsWith('mgb-app-') && nome !== APP) await caches.delete(nome);
    await self.clients.claim();
  })());
});

// A primeira visita carrega fontes e imagens antes deste arquivo assumir: o app avisa quais foram.
self.addEventListener('message', (e) => {
  if (e.data?.tipo !== 'guardar' || !Array.isArray(e.data.enderecos)) return;
  const enderecos = e.data.enderecos.map((u) => new URL(u, self.location.origin)).filter((u) => u.origin === self.location.origin && COM_HASH.test(u.pathname));
  e.waitUntil(Promise.all(enderecos.map((u) => arquivo(new Request(u.href)).catch(() => undefined))));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || DO_SERVIDOR.test(url.pathname)) return;
  if (e.request.mode === 'navigate') e.respondWith(pagina(e));
  else if (COM_HASH.test(url.pathname)) e.respondWith(arquivo(e.request));
});

async function pagina(e) {
  const guardada = await caches.match(PAGINA, { cacheName: APP });
  const rede = fetch(e.request);
  if (!guardada) return rede;
  let relogio;
  const demorou = new Promise((r) => { relogio = setTimeout(() => r(null), ESPERA_MS); });
  const resposta = await Promise.race([rede.catch(() => null), demorou]);
  clearTimeout(relogio);
  // Sem rede, rede lenta demais ou servidor reiniciando: abre a versão guardada.
  if (!resposta || resposta.status >= 500) return guardada;
  if (resposta.ok && !resposta.redirected) e.waitUntil(guardarPagina(resposta.clone()).catch(() => undefined));
  return resposta;
}

const doApp = (caminho) => new Request(new URL(caminho, self.location.origin).href);

/** Troca a página guardada só depois de ter todos os arquivos dela: nunca fica meia versão no aparelho. */
async function guardarPagina(resposta) {
  if (!resposta.ok || !resposta.headers.get('content-type')?.includes('text/html')) return;
  const texto = await resposta.clone().text();
  const cache = await caches.open(APP);
  if ((await (await cache.match(PAGINA))?.text()) === texto) return;
  const partes = new Set([...texto.matchAll(/(?:src|href)="(\/_expo\/static\/[^"]+)"/g)].map((m) => m[1]));
  if (partes.size === 0) return;
  // Cada tela é um arquivo, e a lista delas está dentro dos arquivos que a página chama.
  for (const p of [...partes]) {
    const codigo = await (await arquivo(doApp(p))).clone().text();
    for (const [, tela] of codigo.matchAll(/"(\/_expo\/static\/[^"]+\.(?:js|css))"/g)) partes.add(tela);
  }
  await Promise.all([...partes].map((p) => arquivo(doApp(p))));
  await cache.put(PAGINA, resposta);
  for (const pedido of await cache.keys()) {
    const { pathname } = new URL(pedido.url);
    if (pathname.startsWith('/_expo/static/') && !partes.has(pathname)) await cache.delete(pedido);
  }
}

/** Arquivos com o conteúdo no nome não mudam: guardou, está guardado. */
async function arquivo(pedido) {
  const cache = await caches.open(APP);
  const guardado = await cache.match(pedido);
  if (guardado) return guardado;
  const resposta = await fetch(pedido);
  const html = resposta.headers.get('content-type')?.includes('text/html');
  // O servidor responde a página no lugar de um arquivo que não existe mais.
  if (html) throw new Error(`Arquivo não encontrado: ${pedido.url}`);
  if (resposta.ok) await cache.put(pedido, resposta.clone());
  return resposta;
}

// Notificações no aparelho (Web Push). O servidor manda { titulo, corpo, url, etiqueta }.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { corpo: e.data ? e.data.text() : '' }; }
  const acoes = Array.isArray(d.acoes) ? d.acoes.filter((a) => typeof a.url === 'string' && a.url.startsWith('/v1/avisos/')).slice(0, 2) : [];
  e.waitUntil(self.registration.showNotification(d.titulo || 'MyGospelBand', {
    body: d.corpo || '', tag: d.etiqueta, renotify: !!d.etiqueta, icon: '/favicon.ico', badge: '/favicon.ico', lang: 'pt-BR',
    data: {
      url: typeof d.url === 'string' && d.url.startsWith('/') ? d.url : '/',
      acoes,
    },
    actions: acoes.map((a) => ({ action: a.acao, title: a.titulo })),
  }));
});

// Tocar na notificação abre o app no lugar certo; se o app já está aberto, usa a mesma janela.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // Botão da notificação ("Vou estar lá" / "Não posso"): responde pelo link assinado, sem abrir o app.
  const acao = e.action && (e.notification.data?.acoes || []).find((a) => a.acao === e.action);
  if (acao) {
    e.waitUntil(fetch(acao.url, { method: 'POST', credentials: 'omit' })
      .then((r) => self.registration.showNotification(r.ok ? (acao.feito ? 'Anotado' : 'Resposta enviada') : 'Não deu para responder', {
        body: r.ok ? acao.feito || (e.action === 'confirmado' ? 'A liderança já vê que você confirmou.' : 'Tudo bem, a liderança já foi avisada.') : 'Abra o app para responder.',
        tag: e.notification.tag, icon: '/favicon.ico', lang: 'pt-BR', data: { url: '/' },
      }))
      .catch(() => self.registration.showNotification('Sem internet agora', { body: 'Abra o app para responder.', tag: e.notification.tag, data: { url: '/' } })));
    return;
  }
  const destino = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const aberta = janelas.find((j) => new URL(j.url).origin === self.location.origin);
    if (aberta) { await aberta.focus(); return aberta.navigate(destino).catch(() => undefined); }
    return self.clients.openWindow(destino);
  })());
});
