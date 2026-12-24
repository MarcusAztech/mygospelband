import { tr } from '@/lib/idioma';
import { useSyncExternalStore } from 'react';
import { Texto } from '../componentes';
import { lerAcorde } from '../musicas/acorde';
import { NoBaixo, NoTeclado, NoViolao } from '../musicas/ver-acorde';
import { Pilulas } from '../pilulas';
import { nomeNaAula } from './avaliacao';
import { lerOndeVer, noInstrumentoDaPessoa, ONDE_VER, type OndeVer } from './onde-ver';
import { tocarNota } from './som';

const CHAVE = 'mgb.banda.ver';
export const ROTULO_DE_ONDE: Record<OndeVer, string> = { nome: tr('Só o nome'), violao: 'Violão', baixo: 'Contrabaixo', teclado: 'Teclado' };
const nada = () => undefined;
const tocar = (nota: number) => { tocarNota(nota, 1); };
function guardada(): OndeVer {
  try { return lerOndeVer(globalThis.localStorage?.getItem(CHAVE)); } catch { return 'nome'; }
}

let escolhida: OndeVer | undefined;
const avisar = new Set<() => void>();
const lerEscolhida = () => (escolhida ??= guardada());
const acompanhar = (mudou: () => void) => { avisar.add(mudou); return () => { avisar.delete(mudou); }; };
function escolherOndeVer(o: OndeVer) {
  escolhida = o;
  try { globalThis.localStorage?.setItem(CHAVE, o); } catch { /* sem espaço ou bloqueado: vale só agora */ }
  avisar.forEach((mudou) => mudou());
}

/** Onde a pessoa quer ver o que toca. A escolha fica no aparelho e vale em toda a tela e nas outras. */
export function useOndeVer(): [OndeVer, (o: OndeVer) => void] {
  return [useSyncExternalStore(acompanhar, lerEscolhida, lerEscolhida), escolherOndeVer];
}

export function EscolherOndeVer({ titulo, sem = ROTULO_DE_ONDE.nome, valor, aoEscolher }: { titulo: string; sem?: string; valor: OndeVer; aoEscolher: (o: OndeVer) => void }) {
  return (
    <>
      <Texto forte>{titulo}</Texto>
      <Pilulas valor={valor} aoEscolher={aoEscolher} opcoes={ONDE_VER.map((o) => ({ valor: o, rotulo: o === 'nome' ? sem : ROTULO_DE_ONDE[o] }))} />
    </>
  );
}

/** O acorde da vez no instrumento da pessoa, mudando junto com a banda. */
export function AcordeAndando({ acorde, tocando, valendo, casa = 0 }: { acorde: string; tocando: boolean; /** A do capotraste: `acorde` é o que a mão faz, e o som sobe junto. */ casa?: number; /** Valendo nota: só o desenho, e sem som, que o microfone contaria como golpe. */ valendo?: boolean }) {
  const [onde, escolher] = useOndeVer();
  return (
    <>
      {/* Tocando, o desenho fica logo abaixo do nome do acorde. */}
      {!tocando && <EscolherOndeVer titulo={tr('Ver o acorde')} valor={onde} aoEscolher={escolher} />}
      {onde !== 'nome' && <Desenhado acorde={acorde} instrumento={onde} valendo={valendo} casa={casa} />}
    </>
  );
}

function Desenhado({ acorde, instrumento, valendo, casa }: { valendo?: boolean; casa: number; acorde: string; instrumento: Exclude<OndeVer, 'nome'> }) {
  const d = noInstrumentoDaPessoa(acorde, instrumento);
  if (!d) return <Texto>{tr('Ainda não sei mostrar {0} aqui.', acorde)}</Texto>;
  const aoTocar = valendo ? nada : (nota: number) => tocar(nota + casa);
  const nomes = lerAcorde(acorde)?.nomes;
  const nome = (nota: number) => nomes?.[nota % 12] ?? nomeNaAula(nota);
  if (d.instrumento === 'violao') return <NoViolao forma={d.forma} aoTocar={aoTocar} soDesenho={valendo} nome={nome} soou="" />;
  if (d.instrumento === 'baixo') return <NoBaixo posicoes={d.posicoes} baixo={d.baixo} aoTocar={aoTocar} soDesenho={valendo} nome={nome} />;
  return <NoTeclado teclas={d.teclas} aoTocar={aoTocar} soDesenho={valendo} nome={nome} />;
}
