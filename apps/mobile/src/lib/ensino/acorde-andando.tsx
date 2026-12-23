import { useState } from 'react';
import { Texto } from '../componentes';
import { lerAcorde } from '../musicas/acorde';
import { NoBaixo, NoTeclado, NoViolao } from '../musicas/ver-acorde';
import { Pilulas } from '../pilulas';
import { nomeNaAula } from './avaliacao';
import { lerOndeVer, noInstrumentoDaPessoa, ONDE_VER, type OndeVer } from './onde-ver';
import { tocarNota } from './som';

const CHAVE = 'mgb.banda.ver';
const ROTULO: Record<OndeVer, string> = { nome: 'Só o nome', violao: 'Violão', baixo: 'Contrabaixo', teclado: 'Teclado' };
const tocar = (nota: number) => { tocarNota(nota, 1); };
function guardada(): OndeVer {
  try { return lerOndeVer(globalThis.localStorage?.getItem(CHAVE)); } catch { return 'nome'; }
}

/** O acorde da vez no instrumento da pessoa, mudando junto com a banda. A escolha fica no aparelho. */
export function AcordeAndando({ acorde, tocando }: { acorde: string; tocando: boolean }) {
  const [onde, setOnde] = useState(guardada);
  const escolher = (o: OndeVer) => {
    setOnde(o);
    try { globalThis.localStorage?.setItem(CHAVE, o); } catch { /* sem espaço ou bloqueado: vale só agora */ }
  };
  return (
    <>
      {/* Tocando, o desenho fica logo abaixo do nome do acorde. */}
      {!tocando && (
        <>
          <Texto forte>Ver o acorde</Texto>
          <Pilulas valor={onde} aoEscolher={escolher} opcoes={ONDE_VER.map((o) => ({ valor: o, rotulo: ROTULO[o] }))} />
        </>
      )}
      {onde !== 'nome' && <Desenhado acorde={acorde} instrumento={onde} />}
    </>
  );
}

function Desenhado({ acorde, instrumento }: { acorde: string; instrumento: Exclude<OndeVer, 'nome'> }) {
  const d = noInstrumentoDaPessoa(acorde, instrumento);
  if (!d) return <Texto>{`Ainda não sei mostrar ${acorde} aqui.`}</Texto>;
  const nomes = lerAcorde(acorde)?.nomes;
  const nome = (nota: number) => nomes?.[nota % 12] ?? nomeNaAula(nota);
  if (d.instrumento === 'violao') return <NoViolao forma={d.forma} aoTocar={tocar} nome={nome} soou="" />;
  if (d.instrumento === 'baixo') return <NoBaixo posicoes={d.posicoes} baixo={d.baixo} aoTocar={tocar} nome={nome} />;
  return <NoTeclado teclas={d.teclas} aoTocar={tocar} nome={nome} />;
}
