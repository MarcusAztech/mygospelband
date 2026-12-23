/**
 * Lê uma cópia da Open Fixture Library e grava src/modelos/ofl.json, a lista de aparelhos da tela de cadastro.
 *
 *   git clone --depth 1 https://github.com/OpenLightingProject/open-fixture-library
 *   node apps/luz/ferramentas/converter-ofl.mjs <pasta do clone> <commit>
 *
 * De cada canal fica só o que o programa usa: a letra de LETRAS (artnet.ts) ou o valor em que o canal deve descansar.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [pasta, commit] = process.argv.slice(2);
if (!pasta || !commit) throw new Error('Uso: node converter-ofl.mjs <pasta da Open Fixture Library> <commit>');
const ler = (...p) => JSON.parse(readFileSync(join(pasta, ...p), 'utf8'));

/** Laser pode ferir os olhos, e fumaça e vento não são luz: ficam de fora. */
const FORA = ['Laser', 'Smoke', 'Hazer', 'Fan', 'Stand'];
const TIPO = [['Moving Head', 'moving'], ['Scanner', 'scanner'], ['Barrel Scanner', 'scanner'], ['Pixel Bar', 'barra'], ['Color Changer', 'par'], ['Dimmer', 'dimmer']];
const COR = { Red: 'r', Green: 'g', Blue: 'b', White: 'w', 'Warm White': 'w', 'Cold White': 'w', Amber: 'a', UV: 'u', Cyan: 'c', Magenta: 'm', Yellow: 'y' };
/** Um canal nunca descansa num destes: piscam, giram, reiniciam o aparelho ou ligam um programa. */
const NUNCA = new Set(['Effect', 'EffectParameter', 'EffectSpeed', 'EffectDuration', 'StrobeSpeed', 'StrobeDuration', 'SoundSensitivity', 'WheelRotation', 'WheelSlotRotation', 'WheelShake', 'Maintenance', 'PrismRotation', 'Rotation', 'BeamAngle', 'FrostEffect', 'IrisEffect', 'Fog', 'FogType', 'FogOutput', 'BladeSystemRotation']);
const USO = { ShutterStrobe: 'o', Focus: 'f', Zoom: 'z', Iris: 'i', Prism: 'x', Frost: 'x', PanTiltSpeed: 'v', Speed: 'v', ColorPreset: 'c', ColorTemperature: 'c', Effect: 'e', Maintenance: 'n' };

const nomeDaMarca = ler('fixtures', 'manufacturers.json');

/** Troca os nomes dos pixels por canais comuns. */
function pixels(d) {
  const m = d.matrix;
  if (!m) return { chaves: [], grupos: [] };
  const grupos = Object.keys(m.pixelGroups ?? {});
  if (m.pixelKeys) return { chaves: m.pixelKeys.flat(2).filter(Boolean), grupos };
  const [x, y, z] = m.pixelCount;
  const eixos = [x, y, z].filter((n) => n > 1).length;
  const chaves = [];
  for (let c = 1; c <= z; c += 1) for (let b = 1; b <= y; b += 1) for (let a = 1; a <= x; a += 1) chaves.push(eixos <= 1 ? String(Math.max(a, b, c)) : `(${a}, ${b}, ${c})`);
  return { chaves, grupos };
}

function abrirCanais(d, modo) {
  const { chaves, grupos } = pixels(d);
  return modo.channels.flatMap((c) => {
    if (c === null || typeof c === 'string') return [c];
    const alfabeto = [...chaves].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    // A ordem dos pixels não muda o papel de nenhum canal, só o lado de onde a barra começa.
    const para = Array.isArray(c.repeatFor) ? c.repeatFor : c.repeatFor === 'eachPixelGroup' ? grupos : c.repeatFor === 'eachPixelABC' ? alfabeto : chaves;
    const troca = (t, p) => t && t.replaceAll('$pixelKey', p);
    return c.channelOrder === 'perPixel' ? para.flatMap((p) => c.templateChannels.map((t) => troca(t, p))) : c.templateChannels.flatMap((t) => para.map((p) => troca(t, p)));
  });
}

