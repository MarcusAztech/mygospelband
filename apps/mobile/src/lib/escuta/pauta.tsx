import type { Partitura } from '@mgb/escuta';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Aviso } from '../musicas/campos-musica';
import { espaco, raio } from '../tema';
import { desenharPartitura } from './desenho-da-partitura';

/** Compassos por linha e a largura do desenho, que estica até a da tela. Num celular, menos compassos e notas maiores. */
const cabem = (largura: number) => (largura < 430 ? { porLinha: 2, largura: 420 } : largura < 680 ? { porLinha: 3, largura: 600 } : { porLinha: 4, largura: 760 });

/** A partitura na tela, em papel branco também no tema escuro. */
export function Pauta({ partitura, diz }: { partitura: Partitura; diz: string }) {
  const papel = useRef<ComponentRef<typeof View>>(null);
  const [largura, setLargura] = useState(0);
  const [falhou, setFalhou] = useState(false);
  const { porLinha } = cabem(largura);
  useEffect(() => {
    const onde = papel.current as unknown as HTMLElement | null;
    if (!onde || !largura) return;
    let vale = true;
    // Num pedaço à parte: quem troca de instrumento depressa não vê duas partituras misturadas.
    const nova = document.createElement('div');
    onde.replaceChildren(nova);
    desenharPartitura(nova, partitura, cabem(largura)).then(() => { if (vale) setFalhou(false); }, () => { if (vale) setFalhou(true); });
    return () => { vale = false; };
    // A largura exata não importa: o desenho estica sozinho.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partitura, porLinha, !largura]);
  return (
    <>
      {falhou && <Aviso>Não consegui desenhar a partitura. Confira a internet e tente de novo.</Aviso>}
      <View ref={papel} onLayout={(e) => setLargura(e.nativeEvent.layout.width)} role="img" aria-label={diz}
        style={{ backgroundColor: '#fff', borderRadius: raio.campo, padding: espaco.p, minHeight: 80 }} />
    </>
  );
}
