import { tr } from '@/lib/idioma';
import type { Exercicio, PecaBateria } from '@mgb/contratos';

/*
 * Avaliação dos exercícios. Funções puras: recebem os toques (nota MIDI e instante em ms)
 * e devolvem o que mostrar e a nota de 0 a 100. A mesma lógica serve para o MIDI, para o
 * microfone e para os instrumentos da tela.
 */

/**
 * `tela`: veio do instrumento da tela, onde não dá para segurar várias notas com o mouse.
 * `acordeOuvido`: o microfone ouviu com clareza outro acorde (a nota vem -1).
 */
export type Toque = { tipo: 'toque' | 'solta'; nota: number; t: number; tela?: boolean; acordeOuvido?: string };

export interface Estado {
  /** Notas que o aluno deve tocar agora (para acender no tecladinho). */
  alvo: number[];
  /** Notas acertadas no passo atual (acorde montado até agora). */
  acertadas: number[];
  /** Última nota errada, para piscar em laranja. */
  errada: number | null;
  /** Passo atual / total (nota da sequência ou acorde da progressão). */
  passo: number;
  total: number;
  terminou: boolean;
  /** 0 a 100, quando terminou. */
  nota: number;
  /** O primeiro erro de cada passo, em palavras. Passo sem erro fica vazio. */
  tropecos: (string | undefined)[];
  /** Frase curta do que aconteceu, no tom do Tico. */
  retorno: string;
}

const NOMES = [tr('Dó'), tr('Dó#'), tr('Ré'), 'Mi♭', 'Mi', tr('Fá'), tr('Fá#'), tr('Sol'), tr('Lá♭'), tr('Lá'), 'Si♭', 'Si'];
export const nomeNota = (n: number) => NOMES[((n % 12) + 12) % 12]!;
/** As aulas ficam em tons de sustenido: o Ré# do B7 não pode aparecer como Mi♭ no desenho. */
const COM_SUSTENIDO: Record<number, string> = { 3: tr('Ré#'), 8: tr('Sol#'), 10: tr('Lá#') };
export const nomeNaAula = (n: number) => COM_SUSTENIDO[((n % 12) + 12) % 12] ?? nomeNota(n);

/** Erro até aqui não desconta: ninguém ouve. */
export const TOLERANCIA_MS = 40;

/** Distância máxima entre o golpe e o tempo certo. */
const JANELA_GOLPE_MS = 150;

/** Tolerância para considerar notas de um acorde "juntas". */
const JANELA_ACORDE_MS = 150;

/** Nota MIDI de uma corda (1 = a mais fina) numa casa (0 = solta). */
export const notaDaCorda = (afinacao: number[], corda: number, casa: number) => afinacao[afinacao.length - corda]! + casa;

/** Notas que soam numa forma de acorde, da corda mais grossa para a mais fina. */
export const notasDaForma = (afinacao: number[], casas: (number | null)[]) =>
  casas.flatMap((casa, i) => (casa === null ? [] : [afinacao[i]! + casa]));

/** Passos de notas ou de acordes: cada passo é um conjunto de notas que precisam soar juntas. */
function passosDe(ex: Exercicio): number[][] {
  switch (ex.tipo) {
    case 'notas': return ex.notas.map((n) => [n]);
    case 'acorde': return [ex.notas];
    case 'progressao': return ex.acordes.map((a) => a.notas);
    case 'cordas': return ex.notas.map((n) => [notaDaCorda(ex.afinacao, n.corda, n.casa)]);
    case 'cifras': return ex.acordes.map((a) => notasDaForma(ex.afinacao, a.casas));
    default: return [];
  }
}

/**
 * Notas, acordes e progressões. Erro = nota fora do passo atual.
 * Num acorde, as notas certas precisam chegar dentro de 150 ms umas das outras;
 * se chegarem espalhadas, o passo conta, mas com desconto. No teclado, a tecla que segue presa vale no acorde seguinte.
 */
