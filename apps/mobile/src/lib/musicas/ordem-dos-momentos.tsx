import { tr } from '@/lib/idioma';
import type { Tema } from '@mgb/contratos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { Acao, Fila, Rotulo } from './campos-musica';
import { NOME_TEMA } from './dados';
import { MAXIMO_MOMENTOS } from './sugerir-momentos';

/** Monta a ordem dos momentos do culto, um toque de cada vez. */
export function OrdemDosMomentos({ momentos, temas, aoMudar }: { momentos: Tema[]; /** Só os que alguma música da igreja tem. */ temas: Tema[]; aoMudar: (m: Tema[]) => void }) {
  return (
    <>
      <Texto suave>{tr('Toque nos momentos na ordem em que o culto acontece. Cada um pede uma música, e dá para repetir. Fica lembrado neste aparelho.')}</Texto>
      {momentos.length > 0 && (
        <Fila>
          {momentos.map((t, n) => <Acao key={`${t}-${n}`} titulo={`${n + 1}. ${NOME_TEMA[t]} ✕`} rotulo={tr('Tirar {0}, momento {1}', NOME_TEMA[t], n + 1)} aoTocar={() => aoMudar(momentos.filter((_, k) => k !== n))} />)}
        </Fila>
      )}
      {momentos.length < MAXIMO_MOMENTOS && (
        <>
          <Rotulo>{momentos.length === 0 ? tr('O culto começa com') : tr('Depois vem')}</Rotulo>
          <Pilulas opcoes={temas.map((t) => ({ valor: t, rotulo: NOME_TEMA[t] }))} valor={null} aoEscolher={(t) => aoMudar([...momentos, t])} />
        </>
      )}
    </>
  );
}
