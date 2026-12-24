import { tr } from '@/lib/idioma';
import type { Partitura } from '@mgb/escuta';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Texto } from '../componentes';
import { TrechoNoInstrumento } from '../ensino/no-instrumento';
import type { OndeVer } from '../ensino/onde-ver';
import { dizerTrecho, type MaoNaPartitura, naGravacaoDe, partesParaIr, quadroDoTrecho, type TrechoDaPartitura } from '../ensino/partitura-no-instrumento';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { Pauta } from './pauta';
import { dizerDegrau, useEstudo } from './usar-estudo';
import { useAjustado } from './usar-som';
import { useTocador } from './usar-tocador';

/** Um pedaço da partitura de cada vez: no instrumento de quem lê e na gravação, devagar. */
export function EstudarPartitura({ partitura, trechos, qual, aoIr, onde, nome, gravacao, sozinho, subir }: {
  partitura: Partitura; trechos: TrechoDaPartitura[]; qual: number; aoIr: (qual: number) => void;
  /** Nulo quando o app não tem o desenho do instrumento de quem lê. */
  onde: Exclude<OndeVer, 'nome'> | null; nome: (nota: number) => string;
  gravacao: Blob; /** A faixa do instrumento, quando a música foi separada. */ sozinho: Blob | null; subir: number;
}) {
  const [mao, setMao] = useState<MaoNaPartitura>('duas');
  const [so, setSo] = useState(true);
  const som = useAjustado(so && sozinho ? sozinho : gravacao, gravacao, subir, null);
  const tocador = useTocador(som.blob, som.razao);
  const { degrau, estudar } = useEstudo(tocador);
  const trecho = trechos[qual]!;
  const duasMaos = partitura.claves.length > 1;
  const quadro = useMemo(() => (onde ? quadroDoTrecho(partitura, trecho, onde, duasMaos ? mao : 'duas') : null), [partitura, trecho, onde, duasMaos, mao]);
  const { de, ate } = naGravacaoDe(partitura, trecho);
  const { repetir, parar } = tocador;
  const calar = useCallback(() => { repetir(null); parar(); }, [repetir, parar]);
  // Também quando a pessoa toca noutro compasso da partitura.
  useEffect(() => calar, [qual, calar]);
  const partes = useMemo(() => partesParaIr(partitura, trechos), [partitura, trechos]);
  const escrito = useMemo(() => ({ ...partitura, compassos: partitura.compassos.slice(trecho.de, trecho.ate) }), [partitura, trecho]);
  const daParte = partes.findLast((p) => Number(p.valor) <= qual)?.valor ?? null;
  return (
    <>
      <Rotulo>{tr('Estudar um pedaço')}</Rotulo>
      {partes.length > 1 && <Pilulas opcoes={partes} valor={daParte} aoEscolher={(v) => aoIr(Number(v))} />}
      <Texto forte>{dizerTrecho(trecho, partitura.compassos.length)}</Texto>
      <Pauta partitura={escrito} diz={tr('Partitura: {0}.', dizerTrecho(trecho, partitura.compassos.length).toLowerCase())} />
      <Fila>
        {qual > 0 && <Acao titulo={tr('Pedaço anterior')} aoTocar={() => aoIr(qual - 1)} />}
        {qual < trechos.length - 1 && <Acao titulo={tr('Próximo pedaço')} aoTocar={() => aoIr(qual + 1)} />}
      </Fila>
      {sozinho && <Pilulas valor={so ? 'so' : 'tudo'} aoEscolher={(v) => setSo(v === 'so')} opcoes={[{ valor: 'so', rotulo: tr('Só este instrumento') }, { valor: 'tudo', rotulo: tr('A música toda') }]} />}
      <Fila>
        {tocador.volta || tocador.tocando
          ? <Acao titulo={tr('Parar a gravação')} aoTocar={calar} />
          : (
            <>
              <Acao titulo={tr('Ouvir na gravação')} rotulo={tr('Ouvir este pedaço da partitura na gravação')} aoTocar={() => tocador.ir(de, ate)} />
              <Acao titulo={tr('Repetir devagar na gravação')} rotulo={tr('Repetir este pedaço da partitura na gravação. Começa a 50% e sobe a cada duas voltas')} aoTocar={() => estudar(de, ate)} />
            </>
          )}
      </Fila>
      {degrau && <Texto suave>{dizerDegrau(degrau)}</Texto>}
      {som.preparando && <Texto suave>{tr('Preparando a gravação…')}</Texto>}
      {(som.falhou || tocador.erro) && <Aviso>{som.falhou ? tr('Não consegui mudar o tom neste aparelho. Ela toca como foi gravada.') : tr('Não consegui tocar esta gravação.')}</Aviso>}
      {onde && (
        <>
          {duasMaos && <Pilulas valor={mao} aoEscolher={setMao} opcoes={[{ valor: 'duas', rotulo: tr('As duas mãos') }, { valor: 'direita', rotulo: tr('Mão direita') }, { valor: 'esquerda', rotulo: tr('Mão esquerda') }]} />}
          {quadro
            ? <TrechoNoInstrumento key={`${qual} ${mao} ${onde}`} quadro={quadro} nome={nome} titulo={tr('O app toca este pedaço')} />
            : <Texto>{tr('Nenhuma nota começa neste pedaço.')}</Texto>}
        </>
      )}
    </>
  );
}