export function avaliarSequencia(ex: Exercicio, toques: Toque[], nome = nomeNota): Estado {
  const passos = passosDe(ex);
  let passo = 0;
  let erros = 0;
  let espalhados = 0;
  const tropecos: (string | undefined)[] = [];
  let errada: number | null = null;
  let retorno = '';
  const presas = new Map<number, number>(); // nota → instante em que foi tocada
  const mantidas = new Set<number>(); // presas desde o acorde anterior: não precisam chegar junto com as novas
  let peloTeclado = false; // passo montado no tecladinho da tela: não exige notas juntas

  for (const tq of toques) {
    if (passo >= passos.length) break;
    if (tq.tipo === 'solta') { if (!tq.tela) { presas.delete(tq.nota); mantidas.delete(tq.nota); } continue; }
    const alvo = passos[passo]!;
    if (tq.acordeOuvido) {
      erros++;
      tropecos[passo] ??= `soou ${tq.acordeOuvido}`;
      errada = null;
      retorno = tr('Soou {0}. Confira os dedos e toque de novo.', tq.acordeOuvido);
      continue;
    }
    if (!alvo.includes(tq.nota)) {
      erros++;
      tropecos[passo] ??= `tocou ${nome(tq.nota)}`;
      errada = tq.nota;
      const outraOitava = alvo.length === 1 && (tq.nota - alvo[0]!) % 12 === 0;
      retorno = outraOitava ? tr('É {0}, mas em outra oitava. Confira a corda.', nome(tq.nota)) : tr('Essa foi {0}. Procure {1}.', nome(tq.nota), alvo.map(nome).join(', '));
      continue;
    }
    errada = null;
    presas.set(tq.nota, tq.t);
    mantidas.delete(tq.nota);
    if (tq.tela) peloTeclado = true;
    const tempos = alvo.map((n) => presas.get(n));
    if (tempos.every((x) => x !== undefined)) {
      const novas = alvo.filter((n) => !mantidas.has(n)).map((n) => presas.get(n)!);
      const espalhou = !peloTeclado && Math.max(...novas) - Math.min(...novas) > JANELA_ACORDE_MS;
      if (espalhou) { espalhados++; tropecos[passo] ??= tr('notas separadas'); }
      retorno = espalhou ? tr('Certo, mas as notas chegaram separadas. Aperte junto.') : tr('Isso!');
      passo++;
      if (ex.tipo === 'progressao' && !peloTeclado) for (const n of presas.keys()) mantidas.add(n);
      else { presas.clear(); mantidas.clear(); }
      peloTeclado = false;
    } else {
      retorno = alvo.length > 1 ? tr('Agora as outras notas do acorde.') : retorno;
    }
  }

  const terminou = passo >= passos.length;
  const atual = passos[Math.min(passo, passos.length - 1)] ?? [];
  const nota = terminou ? Math.max(0, Math.round(100 * passos.length / (passos.length + erros) - espalhados * 8)) : 0;
  return {
    alvo: terminou ? [] : atual,
    acertadas: terminou ? [] : atual.filter((n) => presas.has(n)),
    errada, passo, total: passos.length, terminou, nota, retorno, tropecos,
  };
}

/** Resultado do exercício de ritmo: média do erro em ms e tendência (adiantar ou atrasar). */
export interface Ritmo { nota: number; erroMedioMs: number; tendenciaMs: number; acertos: number; retorno: string; desvios: (number | null)[] }

/**
 * Ritmo: compara cada toque com a batida mais perto. Batidas sem toque contam como erro de meio tempo.
 * Até 40 ms de erro médio vale 100; cada 4 ms a mais tira 1 ponto.
 */