/** Junta todo nome que pode aparecer num modo: canal, ajuste fino e canal que muda de sentido conforme outro. */
function indice(d) {
  const canais = new Map();
  const por = (nome, canal) => {
    canais.set(nome, { canal, nome, fino: 0 });
    (canal.fineChannelAliases ?? []).forEach((f, i) => canais.set(f, { canal, nome, fino: i + 1 }));
  };
  for (const [nome, canal] of Object.entries(d.availableChannels ?? {})) por(nome, canal);
  const { chaves, grupos } = pixels(d);
  for (const [nome, canal] of Object.entries(d.templateChannels ?? {})) {
    for (const p of [...chaves, ...grupos]) por(nome.replaceAll('$pixelKey', p), JSON.parse(JSON.stringify(canal).replaceAll('$pixelKey', p)));
  }
  const muda = new Map();
  for (const { canal, nome } of [...canais.values()].filter((c) => !c.fino)) for (const c of canal.capabilities ?? [canal.capability]) for (const k of Object.keys(c.switchChannels ?? {})) muda.set(k, nome);
  return { canais, muda };
}

function efeitos(canal) {
  const casas = canal.dmxValueResolution ? Number.parseInt(canal.dmxValueResolution, 10) / 8 : 1 + (canal.fineChannelAliases?.length ?? 0);
  const em8 = (v) => Math.floor(v / 256 ** (casas - 1));
  const lista = (canal.capabilities ?? [{ ...canal.capability, dmxRange: null }]).map((c) => ({ ...c, faixa: c.dmxRange ? c.dmxRange.map(em8) : [0, 255] }));
  const bruto = canal.defaultValue;
  const padrao = bruto === undefined ? null : typeof bruto === 'string' ? Math.round((Number.parseFloat(bruto) * 255) / 100) : em8(bruto);
  return { lista, padrao };
}
const meio = ([a, b]) => Math.floor((a + b) / 2);
const cheio = (c) => (c.brightnessStart && /off|^0/.test(String(c.brightnessEnd)) ? c.faixa[0] : c.faixa[1]);

function fendaAberta(d, c, nome) {
  const roda = d.wheels?.[[c.wheel].flat()[0] ?? nome];
  return c.type === 'WheelSlot' && roda?.slots[c.slotNumber - 1]?.type === 'Open';
}

/** Onde deixar um canal que o programa não usa. */
function descanso(d, canal, nome) {
  const { lista, padrao } = efeitos(canal);
  const tipos = lista.map((c) => c.type);
  const uso = tipos.some((t) => t.startsWith('Wheel')) ? 'g' : tipos.map((t) => USO[t]).find(Boolean) ?? '';
  const noPadrao = padrao === null ? undefined : lista.find((c) => padrao >= c.faixa[0] && padrao <= c.faixa[1]);
  const calmo = (c) => c && !NUNCA.has(c.type) && (c.type !== 'ShutterStrobe' || c.shutterEffect === 'Open');
  const aberto = lista.filter((c) => c.type === 'ShutterStrobe' && c.shutterEffect === 'Open');
  let valor;
  if (aberto.length) valor = calmo(noPadrao) && noPadrao.type === 'ShutterStrobe' ? padrao : meio(aberto[0].faixa);
  else if (tipos.includes('Intensity')) valor = cheio(lista.find((c) => c.type === 'Intensity'));
  else if (lista.some((c) => fendaAberta(d, c, nome))) valor = meio(lista.find((c) => fendaAberta(d, c, nome)).faixa);
  else if (tipos.includes('PanTiltSpeed')) {
    // O programa já anda devagar: o motor do aparelho precisa acompanhar sem atraso.
    const c = lista.find((x) => x.type === 'PanTiltSpeed');
    valor = String(c.speedEnd ?? '').startsWith('fast') ? c.faixa[1] : c.faixa[0];
  } else if (tipos.includes('Iris')) {
    const c = lista.find((x) => x.type === 'Iris');
    valor = /open|100/.test(String(c.openPercentEnd ?? '')) ? c.faixa[1] : c.faixa[0];
  } else if (tipos.includes('NoFunction')) valor = lista.find((c) => c.type === 'NoFunction').faixa[0];
  else if (calmo(noPadrao)) valor = padrao;
  else if (tipos.includes('Focus') || tipos.includes('Zoom')) valor = 128;
  // Sem lugar calmo declarado, zero é o desligado de quase todo aparelho.
  else valor = lista.every((c) => NUNCA.has(c.type) || c.type === 'ShutterStrobe') ? (padrao ?? 0) : lista.find(calmo).faixa[0];
  // Obturador que só fecha ou pisca não deixa a luz acesa parada: o modo inteiro fica de fora.
  if (lista.some((c) => c.shutterEffect === 'Closed' && valor >= c.faixa[0] && valor <= c.faixa[1])) return { valor, texto: null };
  return valor === 0 && !uso ? { valor, texto: '-' } : { valor, texto: `[${valor}${uso}]` };
}

