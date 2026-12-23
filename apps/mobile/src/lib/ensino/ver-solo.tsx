import { useMemo, useState } from 'react';
import { Cartao, Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { nomeNota } from './avaliacao';
import { TrechoNoInstrumento } from './no-instrumento';
import { minutos, type NotaDoSolo, soloNoInstrumento } from './solo-no-instrumento';

/** O solo de uma gravação, frase por frase, no instrumento da pessoa. `aoOuvirOriginal` toca aquele pedaço da gravação, em segundos. */
export function SoloNoInstrumento({ notas, titulo = 'O solo no seu instrumento', nome = nomeNota, aoOuvirOriginal }: {
  notas: NotaDoSolo[]; titulo?: string; nome?: (nota: number) => string; aoOuvirOriginal?: (de: number, ate: number) => void;
}) {
  const [daPessoa, escolher] = useOndeVer();
  const onde = daPessoa === 'nome' ? 'teclado' : daPessoa;
  const solo = useMemo(() => soloNoInstrumento(notas, onde), [notas, onde]);
  const [qual, setQual] = useState(0);
  if (!notas.length) return null;
  // Outro solo no lugar pode ter menos frases.
  const vez = Math.min(qual, (solo?.frases.length ?? 1) - 1);
  const frase = solo?.frases[vez];
  return (
    <Cartao titulo={titulo}>
      <Pilulas valor={onde} aoEscolher={escolher} opcoes={(['violao', 'baixo', 'teclado'] as const).map((o) => ({ valor: o, rotulo: o === 'violao' ? 'Violão ou guitarra' : ROTULO_DE_ONDE[o] }))} />
      {!solo || !frase ? <Texto>Esse solo vai do muito grave ao muito agudo e não cabe neste instrumento.</Texto> : (
        <>
          <Texto forte>{`Frase ${vez + 1} de ${solo.frases.length}, aos ${minutos(frase.de)} da música`}</Texto>
          <Fila>
            {vez > 0 && <Acao titulo="Frase anterior" aoTocar={() => setQual(vez - 1)} />}
            {vez < solo.frases.length - 1 && <Acao titulo="Próxima frase" aoTocar={() => setQual(vez + 1)} />}
            {aoOuvirOriginal && <Acao titulo="Ouvir na gravação" aoTocar={() => aoOuvirOriginal(frase.de, frase.ate)} />}
          </Fila>
          {solo.oitavas !== 0 && <Texto suave>{`Para caber aqui, o solo está ${Math.abs(solo.oitavas) === 1 ? 'uma oitava' : `${Math.abs(solo.oitavas)} oitavas`} ${solo.oitavas < 0 ? 'abaixo' : 'acima'} da gravação.`}</Texto>}
          <TrechoNoInstrumento key={`${onde} ${vez} ${frase.de}`} quadro={frase.quadro} nome={nome} titulo="Ouvir a frase" />
          {frase.duvidas.length > 0 && <Texto suave>{`O app não teve certeza de: ${[...new Set(frase.duvidas.map(nome))].join(', ')}. Confira de ouvido.`}</Texto>}
        </>
      )}
    </Cartao>
  );
}