export function avaliarRitmo(bpm: number, batidas: number, inicio: number, toques: Toque[], nota: number): Ritmo {
  const intervalo = 60_000 / bpm;
  const batidasEm = Array.from({ length: batidas }, (_, i) => inicio + i * intervalo);
  const usados = toques.filter((t) => t.tipo === 'toque' && t.nota === nota).map((t) => t.t);
  const erros: number[] = [];
  const sinais: number[] = [];
  let acertos = 0;
  const desvios: (number | null)[] = [];
  for (const b of batidasEm) {
    let melhor: number | null = null;
    for (const t of usados) if (Math.abs(t - b) < intervalo / 2 && (melhor === null || Math.abs(t - b) < Math.abs(melhor - b))) melhor = t;
    desvios.push(melhor === null ? null : melhor - b);
    if (melhor === null) erros.push(intervalo / 2);
    else { erros.push(melhor - b); sinais.push(melhor - b); acertos++; }
  }
  const erroMedioMs = Math.round(erros.reduce((s, e) => s + Math.abs(e), 0) / erros.length);
  const tendenciaMs = Math.round(sinais.reduce((s, e) => s + e, 0) / Math.max(1, sinais.length));
  const pontos = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, erroMedioMs - 40) / 4)));
  const retorno = acertos < batidas / 2 ? tr('Faltaram batidas. Toque em todo clique, mesmo errando.')
    : erroMedioMs <= 40 ? tr('Cravado no tempo. Pode tocar com a banda.')
      : tendenciaMs < -25 ? tr('Você adiantou {0} ms em média. Respira e espera o clique.', -tendenciaMs)
        : tendenciaMs > 25 ? tr('Você atrasou {0} ms em média. Antecipe um tiquinho.', tendenciaMs)
          : tr('Erro médio de {0} ms. Está perto, mais uma vez.', erroMedioMs);
  return { nota: pontos, erroMedioMs, tendenciaMs, acertos, retorno, desvios };
}

export interface Golpe { tempo: number; peca?: PecaBateria }
export interface Batido { t: number; peca?: PecaBateria }
export interface Golpes { nota: number; acertos: number; sobras: number; desvioMs: number; retorno: string; desvios: (number | null)[] }

const DA_PECA: Record<PecaBateria, string> = { bumbo: tr('do bumbo'), caixa: tr('da caixa'), chimbal: tr('do chimbal'), prato: tr('do prato') };

const A_PECA: Record<PecaBateria, string> = { bumbo: 'O bumbo', caixa: 'A caixa', chimbal: 'O chimbal', prato: 'O prato' };

/** A nota geral passa no máximo isto da parte mais fraca: quem errou mais da metade de uma peça não chega a 70. */
const FOLGA_DA_PARTE_FRACA = 20;

/** Cai no "i" ou no "a" de um tempo contado "um i e a". Terços de tempo (6/8) não entram. */
const semicolcheia = (tempo: number) => Number.isInteger(tempo * 4) && !Number.isInteger(tempo * 2);

/**
 * As partes que a nota geral não pode esconder: as semicolcheias e cada peça da bateria. O chimbal tem tantos golpes
 * que, só pela média, uma levada sem nenhum bumbo passaria. Parte de um golpe só fica de fora: perder um não reprova.
 */
function parteMaisFraca(golpes: Golpe[], desvio: Map<number, number>, sobraram: Batido[]) {
  const pecas = [...new Set(golpes.map((g) => g.peca))];
  const partes = [
    { peca: undefined, indices: golpes.flatMap((g, i) => (semicolcheia(g.tempo) ? [i] : [])), sobras: 0 },
    ...(pecas.length > 1 ? pecas : []).map((peca) => ({
      peca, indices: golpes.flatMap((g, i) => (g.peca === peca ? [i] : [])), sobras: sobraram.filter((x) => x.peca === peca).length,
    })),
  ].filter((p) => p.indices.length > 1).map((p) => {
    const pontos = p.indices.reduce((s, i) => s + (desvio.has(i) ? pontosDoDesvio(desvio.get(i)!) : 0), 0) - p.sobras * 50;
    return { peca: p.peca, faltou: p.indices.some((i) => !desvio.has(i)), nota: Math.max(0, pontos / p.indices.length) };
  });
  return partes.sort((a, b) => a.nota - b.nota)[0];
}

