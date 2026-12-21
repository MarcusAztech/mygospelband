import { randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { gravarBaixado, gravarConfig, lerBaixado, lerConfig, PASTA, type Baixado } from './guarda.js';
import { Motor } from './motor.js';
import { cultoDaVez, cultosPorPerto, Nuvem } from './nuvem.js';
import { criarServidor } from './servidor.js';
import { Fita } from './wled.js';

const PORTA = Number(process.env.MGB_LUZ_PORTA ?? 4700);
const AJUDA = `Luz do culto, MyGospelBand

  entrar          entra na sua conta e escolhe a igreja
  fita <IP>       cadastra uma fita LED com WLED (exemplo: fita 192.168.0.50)
  tirar <IP>      tira uma fita
  iniciar         liga a luz e abre a página de quem opera

Os dados ficam em ${PASTA}`;

/** "192.168.0.50" vira "http://192.168.0.50". */
function enderecoDaFita(texto: string): string {
  const u = new URL(/^https?:\/\//.test(texto) ? texto : `http://${texto}`);
  return u.origin;
}

async function entrar() {
  const config = await lerConfig();
  const pergunta = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const email = (await pergunta.question('Seu e-mail no MyGospelBand: ')).trim();
    const nuvem = new Nuvem(config.servidor);
    await nuvem.pedirCodigo(email);
    const { token } = await nuvem.entrar(email, (await pergunta.question('Código de 6 números que chegou no e-mail: ')).trim());
    const { igrejas } = await new Nuvem(config.servidor, token).eu();
    if (igrejas.length === 0) throw new Error('Sua conta ainda não está em nenhuma igreja.');
    igrejas.forEach((i, n) => console.log(`  ${n + 1}. ${i.nome}`));
    const n = igrejas.length === 1 ? 1 : Number(await pergunta.question('Número da igreja: '));
    const igreja = igrejas[n - 1];
    if (!igreja) throw new Error('Esse número não está na lista.');
    await gravarConfig({ ...config, token, igrejaId: igreja.id });
    console.log(`Pronto. Igreja: ${igreja.nome}.`);
  } finally {
    pergunta.close();
  }
}

async function cadastrarFita(texto: string) {
  const endereco = enderecoDaFita(texto);
  const leds = await new Fita(endereco, 4000).conferir().catch(() => { throw new Error(`Não achei um WLED em ${endereco}. Confira o IP e se o computador está na mesma rede.`); });
  const config = await lerConfig();
  await gravarConfig({ ...config, fitas: [...new Set([...config.fitas, endereco])] });
  console.log(`Fita cadastrada: ${endereco}, ${leds} LEDs.`);
}

async function tirarFita(texto: string) {
  const endereco = enderecoDaFita(texto);
  const config = await lerConfig();
  if (!config.fitas.includes(endereco)) throw new Error(`${endereco} não está cadastrada.`);
  await gravarConfig({ ...config, fitas: config.fitas.filter((f) => f !== endereco) });
  console.log(`Fita tirada: ${endereco}.`);
}

async function iniciar() {
  const config = await lerConfig();
  if (!config.token || !config.igrejaId) throw new Error('Entre na sua conta primeiro: use o comando entrar.');
  if (config.fitas.length === 0) throw new Error('Cadastre uma fita primeiro: use o comando fita, com o IP dela.');
  const { token, igrejaId } = config;
  const senha = config.senha ?? String(randomInt(1_000_000)).padStart(6, '0');
  if (!config.senha) await gravarConfig({ ...config, senha });

  const fitas = config.fitas.map((f) => new Fita(f));
  const motor = new Motor(fitas);
  let baixado: Baixado | null = await lerBaixado();
  let aviso = '';
  let emUso: string | null = null;

  const atualizar = async () => {
    try {
      baixado = { em: new Date().toISOString(), cultos: await new Nuvem(config.servidor, token).cultos(igrejaId) };
      await gravarBaixado(baixado);
      aviso = '';
    } catch (e) {
      const motivo = (e as Error).message;
      aviso = baixado ? `${motivo} Usando o culto baixado em ${new Date(baixado.em).toLocaleString('pt-BR')}.` : `${motivo} Só a luz geral funciona até baixar o culto.`;
    }
    // Quem opera pode ter escolhido outro culto: só troca sozinho quando o atual já passou ou foi apagado.
    const perto = cultosPorPerto(baixado?.cultos ?? []);
    const culto = perto.find((c) => c.id === emUso) ?? cultoDaVez(perto);
    if (culto) { emUso = culto.id; motor.usar(culto); }
    else if (!aviso) aviso = 'Nenhum culto marcado. Só a luz geral funciona.';
  };
  motor.comecar();
  await atualizar();
  if (aviso) console.log(aviso);
  setInterval(() => void atualizar(), 5 * 60_000);
  setInterval(() => fitas.forEach((f) => f.vigiar()), 3000);

  const servidor = criarServidor({
    senha,
    estado: () => ({
      ...motor.estado(), aviso,
      cultos: cultosPorPerto(baixado?.cultos ?? []).map((c) => ({ id: c.id, data: c.data, local: c.local })),
      fitas: fitas.map((f) => ({ endereco: f.endereco, ligada: f.ligada })),
    }),
    comandar: (c) => {
      if (c.acao === 'ir') motor.ir(c.musica, c.parte);
      else if (c.acao === 'culto') {
        const culto = baixado?.cultos.find((x) => x.id === c.id);
        if (culto) { emUso = culto.id; motor.usar(culto); }
      } else if (c.acao === 'proxima') motor.proxima();
      else if (c.acao === 'anterior') motor.anterior();
      else motor.luzGeral();
    },
  });
  servidor.on('error', (e: NodeJS.ErrnoException) => {
    console.error(e.code === 'EADDRINUSE' ? 'O programa de luz já está aberto neste computador.' : e.message);
    process.exit(1);
  });
  servidor.listen(PORTA, () => {
    const ips = Object.values(networkInterfaces()).flatMap((x) => x ?? []).filter((x) => x.family === 'IPv4' && !x.internal);
    console.log('\nAbra no celular, na mesma rede:');
    for (const ip of ips) console.log(`  http://${ip.address}:${PORTA}`);
    console.log(`Senha: ${senha}\n`);
  });
}

const [comando, valor] = process.argv.slice(2);
try {
  if (comando === 'entrar') await entrar();
  else if (comando === 'fita' && valor) await cadastrarFita(valor);
  else if (comando === 'tirar' && valor) await tirarFita(valor);
  else if (comando === 'iniciar') await iniciar();
  else console.log(AJUDA);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
