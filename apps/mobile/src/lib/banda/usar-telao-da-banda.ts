import type { TelaTelao } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { criarEscolha } from '../guardar-escolha';
import { telaDaBanda } from './letra-no-telao';
import { relogioDaBanda, useBanda, useLugar } from './usar-banda';

const useSegue = criarEscolha('mgb.telao-segue', ['sim', 'nao']);

/**
 * O telão passando a letra pela faixa guia da banda. Só mexe quando a tela da vez muda: se alguém passar na mão,
 * a mão vale até a música acabar ou até pedirem para seguir de novo.
 */
export function useTelaoDaBanda(alvo: Parameters<typeof useBanda>[0], telas: TelaTelao[], aoMudar: (tela: number) => void) {
  const [escolha, setEscolha] = useSegue();
  const segue = escolha !== 'nao';
  const banda = useBanda(alvo, segue && telas.length > 0);
  const lugar = useLugar(banda.andamento, relogioDaBanda);
  const tocando = lugar && lugar.fase !== 'fim' ? banda.andamento : null;
  const musica = tocando?.musica;
  const [naMao, setNaMao] = useState(false);
  useEffect(() => { setNaMao(false); }, [musica]);

  const mudar = useRef(aoMudar);
  useEffect(() => { mudar.current = aoMudar; });
  const seguindo = !!tocando && !naMao;
  const ultima = useRef<number | null>(null);
  useEffect(() => { ultima.current = null; }, [seguindo, musica]);
  useEffect(() => {
    if (!tocando || naMao) return;
    const olhar = () => {
      const tela = telaDaBanda(telas, tocando, relogioDaBanda.agora());
      if (tela === null || tela === ultima.current) return;
      ultima.current = tela;
      mudar.current(tela);
    };
    olhar();
    const relogio = setInterval(olhar, 50);
    return () => clearInterval(relogio);
  }, [tocando, naMao, telas]);

  return {
    segue, seguindo, tocando, lugar,
    ligar: (sim: boolean) => { setEscolha(sim ? 'sim' : 'nao'); setNaMao(false); },
    pegar: () => { if (tocando) setNaMao(true); },
    voltar: () => setNaMao(false),
  };
}