/**
 * Batida (mão direita) e levada (bateria): cada golpe casa com um só toque, da mesma peça, a até 150 ms.
 * Até 40 ms de erro vale 100; depois, cada 2 ms tira 1 ponto. Golpe que faltou vale 0 e toque a mais desconta.
 * A parte mais fraca segura a nota geral (veja `parteMaisFraca`).
 * `microfone`: o som chega com atraso do aparelho; o atraso constante (até 120 ms) é descontado.
 */
export function avaliarGolpes(bpm: number, golpes: Golpe[], inicio: number, toques: Batido[], microfone = false): Golpes {
  const { desvio, sobraram } = casarGolpes(bpm, golpes, inicio, toques, microfone);
  const sobras = sobraram.length;
  const desvios = [...desvio.values()];
  const pontos = desvios.reduce((s, d) => s + pontosDoDesvio(d), 0) - sobras * 50;
  const media = Math.max(0, Math.round(pontos / golpes.length));
  const fraca = parteMaisFraca(golpes, desvio, sobraram);
  const nota = fraca ? Math.min(media, Math.round(fraca.nota + FOLGA_DA_PARTE_FRACA)) : media;

  const desvioMs = Math.round(desvios.reduce((s, d) => s + d, 0) / Math.max(1, desvios.length));
  const faltou = golpes.filter((_, i) => !desvio.has(i));
  const pecas = faltou.flatMap((g) => (g.peca ? [g.peca] : []));
  const maisFaltou = [...new Set(pecas)].sort((a, b) => pecas.filter((p) => p === b).length - pecas.filter((p) => p === a).length)[0];
  const retorno = desvios.length === 0 ? tr('Não ouvi nenhum golpe no tempo. Espere a contagem e toque junto.')
    : fraca && nota < media ? (!fraca.peca ? tr('Os golpes entre as colcheias não encaixaram. Conte "um i e a" e ache o lugar de cada um, devagar.')
      : fraca.faltou ? tr('Faltou golpe {0}. Treine essa peça sozinha e depois junte.', DA_PECA[fraca.peca])
        : tr('{0} ainda não está firme. Treine essa peça sozinha e depois junte.', A_PECA[fraca.peca]))
    : faltou.length > 0 && maisFaltou ? tr('Faltou golpe {0}. Treine essa peça sozinha e depois junte.', DA_PECA[maisFaltou])
      : faltou.length > 0 ? tr('Faltaram {0} de {1} golpes. Toque todos, mesmo errando.', faltou.length, golpes.length)
        : sobras > golpes.length / 4 ? tr('Você tocou golpes a mais. Menos é mais: só o que está na grade.')
          : desvioMs < -25 ? tr('Você adiantou {0} ms em média. Respira e espera o tempo.', -desvioMs)
            : desvioMs > 25 ? tr('Você atrasou {0} ms em média. Antecipe um tiquinho.', desvioMs)
              : nota >= 90 ? tr('Cravado no tempo. Pode tocar com a banda.') : tr('Uns golpes saíram tortos. Mais uma vez, contando em voz alta.');
  return { nota, acertos: desvios.length, sobras, desvioMs, retorno, desvios: golpes.map((_, i) => desvio.get(i) ?? null) };
}

