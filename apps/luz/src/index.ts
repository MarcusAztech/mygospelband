import type { Culto } from '@mgb/contratos';
import { randomInt } from 'node:crypto';
import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { CORES_LUZ } from '@mgb/contratos';
import { erroNoRefletor, LETRAS, seBatem, tamanhoDe, Universo, universos, type Refletor } from './artnet.js';
import { lerControlador } from './controlador.js';
import { Banda } from './banda.js';
import { gravarBaixado, gravarConfig, lerBaixado, lerConfig, PASTA, type Baixado } from './guarda.js';
import { Holyrics, PERMISSOES } from './holyrics.js';
import { Motor } from './motor.js';
import { cultoDaVez, cultosPorPerto, Nuvem } from './nuvem.js';
import { luzesDe, Palco } from './palco.js';
import { criarServidor } from './servidor.js';
import { simular } from './simulado.js';
import { Fita } from './wled.js';

const PORTA = Number(process.env.MGB_LUZ_PORTA ?? 4700);
const AJUDA = `Luz do culto, MyGospelBand

  entrar          entra na sua conta e escolhe a igreja
  fita <IP>       cadastra uma fita LED com WLED (exemplo: fita 192.168.0.50)
  refletor <IP do conversor> <canal inicial> <canais> [universo]
                  cadastra um refletor DMX ligado num conversor Art-Net
                  (exemplo: refletor 192.168.0.60 1 drgbw--)
                  (moving: refletor 192.168.0.60 20 pPtT[255]drgb--)
  controlador <IP>
                  cadastra de uma vez as luzes do controlador do MyGospelBand
  tirar <IP>      tira a fita, os refletores ou o controlador desse endereço
  holyrics <endereço> <token>
                  liga ao Holyrics, para a letra seguir a faixa guia
                  (exemplo: holyrics 127.0.0.1:8091 abcdef)
  holyrics tirar  desliga do Holyrics
  lista           mostra o que está cadastrado
  iniciar         liga a luz e abre a página de quem opera
  simular         abre um palco de mentira, para testar sem nenhuma luz

Canais do refletor, uma letra para cada um, na ordem do manual:
${Object.entries(LETRAS).map(([l, nome]) => `  ${l.padEnd(5)}  ${nome}`).join('\n')}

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

async function cadastrarRefletor([ip, canal, canais, universo = '0']: string[]) {
  if (!ip || !canal || !canais) throw new Error('Faltou informação. Exemplo: refletor 192.168.0.60 1 drgbw--');
  if (!isIPv4(ip)) throw new Error(`${ip} não é um endereço IP.`);
  const novo: Refletor = { ip, universo: Number(universo), canal: Number(canal), canais };
  const erro = erroNoRefletor(novo);
  if (erro) throw new Error(erro);
  const config = await lerConfig();
  // Refletores no mesmo canal inicial são o mesmo cadastro: a luz deles é igual.
  const outros = config.refletores.filter((r) => r.ip !== ip || r.universo !== novo.universo || r.canal !== novo.canal);
  const invadido = outros.find((r) => seBatem(r, novo));
  if (invadido) throw new Error(`Esses canais batem com ${invadido.nome ?? 'o refletor'}, no canal ${invadido.canal}, que usa ${tamanhoDe(invadido)} canais.`);
  await gravarConfig({ ...config, refletores: [...outros, novo] });

  console.log('Refletor cadastrado. Olhe para ele: deve acender vermelho, verde e azul, nessa ordem.');
  const teste = new Universo(novo.ip, novo.universo, [novo]);
  for (const cor of ['vermelho', 'verde', 'azul'] as const) {
    teste.aplicar({ cores: [CORES_LUZ[cor]], aneis: [0], intensidade: 60 }, 300);
    await new Promise((r) => setTimeout(r, 1500));
  }
  teste.brilhar(0, 0);
  await new Promise((r) => setTimeout(r, 100));
  teste.fechar();
  console.log(teste.enviando ? 'Se a cor saiu trocada, confira no manual a ordem dos canais e cadastre de novo.'
    : 'Não consegui mandar a luz pela rede. Confira o IP e o cabo.');
}

async function cadastrarControlador(endereco: string) {
  const { nome, refletores } = await lerControlador(endereco);
  const config = await lerConfig();
  // Cadastrar de novo atualiza: vale a lista que o controlador contou agora.
  const outros = config.refletores.filter((r) => r.controlador !== refletores[0]!.controlador);
  if (outros.some((o) => refletores.some((r) => seBatem(o, r)))) throw new Error(`Já existe refletor cadastrado à mão nesses canais. Use antes: tirar ${refletores[0]!.ip}`);
  await gravarConfig({ ...config, refletores: [...outros, ...refletores] });
  console.log(`${nome} cadastrado, com ${refletores.length} ${refletores.length === 1 ? 'luz' : 'luzes'}: ${refletores.map((r) => r.nome).join(', ')}.`);
}

async function cadastrarHolyrics([onde, token]: string[]) {
  const config = await lerConfig();
  if (onde === 'tirar') { await gravarConfig({ ...config, holyrics: null }); console.log('Holyrics desligado.'); return; }
  if (!onde || !token) throw new Error(`Faltou informação. Exemplo: holyrics 127.0.0.1:8091 abcdef\nCrie o token no Holyrics em Arquivo, Configurações, API Server, gerenciar permissões, com: ${PERMISSOES.join(', ')}.`);
  const cadastro = { endereco: enderecoDaFita(onde), token };
  // Só perguntas: nada aparece na tela da igreja durante o cadastro.
  const h = new Holyrics(cadastro);
  await h.pedir('GetCurrentPresentation');
  await h.pedir('GetSongPlaylist');
  await gravarConfig({ ...config, holyrics: cadastro });
  console.log(`Holyrics ligado. O token também precisa permitir ${PERMISSOES.filter((p) => !p.startsWith('Get')).join(', ')}.`);
}

async function tirar(texto: string) {
  const config = await lerConfig();
  const fitas = config.fitas.filter((f) => f !== enderecoDaFita(texto));
  const refletores = config.refletores.filter((r) => r.ip !== texto && r.controlador !== texto);
  if (fitas.length === config.fitas.length && refletores.length === config.refletores.length) throw new Error(`${texto} não está cadastrado.`);
  await gravarConfig({ ...config, fitas, refletores });
  console.log(`${texto} tirado.`);
}

async function listar() {
  const { fitas, refletores, holyrics } = await lerConfig();
  if (holyrics) console.log(`Holyrics em ${holyrics.endereco}`);
  if (fitas.length + refletores.length === 0 && !holyrics) console.log('Nada cadastrado ainda.');
  for (const f of fitas) console.log(`Fita ${f}`);
  for (const r of refletores) console.log(`${r.nome ?? 'Refletor'} ${r.ip}, universo ${r.universo}, canal ${r.canal}, canais ${r.canais}`);
}

async function iniciar() {
  const config = await lerConfig();
  if (!config.token || !config.igrejaId) throw new Error('Entre na sua conta primeiro: use o comando entrar.');
  if (config.fitas.length + config.refletores.length === 0 && !config.holyrics) throw new Error('Cadastre uma luz ou o Holyrics primeiro: use o comando fita, refletor ou holyrics.');
  const { token, igrejaId } = config;
  const senha = config.senha ?? String(randomInt(1_000_000)).padStart(6, '0');
  if (!config.senha) await gravarConfig({ ...config, senha });

  const fitas = config.fitas.map((f) => new Fita(f));
  const mesas = universos(config.refletores);
  const motor = new Motor([...fitas, ...mesas]);
  const palco = new Palco(luzesDe(fitas, mesas), motor);
  await palco.abrir();
  const nuvem = new Nuvem(config.servidor, token);
  const banda = new Banda(nuvem, igrejaId);
  const holyrics = config.holyrics && new Holyrics(config.holyrics);
  let baixado: Baixado | null = await lerBaixado();
  let aviso = '';
  let emUso: string | null = null;

  const abrir = (culto: Culto) => {
    emUso = culto.id;
    motor.usar(culto);
    banda.acompanhar(culto.id);
    // Sem as letras, o Holyrics ainda segue pela descrição dos slides.
    if (holyrics) void nuvem.letras(igrejaId, culto.id).catch(() => null).then((letras) => { if (emUso === culto.id) { holyrics.usar(culto, letras); return holyrics.conferir(); } });
  };
  const atualizar = async () => {
    try {
      baixado = { em: new Date().toISOString(), cultos: await nuvem.cultos(igrejaId) };
      await gravarBaixado(baixado);
      aviso = '';
    } catch (e) {
      const motivo = (e as Error).message;
      aviso = baixado ? `${motivo} Usando o culto baixado em ${new Date(baixado.em).toLocaleString('pt-BR')}.` : `${motivo} Só a luz geral funciona até baixar o culto.`;
    }
    // Quem opera pode ter escolhido outro culto: só troca sozinho quando o atual já passou ou foi apagado.
    const perto = cultosPorPerto(baixado?.cultos ?? []);
    const culto = perto.find((c) => c.id === emUso) ?? cultoDaVez(perto);
    if (culto) abrir(culto);
    else if (!aviso) aviso = 'Nenhum culto marcado. Só a luz geral funciona.';
  };
  motor.comecar();
  await atualizar();
  if (aviso) console.log(aviso);
  setInterval(() => void atualizar(), 5 * 60_000);
  // A conta é leve; é a precisão da troca de luz e de slide.
  setInterval(() => {
    const agora = banda.agora();
    motor.seguir(banda.andamento, agora);
    holyrics?.seguir(banda.andamento, agora);
  }, 25);
  setInterval(() => fitas.forEach((f) => f.vigiar()), 3000);

  const servidor = criarServidor({
    senha, palco,
    estado: () => ({
      ...motor.estado(), aviso,
      cultos: cultosPorPerto(baixado?.cultos ?? []).map((c) => ({ id: c.id, data: c.data, local: c.local })),
      luzes: [
        ...fitas.map((f) => `Fita ${f.endereco.replace('http://', '')} ${f.ligada ? 'ligada' : 'sem resposta'}`),
        ...mesas.map((m) => `${m.refletores.length} ${m.refletores.length === 1 ? 'luz' : 'luzes'} em ${m.ip} ${m.enviando ? 'recebendo' : 'sem rede'}`),
        ...(holyrics ? [holyrics.aviso ? `Holyrics: ${holyrics.aviso}` : 'Holyrics ligado'] : []),
      ],
    }),
    comandar: (c) => {
      if (c.acao === 'ir') motor.ir(c.musica, c.parte);
      else if (c.acao === 'banda') motor.seguirBanda(c.ligar);
      else if (c.acao === 'automatico') motor.andarSozinha(c.ligar);
      else if (c.acao === 'culto') {
        const culto = baixado?.cultos.find((x) => x.id === c.id);
        if (culto) abrir(culto);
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

const [comando, ...valores] = process.argv.slice(2);
const valor = valores[0];
try {
  if (comando === 'entrar') await entrar();
  else if (comando === 'fita' && valor) await cadastrarFita(valor);
  else if (comando === 'refletor') await cadastrarRefletor(valores);
  else if (comando === 'controlador' && valor) await cadastrarControlador(valor);
  else if (comando === 'simular') await simular(valor === 'fita');
  else if (comando === 'holyrics') await cadastrarHolyrics(valores);
  else if (comando === 'tirar' && valor) await tirar(valor);
  else if (comando === 'lista') await listar();
  else if (comando === 'iniciar') await iniciar();
  else console.log(AJUDA);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
