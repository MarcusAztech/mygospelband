import { useEffect, useState } from 'react';
import { Braco, casasPara } from '../ensino/braco';
import { nomeNaAula, notaDaCorda } from '../ensino/avaliacao';
import { CASAS } from './medidas';
import type { PropsDaGuitarra } from './guitarra';
import { notaEm } from './mao';

/** O braço das aulas acompanhando o solo, para onde não há 3D. */
export function GuitarraPlana({ solo, instante, aoTocar }: PropsDaGuitarra) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const relogio = setInterval(() => setI(Math.max(0, notaEm(solo.notas, instante().pulso))), 40);
    return () => clearInterval(relogio);
  });
  const nota = solo.notas[i]!;
  return <BracoDaNota solo={solo} nota={nota} aoTocar={aoTocar} />;
}

export function BracoDaNota({ solo: { afinacao }, nota, aoTocar }: Pick<PropsDaGuitarra, 'solo' | 'aoTocar'> & { nota: { corda: number; casa: number } }) {
  // A mesma altura existe em mais de um lugar do braço, e só o som importa para quem toca aqui.
  const tocar = (midi: number) => {
    const corda = afinacao.map((_, k) => k + 1).find((c) => midi - notaDaCorda(afinacao, c, 0) >= 0 && midi - notaDaCorda(afinacao, c, 0) <= CASAS);
    if (corda) aoTocar(corda, midi - notaDaCorda(afinacao, corda, 0));
  };
  // Perto do corpo, o trecho mostrado passaria do último traste: mostra o de antes.
  const casas = casasPara([nota]);
  const sobra = Math.max(0, casas.at(-1)! - CASAS);
  return <Braco afinacao={afinacao} casas={casas.map((c) => c - sobra)} alvo={[nota]} acertadas={[]} errada={null} nome={nomeNaAula} aoTocar={tocar} />;
}
