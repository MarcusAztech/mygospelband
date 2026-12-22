import { abrirPorta, NOME, type Porta } from './porta.js';
import { criarServidor } from './servidor.js';
import { Simulador } from './simulador.js';

const PORTA = Number(process.env.MGB_MODULO_PORTA ?? 4710);

let porta: Porta | null = null;
const simulador = new Simulador((m) => porta?.enviar(m));
try {
  porta = await abrirPorta((m) => simulador.receber(m));
  simulador.porta = `No app, o módulo aparece como "${NOME}".`;
  simulador.modulo.apresentar();
} catch (e) {
  simulador.porta = 'Sem porta MIDI: o app não enxerga este módulo. Veja "Sem porta" no README.';
  console.error((e as Error).message);
}

const servidor = criarServidor({ estado: () => simulador.estado(), agir: (a) => simulador.agir(a) });
servidor.on('error', (e) => { console.error(`Não consegui abrir a página: ${e.message}`); process.exit(1); });
servidor.listen(PORTA, '127.0.0.1', () => { console.log(`${simulador.porta}\nPágina do módulo: http://localhost:${PORTA}`); });

for (const sinal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sinal, () => { simulador.fechar(); porta?.fechar(); process.exit(0); });
}