const cores = (d, canal, nome) => efeitos(canal).lista.flatMap((c) => {
  if (c.type === 'ColorPreset') return c.colors?.length === 1 ? [{ cor: c.colors[0], valor: meio(c.faixa) }] : [];
  if (c.type !== 'WheelSlot' || !Number.isInteger(c.slotNumber)) return [];
  const fenda = d.wheels?.[[c.wheel].flat()[0] ?? nome]?.slots[c.slotNumber - 1];
  if (fenda?.type === 'Open') return [{ cor: '#ffffff', valor: meio(c.faixa) }];
  return fenda?.type === 'Color' && fenda.colors?.length === 1 ? [{ cor: fenda.colors[0], valor: meio(c.faixa) }] : [];
  // Preto na lista é a luz apagada, e quem apaga é o dimmer.
}).filter((c) => /^#[0-9a-f]{6}$/i.test(c.cor) && c.cor !== '#000000');

function letraDe(canal) {
  const { lista } = efeitos(canal);
  const faixa = (c, l) => (c.faixa[0] === 0 && c.faixa[1] === 255 ? l : `${l}(${c.faixa[0]}-${c.faixa[1]})`);
  const uteis = lista.filter((c) => c.type !== 'NoFunction');
  const [c] = uteis;
  if (!c) return null;
  if (uteis.length === 1 && (c.type === 'Pan' || c.type === 'Tilt')) return faixa(c, c.type === 'Pan' ? 'p' : 't');
  if (uteis.length === 1 && c.type === 'ColorIntensity') return COR[c.color] ? faixa(c, COR[c.color]) : null;
  const luz = lista.find((x) => x.type === 'Intensity');
  if (!luz) return null;
  const [a, b] = cheio(luz) === luz.faixa[0] ? [luz.faixa[1], luz.faixa[0]] : luz.faixa;
  return b === a ? null : a === 0 && b === 255 ? 'd' : `d(${a}-${b})`;
}

function converterModo(d, modo, { canais, muda }) {
  const nomes = abrirCanais(d, modo);
  const papel = (nome, fundo = 0) => {
    if (nome === null) return { texto: '-' };
    const dono = muda.get(nome);
    if (dono && fundo < 4) {
      const { canal } = canais.get(dono);
      const base = descanso(d, canal, dono).valor;
      const vale = efeitos(canal).lista.find((c) => base >= c.faixa[0] && base <= c.faixa[1]);
      return papel(vale?.switchChannels?.[nome] ?? null, fundo + 1);
    }
    const x = canais.get(nome);
    if (!x) return null;
    const l = letraDe(x.canal);
    if (x.fino) return { texto: x.fino === 1 && l === 'p' ? 'P' : x.fino === 1 && l === 't' ? 'T' : '-' };
    return { texto: l, x };
  };
  const lista = nomes.map((n) => papel(n));
  if (lista.includes(null)) return null;
  const tem = (l) => lista.some((c) => c.texto?.[0] === l);
  const colorido = (tem('r') && tem('g') && tem('b')) || (tem('c') && tem('m') && tem('y'));
  const dimmerInteiro = lista.some((c) => c.texto === 'd');
  let disco;
  const textos = lista.map((c) => {
    // Havendo um dimmer só para o brilho, o obturador que também escurece fica aberto.
    if (c.texto && !(dimmerInteiro && c.texto.startsWith('d('))) return c.texto;
    const { canal, nome } = c.x;
    const lidas = colorido || disco ? [] : cores(d, canal, nome);
    if (lidas.length > 2) { disco = lidas; return 'C'; }
    return descanso(d, canal, nome).texto;
  });
  // Cor pela metade (só vermelho e verde, ou só ciano) não serve para nenhuma cena.
  for (const trio of ['rgb', 'cmy']) if ([...trio].some(tem) && ![...trio].every(tem)) return null;
  if (tem('p') !== tem('t') || (!tem('d') && !tem('w') && !(tem('r') && tem('g') && tem('b')))) return null;
  if (textos.includes(null)) return null;
  let canaisTexto = textos.join('');
  let trechos = 1;
  if (!tem('p')) for (let n = textos.length; n > 1; n -= 1) {
    const cada = textos.length / n;
    if (Number.isInteger(cada) && textos.every((t, i) => t === textos[i % cada])) { trechos = n; canaisTexto = textos.slice(0, cada).join(''); break; }
  }
  if (textos.length > 512 || trechos > 170) return null;
  return { nome: modo.name, canais: canaisTexto, ...(trechos > 1 && { trechos }), ...(disco && { disco }) };
}

const modelos = [];
let semUso = 0;
for (const marca of readdirSync(join(pasta, 'fixtures'), { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name).sort()) {
  for (const arquivo of readdirSync(join(pasta, 'fixtures', marca)).sort()) {
    const d = ler('fixtures', marca, arquivo);
    if (!d.modes || d.categories.some((c) => FORA.includes(c)) || marca === 'generic') continue;
    const i = indice(d);
    const modos = d.modes.map((m) => converterModo(d, m, i)).filter(Boolean);
    if (!modos.length) { semUso += 1; continue; }
    const discos = [...new Set(modos.flatMap((m) => (m.disco ? [JSON.stringify(m.disco)] : [])))];
    const tipo = TIPO.find(([c]) => d.categories.includes(c))?.[1] ?? 'par';
    modelos.push({
      id: `${marca}/${arquivo.replace('.json', '')}`, marca: nomeDaMarca[marca].name, nome: d.name,
      tipo: modos.some((m) => m.canais.includes('p')) ? (tipo === 'scanner' ? tipo : 'moving') : tipo === 'moving' ? 'par' : tipo,
      modos: modos.map(({ disco, ...m }) => (disco ? { ...m, disco: discos.indexOf(JSON.stringify(disco)) } : m)),
      ...(discos.length && { discos: discos.map((x) => JSON.parse(x)) }),
    });
  }
}
const licenca = readFileSync(join(pasta, 'LICENSE'), 'utf8').trim();
const linhas = modelos.map((m) => JSON.stringify(m)).join(',\n');
writeFileSync(new URL('../src/modelos/ofl.json', import.meta.url), `{\n"origem": "Open Fixture Library, https://open-fixture-library.org, commit ${commit}",\n"licenca": ${JSON.stringify(licenca)},\n"modelos": [\n${linhas}\n]\n}\n`);
console.log(`${modelos.length} modelos, ${modelos.reduce((n, m) => n + m.modos.length, 0)} modos. ${semUso} aparelhos sem nenhum modo que o programa saiba usar.`);
