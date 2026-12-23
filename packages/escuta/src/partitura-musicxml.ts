import { lerSinais, vemDeAntes } from './partitura-abc.js';
import { type Clave, type Figura, type NotaNaPauta, type Partitura, SEMINIMA } from './partitura.js';

/** A partitura em MusicXML, que MuseScore, Finale e Sibelius abrem para corrigir. */

const NOMES = 'CDEFGAB';
const FIGURA: Record<number, [tipo: string, ponto: boolean]> = {
  48: ['whole', false], 36: ['half', true], 24: ['half', false], 18: ['quarter', true], 12: ['quarter', false], 9: ['eighth', true], 6: ['eighth', false], 3: ['16th', false],
};
const DE_TERCINA: Record<number, string> = { 4: 'eighth', 8: 'quarter' };
const CLAVE: Record<Clave, string> = {
  sol: '<sign>G</sign><line>2</line>', sol8: '<sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change>',
  fa: '<sign>F</sign><line>4</line>', fa8: '<sign>F</sign><line>4</line><clef-octave-change>-1</clef-octave-change>', bateria: '<sign>percussion</sign>',
};
const seguro = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const texto = (t: string) => `<direction placement="above"><direction-type><words font-weight="bold">${seguro(t)}</words></direction-type></direction>`;

function umaNota(f: Figura, n: NotaNaPauta | null, noAcorde: boolean, vem: boolean, comSinal: boolean, clave: Clave, pauta: number, ponta: 'start' | 'stop' | null): string {
  const [tipo, ponto] = f.tercina ? [DE_TERCINA[f.dura] ?? 'quarter', false] : FIGURA[f.dura]!;
  const bateria = clave === 'bateria';
  const som = !n ? '<rest/>'
    : bateria ? `<unpitched><display-step>${NOMES[n.letra]}</display-step><display-octave>${n.oitava}</display-octave></unpitched>`
      : `<pitch><step>${NOMES[n.letra]}</step>${n.altera ? `<alter>${n.altera}</alter>` : ''}<octave>${n.oitava}</octave></pitch>`;
  const ligas = n ? [vem ? 'stop' : '', n.liga ? 'start' : ''].filter(Boolean) : [];
  const notacoes = [...ligas.map((t) => `<tied type="${t}"/>`), ...(ponta && !noAcorde ? [`<tuplet type="${ponta}"/>`] : []),
    ...(n?.braco && !vem ? [`<technical><string>${n.braco.corda}</string><fret>${n.braco.casa}</fret></technical>`] : [])].join('');
  return `<note>${noAcorde ? '<chord/>' : ''}${som}<duration>${f.dura}</duration>${ligas.map((t) => `<tie type="${t}"/>`).join('')}<voice>${pauta + 1}</voice><type>${tipo}</type>${ponto ? '<dot/>' : ''}`
    + `${n && comSinal && !bateria ? `<accidental>${n.altera > 0 ? 'sharp' : n.altera < 0 ? 'flat' : 'natural'}</accidental>` : ''}`
    + `${f.tercina ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : ''}`
    + `${bateria && n?.altera ? '<notehead>x</notehead>' : ''}<staff>${pauta + 1}</staff>${notacoes ? `<notations>${notacoes}</notations>` : ''}</note>`;
}

export function partituraEmMusicXml(p: Partitura, { titulo, instrumento }: { titulo: string; instrumento: string }): string {
  const ultima: (Figura | null)[] = p.claves.map(() => null);
  const compassos = p.compassos.map((c, i) => {
    const atributos = i ? '' : `<attributes><divisions>${SEMINIMA}</divisions><key><fifths>${p.armadura}</fifths></key><time><beats>${p.tempos}</beats><beat-type>4</beat-type></time>`
      + `<staves>${p.claves.length}</staves>${p.claves.map((k, j) => `<clef number="${j + 1}">${CLAVE[k]}</clef>`).join('')}</attributes>`
      + `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(p.bpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(p.bpm)}"/></direction>`;
    const pautas = c.pautas.map((figuras, k) => {
      const sinal = lerSinais(p.armadura);
      const acordes = k === 0 ? [...c.acordes] : [];
      const mesmoGrupo = (a: Figura | undefined, b: Figura) => !!a?.tercina && Math.floor(a.em / SEMINIMA) === Math.floor(b.em / SEMINIMA);
      return figuras.map((f, j) => {
        let xml = '';
        while (acordes[0] && acordes[0].em <= f.em) xml += texto(acordes.shift()!.nome);
        const ponta = !f.tercina ? null : !mesmoGrupo(figuras[j - 1], f) ? 'start' : !mesmoGrupo(figuras[j + 1], f) ? 'stop' : null;
        const antes = ultima[k];
        const vem = (n: NotaNaPauta) => vemDeAntes(n, antes);
        xml += f.notas.length ? f.notas.map((n, q) => umaNota(f, n, q > 0, vem(n), sinal(n, vem(n)), p.claves[k]!, k, ponta)).join('') : umaNota(f, null, false, false, false, p.claves[k]!, k, ponta);
        ultima[k] = f;
        return xml;
      }).join('');
    });
    return `<measure number="${i + 1}"${c.tempos < p.tempos ? ' implicit="yes"' : ''}>${atributos}${c.parte ? texto(c.parte) : ''}${pautas.join(`<backup><duration>${c.tempos * SEMINIMA}</duration></backup>`)}</measure>`;
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n'
    + `<score-partwise version="4.0"><work><work-title>${seguro(titulo)}</work-title></work><part-list><score-part id="P1"><part-name>${seguro(instrumento)}</part-name></score-part></part-list><part id="P1">\n${compassos}\n</part></score-partwise>\n`;
}
