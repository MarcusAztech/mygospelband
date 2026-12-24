import { tr } from '@/lib/idioma';
import { useEffect, useMemo, useState } from 'react';
import { armazenamento } from '../armazenamento';
import { Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { EscolherCompasso } from './acompanhamento';
import { COMO_DIVIDIR, lerCompassos } from './compassos-escritos';
import { acordesDoCompasso, type CompassoDaBanda } from './improviso';
import { CHAVE_DA_SEQUENCIA, mudarTomDaSequencia } from './sequencia';

const COMUM = 'G D Em C';

/** `compassos` tem um texto por compasso; `acordes`, um por acorde. Os acordes que vieram pelo endereço, os últimos escritos em Acordes ou, sem nenhum, uma sequência comum. */
export function useSequencia(inicial = '') {
  const [texto, setTexto] = useState(inicial);
  useEffect(() => {
    let aqui = true;
    void armazenamento.ler(CHAVE_DA_SEQUENCIA).catch(() => null).then((guardado) => { if (aqui) setTexto((t) => t || guardado || COMUM); });
    return () => { aqui = false; };
  }, []);
  return { texto, setTexto, ...useMemo(() => { const { compassos, naoEntendi } = lerCompassos(texto); return { compassos, naoEntendi, acordes: compassos.flatMap(acordesDoCompasso) }; }, [texto]) };
}

/** O cartão em que a pessoa escreve os acordes e escolhe o compasso. */
export function EscreverSequencia({ explica, texto, acordes, naoEntendi, compasso, aoEscrever, aoEscolherCompasso }: {
  explica: string; texto: string; acordes: string[]; naoEntendi: string[]; compasso: CompassoDaBanda; aoEscrever: (t: string) => void; aoEscolherCompasso: (c: CompassoDaBanda) => void;
}) {
  return (
    <Cartao titulo={tr('Os acordes da música')}>
      <Texto>{explica}</Texto>
      <Campo value={texto} onChangeText={aoEscrever} placeholder={tr('Ex.: {0}', COMUM)} accessibilityLabel={tr('Sequência de acordes')} autoCorrect={false} autoCapitalize="none" />
      <Texto suave>{COMO_DIVIDIR}</Texto>
      {naoEntendi.length > 0 && <Aviso>{tr('Não entendi: {0}. Vou montar sem {1}.', naoEntendi.join(', '), naoEntendi.length > 1 ? tr('eles') : tr('ele'))}</Aviso>}
      {acordes.length > 0 && (
        <Fila>
          <Acao titulo={tr('Descer meio tom')} aoTocar={() => aoEscrever(mudarTomDaSequencia(texto, -1))} />
          <Acao titulo={tr('Subir meio tom')} aoTocar={() => aoEscrever(mudarTomDaSequencia(texto, 1))} />
        </Fila>
      )}
      <EscolherCompasso valor={compasso} aoEscolher={aoEscolherCompasso} />
    </Cartao>
  );
}
