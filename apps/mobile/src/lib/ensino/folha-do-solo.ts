import { tr } from '@/lib/idioma';
import { seguro } from '../musicas/folha-impressa';
import { desenhoDasTeclas } from './desenho-das-teclas';
import { pagina, tablatura } from './folha-da-aula';
import type { OndeVer } from './onde-ver';
import { fraseDaOitava, type FraseDoSolo, minutos, type SoloNoInstrumento } from './solo-no-instrumento';

/* O solo inteiro numa página de impressão: tablatura nas cordas, nomes e teclas no teclado. Sem React, para poder testar. */

const p = (texto: string, classe = '') => (texto ? `<p${classe && ` class="${classe}"`}>${seguro(texto)}</p>` : '');

function escrita({ quadro: { desenho: d, onde, sons, maos } }: FraseDoSolo, nome: (nota: number) => string): string {
  if (d.tipo === 'braco') return tablatura({ afinacao: d.afinacao, notas: onde ?? [] });
  if (d.tipo !== 'teclas') return '';
  return p(sons.flatMap((s) => ('nota' in s ? [nome(s.nota)] : [])).join(' · '), 'notas') + desenhoDasTeclas(d.notas, maos?.dedos) + p(maos?.explica ?? '', 'suave');
}

const NO_PAPEL = { violao: tr('violão ou guitarra'), baixo: 'contrabaixo', teclado: 'teclado' };

export const folhaDoSolo = ({ frases, oitavas }: SoloNoInstrumento, onde: Exclude<OndeVer, 'nome'>, titulo: string, nome: (nota: number) => string) => pagina(titulo, `<h1>${seguro(titulo)}</h1>
${p(tr('Para {0}. {1}', NO_PAPEL[onde], fraseDaOitava(oitavas)).trim(), 'suave')}
${frases.map((f, i) => `<section><h2>Frase ${i + 1}, aos ${minutos(f.de)}</h2>${escrita(f, nome)}${p(f.duvidas.length ? tr('Confira de ouvido: {0}.', [...new Set(f.duvidas.map(nome))].join(', ')) : '', 'suave')}</section>`).join('\n')}`,
undefined, tr('As notas foram achadas pelo app numa gravação: confira de ouvido.'));