/** Casa cada golpe com um toque. `desvio` traz, por índice do golpe, os ms de erro já sem o atraso do microfone. */
function casarGolpes(bpm: number, golpes: Golpe[], inicio: number, toques: Batido[], microfone: boolean) {
  const intervalo = 60_000 / bpm;
  const alvos = golpes.map((g) => ({ t: inicio + g.tempo * intervalo, peca: g.peca }));
  const livres = toques.filter((x) => x.t >= inicio - JANELA_GOLPE_MS);
  // Pares do mais perto para o mais longe: um toque nunca serve para dois golpes.
  const pares = alvos.flatMap((a, i) => livres.flatMap((x, j) => (
    a.peca === x.peca && Math.abs(x.t - a.t) <= JANELA_GOLPE_MS ? [{ i, j, d: x.t - a.t }] : [])))
    .sort((x, y) => Math.abs(x.d) - Math.abs(y.d));
  const doGolpe = new Map<number, number>();
  const usados = new Set<number>();
  for (const p of pares) if (!doGolpe.has(p.i) && !usados.has(p.j)) { doGolpe.set(p.i, p.d); usados.add(p.j); }

  const brutos = [...doGolpe.values()].sort((a, b) => a - b);
  const mediana = brutos.length ? (brutos[Math.floor((brutos.length - 1) / 2)]! + brutos[Math.floor(brutos.length / 2)]!) / 2 : 0;
  const atraso = microfone ? Math.max(0, Math.min(120, mediana)) : 0;
  return { desvio: new Map([...doGolpe].map(([i, d]) => [i, d - atraso])), sobraram: livres.filter((_, j) => !usados.has(j)) };
}
export const pontosDoDesvio = (d: number) => 100 - Math.max(0, Math.abs(d) - TOLERANCIA_MS) / 2;

/**
 * A música inteira: nota por parte e geral. Toque a mais não desconta, porque cada um preenche do seu jeito;
 * parte em que a pessoa não tocou nada fica fora da conta (pode ser só voz). Na bateria, a peça mais fraca segura a nota.
 */
export function avaliarMusica(bpm: number, golpes: Golpe[], partes: { nome: string; tempo: number }[], inicio: number, toques: Batido[],
  microfone = false, parouNoMeio = false): { nota: number; retorno: string; porParte: { nome: string; nota: number | null }[]; desvios: (number | null)[] } {
  const { desvio } = casarGolpes(bpm, golpes, inicio, toques, microfone);
  const doTempo = (tempo: number) => partes.findLastIndex((p) => p.tempo <= tempo + 0.01);
  const tocadas = new Set(toques.map((x) => doTempo((x.t - inicio + JANELA_GOLPE_MS) / (60_000 / bpm))));
  /** A peça mais fraca segura a nota destes golpes; `peca` diz qual foi. Virada não desconta, então as sobras não entram. */
  const segurarNota = (indices: number[], media: number): { nota: number; peca?: PecaBateria } => {
    const deles = new Map(indices.flatMap((i, k) => (desvio.has(i) ? [[k, desvio.get(i)!] as const] : [])));
    const fraca = parteMaisFraca(indices.map((i) => golpes[i]!), deles, []);
    const teto = fraca ? Math.round(fraca.nota + FOLGA_DA_PARTE_FRACA) : 100;
    return teto < media ? { nota: teto, peca: fraca!.peca } : { nota: media };
  };
  const dados = partes.map((p, k) => {
    const indices = golpes.flatMap((g, i) => (doTempo(g.tempo) === k ? [i] : []));
    const erros = indices.flatMap((i) => (desvio.has(i) ? [desvio.get(i)!] : []));
    const pontos = erros.reduce((s, d) => s + pontosDoDesvio(d), 0);
    const conta = tocadas.has(k) && indices.length > 0;
    return { nome: p.nome, pontos, total: conta ? indices.length : 0, faltou: indices.length - erros.length,
      desvioMs: Math.round(erros.reduce((s, d) => s + d, 0) / Math.max(1, erros.length)),
      ...(conta ? segurarNota(indices, Math.round(pontos / indices.length)) : { nota: null }) };
  });
  const total = dados.reduce((s, d) => s + d.total, 0);
  const contam = golpes.flatMap((g, i) => (dados[doTempo(g.tempo)]?.total ? [i] : []));
  const nota = total ? segurarNota(contam, Math.round(dados.reduce((s, d) => s + (d.total ? d.pontos : 0), 0) / total)).nota : 0;
  const fraca = dados.filter((d) => d.nota !== null).sort((a, b) => a.nota! - b.nota!)[0];
  const retorno = !fraca ? tr('Não ouvi você tocar. Espere a contagem e siga o mapa.')
    : fraca.nota! >= 90 ? (parouNoMeio ? tr('Até aqui, no tempo. Agora passe a música até o fim.') : tr('Do começo ao fim no tempo. Essa pode ir para o culto.'))
      : tr('A parte mais fraca foi {0}: {1}. Treine esse pedaço sozinho.', fraca.nome, fraca.peca ? tr('o golpe {0} não saiu firme', DA_PECA[fraca.peca]) : fraca.faltou > fraca.total / 3 ? tr('faltaram golpes')
        : fraca.desvioMs < -25 ? tr('você adiantou') : fraca.desvioMs > 25 ? tr('você atrasou') : tr('o tempo balançou'));
  return { nota, retorno, porParte: dados.map(({ nome, nota: n }) => ({ nome, nota: n })), desvios: golpes.map((_, i) => desvio.get(i) ?? null) };
}

