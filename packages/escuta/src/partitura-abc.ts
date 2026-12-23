import type { Clave, CompassoEscrito, Figura, NotaNaPauta, Partitura } from './partitura.js';

/** A partitura na notação ABC, que o abcjs desenha. */

const LETRAS = 'CDEFGAB';
const ORDEM_DOS_SUSTENIDOS = [3, 0, 4, 1, 5, 2, 6];
const CLAVE: Record<Clave, string> = { sol: 'treble', sol8: 'treble-8', fa: 'bass', fa8: 'bass-8', bateria: 'perc' };
const TONS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];

/** O sinal de cada letra na armadura. */
export const sinaisDaArmadura = (armadura: number): number[] => {
  const sinais = new Array<number>(7).fill(0);
  for (let i = 0; i < Math.abs(armadura); i += 1) sinais[armadura > 0 ? ORDEM_DOS_SUSTENIDOS[i]! : ORDEM_DOS_SUSTENIDOS[6 - i]!] = Math.sign(armadura);
  return sinais;
};

/** Diz se a nota precisa de sinal, e lembra dele até o fim do compasso. */
export function lerSinais(armadura: number): (n: NotaNaPauta, ligada: boolean) => boolean {
  const daArmadura = sinaisDaArmadura(armadura);
  const agora = new Map<string, number>();
  return (n, ligada) => {
    const chave = `${n.letra}/${n.oitava}`;
    const antes = agora.get(chave) ?? daArmadura[n.letra]!;
    if (ligada) return false;
    agora.set(chave, n.altera);
    return antes !== n.altera;
  };
}

/** `sobe`: na clave de oitava, a nota é escrita uma oitava acima da que soa. */
function altura(n: NotaNaPauta, comSinal: boolean, sobe: number): string {
  const oitava = n.oitava + sobe;
  const letra = LETRAS[n.letra]!;
  const nome = oitava >= 5 ? letra.toLowerCase() + "'".repeat(oitava - 5) : letra + ','.repeat(4 - oitava);
  return (comSinal ? (n.altera > 0 ? '^' : n.altera < 0 ? '_' : '=') : '') + nome;
}

/** Ligada à figura de antes: não se toca de novo. */
export const vemDeAntes = (n: NotaNaPauta, antes: Figura | null | undefined) => !!antes?.notas.some((x) => x.midi === n.midi && x.liga);
const limpo = (t: string) => t.replace(/["\\\r\n%]/g, ' ').trim();
const duracao = (d: number) => (d === 1 ? '' : String(d));

function umCompasso(c: CompassoEscrito, pauta: number, clave: Clave, armadura: number, antes: Figura | null): { abc: string; ultima: Figura | null } {
  const sinal = lerSinais(clave === 'bateria' ? 0 : armadura);
  const sobe = clave === 'sol8' || clave === 'fa8' ? 1 : 0;
  const acordes = pauta === 0 ? [...c.acordes] : [];
  let abc = '';
  let anterior = antes;
  const figuras = c.pautas[pauta]!;
  figuras.forEach((f, i) => {
    // Espaço separa os grupos de colcheias: um por tempo.
    if (i && (f.em % 12 === 0 || f.dura >= 12 || figuras[i - 1]!.dura >= 12)) abc += ' ';
    if (f.tercina && !(figuras[i - 1]?.tercina && Math.floor(figuras[i - 1]!.em / 12) === Math.floor(f.em / 12))) {
      const grupo = figuras.filter((x) => x.tercina && Math.floor(x.em / 12) === Math.floor(f.em / 12)).length;
      abc += `(3:2:${grupo}`;
    }
    while (acordes[0] && acordes[0].em <= f.em) abc += `"^${limpo(acordes.shift()!.nome)}"`;
    const d = duracao(f.tercina ? f.dura / 2 : f.dura / 3);
    if (!f.notas.length) { abc += `z${d}`; anterior = f; return; }
    const vem = (n: NotaNaPauta) => vemDeAntes(n, anterior);
    const escritas = f.notas.map((n) => {
      // Na bateria, chimbal e pratos têm cabeça em x.
      const x = clave === 'bateria' && n.altera ? '!style=x!' : '';
      return `${x}${altura(clave === 'bateria' ? { ...n, altera: 0 } : n, clave !== 'bateria' && sinal(n, vem(n)), sobe)}`;
    });
    const liga = f.notas[0]!.liga ? '-' : '';
    abc += f.notas.length === 1 ? `${escritas[0]}${d}${liga}` : `[${escritas.join('')}]${d}${liga}`;
    anterior = f;
  });
  return { abc, ultima: anterior };
}

/** `porLinha`: quantos compassos em cada linha. A tela estreita pede menos. */
export function partituraEmAbc(p: Partitura, { titulo, porLinha }: { titulo?: string; porLinha: number }): string {
  const duas = p.claves.length > 1;
  const linhas = [
    'X:1', ...(titulo ? [`T:${limpo(titulo)}`] : []), `M:${p.tempos}/4`, 'L:1/16', `Q:1/4=${Math.round(p.bpm)}`,
    ...(duas ? ['%%score {1 | 2}'] : []),
    `K:${TONS[p.armadura + 7]!}${duas ? '' : ` clef=${CLAVE[p.claves[0]!]}`}`,
    ...(duas ? p.claves.map((c, i) => `V:${i + 1} clef=${CLAVE[c]}`) : []),
  ];
  const ultima: (Figura | null)[] = p.claves.map(() => null);
  // Uma parte nova começa linha nova: é assim que a banda se acha na folha.
  const grupos: CompassoEscrito[][] = [];
  for (const c of p.compassos) {
    const g = grupos.at(-1);
    if (g && g.length < porLinha && !c.parte) g.push(c);
    else grupos.push([c]);
  }
  grupos.forEach((g, l) => p.claves.forEach((clave, i) => {
    const partes = g.map((c, j) => {
      const { abc, ultima: u } = umCompasso(c, i, clave, p.armadura, ultima[i]!);
      ultima[i] = u;
      return `${c.parte && i === 0 && j === 0 ? `"^${limpo(c.parte).toUpperCase()}"` : ''}${abc}`;
    });
    linhas.push(`${duas ? `[V:${i + 1}] ` : ''}${partes.join(' | ')} ${l === grupos.length - 1 ? '|]' : '|'}`);
  }));
  return linhas.join('\n');
}

/** Corda e casa de cada nota tocada, na ordem em que a partitura as mostra: da mais grave para a mais aguda em cada figura. */
export function numerosDaTablatura(p: Partitura): ({ corda: number; casa: number } | null)[] {
  let antes: Figura | null = null;
  return p.compassos.flatMap((c) => c.pautas[0]!.flatMap((f) => {
    const tocadas = f.notas.filter((n) => !vemDeAntes(n, antes)).map((n) => n.braco ?? null);
    antes = f;
    return tocadas;
  }));
}
