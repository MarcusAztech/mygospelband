import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Um WLED de mentira: guarda o que recebeu e responde como a API JSON de verdade. */
export async function fitaSimulada(leds = 60, porta = 0) {
  const recebidos: { em: number; estado: Record<string, any> }[] = [];
  const f = { recebidos, uptime: 100, demora: 0, fora: false, aoMesmoTempo: 0, maximo: 0, endereco: '', fechar: () => new Promise((r) => s.close(r)) };
  const s = createServer(async (req, res) => {
    f.maximo = Math.max(f.maximo, ++f.aoMesmoTempo);
    let corpo = '';
    for await (const p of req) corpo += p;
    if (f.demora) await new Promise((r) => setTimeout(r, f.demora));
    f.aoMesmoTempo -= 1;
    if (f.fora) { res.writeHead(503).end(); return; }
    if (req.url === '/json/state' && req.method === 'POST') recebidos.push({ em: Date.now(), estado: JSON.parse(corpo) });
    res.writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify(req.url === '/json/info' ? { leds: { count: leds }, uptime: f.uptime } : { success: true }));
  });
  await new Promise<void>((r) => s.listen(porta, '127.0.0.1', r));
  f.endereco = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  return f;
}