/**
 * Acordes no tempo (teclado). Cada acorde vale as notas certas que chegaram a até 200 ms da hora, em qualquer
 * oitava ou inversão; nota estranha e atraso acima de 40 ms descontam. Toque sem `nota` (tela) vale o acorde inteiro.
 * A tecla que se repete pode ficar presa, desde que alguma nota do acorde seja tocada na hora. `solta` marca a tecla que subiu.
 */
export function avaliarAcompanhamento(bpm: number, acordes: { nome: string; notas: number[]; tempo: number }[], inicio: number,
  eventos: { t: number; nota?: number; solta?: boolean }[]): { nota: number; retorno: string; porAcorde: { desvio: number | null; problema?: string }[] } {
  const classe = (n: number) => ((n % 12) + 12) % 12;
  const toques = eventos.filter((x) => !x.solta);
  const horas = acordes.map((a) => inicio + a.tempo * (60_000 / bpm));
  const porAcorde = acordes.map(() => [] as { d: number; nota?: number }[]);
  let sobras = 0;
  for (const x of toques) {
    const i = horas.reduce((m, h, k) => (Math.abs(x.t - h) < Math.abs(x.t - horas[m]!) ? k : m), 0);
    if (Math.abs(x.t - horas[i]!) <= 200) porAcorde[i]!.push({ d: x.t - horas[i]!, nota: x.nota });
    else sobras++;
  }
  /** Notas que já estavam apertadas quando chegou a hora do acorde. */
  const presas = horas.map((h) => {
    const embaixo = new Set<number>();
    for (const x of eventos) {
      if (x.nota === undefined || x.t >= h) continue;
      if (x.solta) embaixo.delete(x.nota); else embaixo.add(x.nota);
    }
    return [...embaixo].map(classe);
  });
  /** Quantas notas pedidas soaram: as tocadas na hora e, se houve alguma, as que ficaram presas. */
  const soaram = acordes.map((a, i) => {
    const pedidas = new Set(a.notas.map(classe));
    if (porAcorde[i]!.some((x) => x.nota === undefined)) return pedidas.size;
    const novas = porAcorde[i]!.map((x) => classe(x.nota!)).filter((n) => pedidas.has(n));
    return novas.length ? new Set([...novas, ...presas[i]!.filter((n) => pedidas.has(n))]).size : 0;
  });
  const desvios: number[] = [];
  const mapa: { desvio: number | null; problema?: string }[] = [];
  const pontos = acordes.map((a, i) => {
    const pedidas = new Set(a.notas.map(classe));
    const certos = porAcorde[i]!.filter((x) => x.nota === undefined || pedidas.has(classe(x.nota)));
    if (certos.length === 0) { mapa.push(porAcorde[i]!.length ? { desvio: porAcorde[i]![0]!.d, problema: tr('outras notas') } : { desvio: null }); return 0; }
    const tocadas = soaram[i]!;
    const ordenados = certos.map((x) => x.d).sort((p, q) => p - q);
    const desvio = ordenados[Math.floor((ordenados.length - 1) / 2)]!;
    desvios.push(desvio);
    const erradas = porAcorde[i]!.length - certos.length;
    mapa.push({ desvio, ...(tocadas < pedidas.size ? { problema: 'nota a menos' } : erradas ? { problema: 'nota a mais' } : {}) });
    return Math.max(0, (100 * tocadas) / pedidas.size - erradas * 20 - Math.max(0, Math.abs(desvio) - 40) / 2);
  });
  const nota = Math.max(0, Math.round((pontos.reduce((s, p) => s + p, 0) - sobras * 10) / acordes.length));
  const media = Math.round(desvios.reduce((s, d) => s + d, 0) / Math.max(1, desvios.length));
  // Falta de nota pesa mais do que atraso: abaixo de 70% das notas, o recado é sobre o acorde.
  const pior = acordes.findIndex((a, i) => soaram[i]! < new Set(a.notas.map(classe)).size);
  const retorno = toques.length === 0 ? tr('Não ouvi nenhum acorde. Espere a contagem e toque junto com o clique.')
    : pior >= 0 ? tr('Faltou nota no {0}. Treine essa troca devagar, sem o tempo.', acordes[pior]!.nome)
      : media < -25 ? tr('Você adiantou {0} ms em média. Respira e espera o tempo.', -media)
        : media > 25 ? tr('Você atrasou {0} ms em média. Prepare a mão antes da troca.', media)
          : nota >= 90 ? tr('Trocas certas e no tempo. Pode acompanhar a banda.') : tr('As trocas saíram, mas com toques a mais. Toque só na hora do acorde.');
  return { nota, retorno, porAcorde: mapa };
}

