import { tr } from '@/lib/idioma';
import { seguro } from '../musicas/folha-impressa';
import type { JeitoDaParte, MusicaMontada, ParteDaBateria } from './bateria-na-musica';
import { pagina } from './folha-da-aula';
import { acordesDoCompasso } from './improviso';

/* A música em partes numa folha para a estante, compasso a compasso, em HTML puro. Sem React, para poder testar. */

const ESTILO_DA_MUSICA = `
section{break-inside:avoid;margin-top:1em}h3{margin-top:0}
.compassos{display:grid;grid-template-columns:repeat(4,1fr);border-left:2px solid #111;margin-top:.3em}
.compasso{display:flex;justify-content:space-around;align-items:center;gap:.3em;min-height:2.4em;border-right:2px solid #111;margin-bottom:.4em;font-size:1.15em}
`;
const JEITO: Record<JeitoDaParte, string> = { calma: tr('calma'), comum: tr('banda inteira'), cheia: tr('cheia') };

const conteudo = (p: ParteDaBateria) => `${p.nome}|${p.compassos}|${p.jeito}|${p.acordes.join(' ')}`;

function parte(p: ParteDaBateria, i: number, partes: ParteDaBateria[]): string {
  const cabeca = `<h3>${seguro(p.nome)}</h3><p class="suave">${tr('{0} compassos', p.compassos)}, ${JEITO[p.jeito]}</p>`;
  if (partes.findIndex((q) => conteudo(q) === conteudo(p)) < i) return `<section>${cabeca}<p>${tr('Igual ao {0} de antes.', seguro(p.nome))}</p></section>`;
  const compassos = Array.from({ length: p.compassos }, (_, c) => acordesDoCompasso(p.acordes[c % p.acordes.length]!));
  return `<section>${cabeca}<div class="compassos">${compassos.map((acordes) => `<span class="compasso">${acordes.map((a) => `<b>${seguro(a)}</b>`).join('')}</span>`).join('')}</div></section>`;
}

export function folhaDaMusica(nome: string, { partes, bpm, compasso }: MusicaMontada): string {
  const titulo = nome.trim() || tr('Música em partes');
  return pagina(titulo, `<h1>${seguro(titulo)}</h1><p>${tr('{0} BPM, em {1}', bpm, compasso)}</p>${partes.map(parte).join('\n')}`, ESTILO_DA_MUSICA, tr('Cada quadro é um compasso.'));
}
