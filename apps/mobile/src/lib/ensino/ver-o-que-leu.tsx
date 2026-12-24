import { tr } from '@/lib/idioma';
import type { Clave, NotaEscrita } from '@mgb/contratos';
import { useMemo } from 'react';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { instrumentosDaClave, nomeDoQueSeLeu, ondeSeLe, quadroDaLeitura, SOA_ABAIXO } from './leitura-no-instrumento';
import { TrechoNoInstrumento } from './no-instrumento';

/** Depois da resposta: onde se toca o que estava escrito na pauta. */
export function VerOQueLeu({ clave, notas }: { clave: Clave; notas: NotaEscrita[] }) {
  const [daPessoa, escolher] = useOndeVer();
  const onde = ondeSeLe(clave, daPessoa);
  const quadro = useMemo(() => quadroDaLeitura(notas, onde), [notas, onde]);
  const nome = useMemo(() => nomeDoQueSeLeu(notas), [notas]);
  return (
    <>
      <Texto forte>{tr('Onde se toca')}</Texto>
      <Pilulas valor={onde} aoEscolher={escolher} opcoes={instrumentosDaClave(clave).map((o) => ({ valor: o, rotulo: ROTULO_DE_ONDE[o] }))} />
      <TrechoNoInstrumento key={onde} quadro={quadro} nome={nome} titulo={notas.length > 1 ? tr('Ouvir as notas') : tr('Ouvir a nota')} />
      {SOA_ABAIXO[onde] && <Texto suave>{SOA_ABAIXO[onde]}</Texto>}
    </>
  );
}