/** Distância em cents entre a frequência cantada e a nota alvo, ignorando a oitava. */
export function centsDaNota(frequencia: number, alvoMidi: number): number {
  const midi = 69 + 12 * Math.log2(frequencia / 440);
  let d = (midi - alvoMidi) * 100;
  d = ((d % 1200) + 1200) % 1200;
  return d > 600 ? d - 1200 : d;
}

/**
 * Canto: fatia do tempo cantado dentro da tolerância, por nota.
 * `melodia` (segunda voz): distância em cents da melodia até cada alvo, para reconhecer quem foi atrás dela.
 */
export function avaliarCanto(amostrasPorNota: number[][], tolerancia: number, melodia?: number[]): { nota: number; retorno: string; porNota: number[]; centsPorNota: (number | null)[] } {
  const porNota = amostrasPorNota.map((cents) => {
    if (cents.length === 0) return 0;
    return Math.round(100 * cents.filter((c) => Math.abs(c) <= tolerancia).length / cents.length);
  });
  const nota = Math.round(porNota.reduce((s, n) => s + n, 0) / Math.max(1, porNota.length));
  const todas = amostrasPorNota.flat();
  const media = todas.length ? todas.reduce((s, c) => s + c, 0) / todas.length : 0;
  const naMelodia = melodia ? amostrasPorNota.flatMap((cents, i) => cents.filter((c) => Math.abs(c - melodia[i]!) <= tolerancia)).length : 0;
  const retorno = todas.length === 0 ? tr('Não ouvi nada. Confira se o microfone está liberado e cante mais perto.')
    : nota >= 85 ? tr('Afinadíssimo. Sério, não tenho do que reclamar.')
      : naMelodia > todas.length / 3 ? tr('Você foi atrás da melodia. Use fone, cante a sua nota mais forte por dentro e segure.')
      : media > 25 ? tr('Ficou um pouco acima (sustenido). Relaxe a garganta e desça de leve.')
        : media < -25 ? tr('Ficou um pouco abaixo (bemol). Apoie mais o ar e suba de leve.')
          : tr('A nota balançou. Segure firme, com ar constante.');
  const centsPorNota = amostrasPorNota.map((c) => (c.length ? c.reduce((s, x) => s + x, 0) / c.length : null));
  return { nota, retorno, porNota, centsPorNota };
}

/** Nota mais curta que isto é passagem ou engano do microfone, e não conta. */
const NOTA_MINIMA_MS = 150;
/** Sem leitura por mais que isto, a nota acabou. */
const PAUSA_MS = 120;
/** Longe assim (em semitons) da média da nota, já é outra nota. O vibrato comum fica dentro. */
const MUDOU_DE_NOTA = 0.7;

interface NotaCantada { inicio: number; dura: number; midi: number }

/** Junta as leituras do microfone em notas seguradas. A altura é a média, então o vibrato se anula. */
function notasSeguradas(leituras: { t: number; hz: number }[]): NotaCantada[] {
  const notas: (NotaCantada & { n: number; fim: number })[] = [];
  for (const { t, hz } of leituras) {
    const midi = 69 + 12 * Math.log2(hz / 440);
    const atual = notas.at(-1);
    const salto = atual ? midi - atual.midi : 0;
    const semOitava = salto - 12 * Math.round(salto / 12); // o microfone às vezes erra a oitava
    if (atual && t - atual.fim <= PAUSA_MS && Math.abs(semOitava) <= MUDOU_DE_NOTA) {
      atual.n++;
      atual.midi += semOitava / atual.n;
      atual.fim = t;
      atual.dura = t - atual.inicio;
    } else notas.push({ inicio: t, fim: t, dura: 0, midi, n: 1 });
  }
  return notas.filter((x) => x.dura >= NOTA_MINIMA_MS);
}

/**
 * A música inteira no canto: cada nota segurada vale pela distância até a nota mais próxima da escala, com peso pela duração.
 * Até 20 cents é afinado; a 50 cents já não vale nada. Parte sem canto fica fora da conta.
 * Não confere a melodia: nota errada, mas do tom, passa.
 */
export function avaliarCantoMusica(bpm: number, partes: { nome: string; tempo: number }[], escala: number[], inicio: number,
  leituras: { t: number; hz: number }[], parouNoMeio = false): { nota: number; retorno: string; porParte: { nome: string; nota: number | null }[] } {
  const dados = partes.map((p) => ({ nome: p.nome, pontos: 0, dura: 0, desvio: 0 }));
  for (const n of notasSeguradas(leituras.filter((l) => l.t >= inicio))) {
    const cents = escala.map((e) => centsDaNota(440 * 2 ** ((n.midi - 69) / 12), e)).reduce((m, c) => (Math.abs(c) < Math.abs(m) ? c : m));
    const doMeio = (n.inicio + n.dura / 2 - inicio) / (60_000 / bpm);
    const parte = dados[partes.findLastIndex((p) => p.tempo <= doMeio)]!;
    parte.dura += n.dura;
    parte.desvio += cents * n.dura;
    parte.pontos += Math.min(100, Math.max(0, ((50 - Math.abs(cents)) / 30) * 100)) * n.dura;
  }
  const dura = dados.reduce((s, d) => s + d.dura, 0);
  const nota = dura ? Math.round(dados.reduce((s, d) => s + d.pontos, 0) / dura) : 0;
  const cantadas = dados.filter((d) => d.dura > 0).sort((a, b) => a.pontos / a.dura - b.pontos / b.dura);
  const fraca = cantadas[0];
  const media = fraca ? fraca.desvio / fraca.dura : 0;
  const retorno = !fraca ? tr('Não ouvi você cantar. Confira se o microfone está liberado e cante mais perto.')
    : fraca.pontos / fraca.dura >= 85 ? (parouNoMeio ? tr('Até aqui, dentro do tom. Agora cante até o fim.') : tr('Do começo ao fim dentro do tom. Agora é cantar com a banda.'))
      : tr('A parte mais fraca foi {0}: {1}. Cante esse pedaço sozinho, ouvindo o tom antes.', fraca.nome, Math.abs(media) > 50 || Math.abs(media) < 12 ? tr('algumas notas saíram do tom')
        : media > 0 ? tr('a voz ficou um pouco acima') : tr('a voz ficou um pouco abaixo'));
  return { nota, retorno, porParte: dados.map((d) => ({ nome: d.nome, nota: d.dura ? Math.round(d.pontos / d.dura) : null })) };
}
