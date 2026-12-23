import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../../componentes';
import { Pilulas } from '../../pilulas';
import { paletaAtual } from '../../tema';
import { tocarPeca } from '../som';
import { baquetasNoPasso, dizerBateria } from './baquetas';
import type { CenaDaBateria } from './cena-bateria';
import { DesenhoOu3D, PALCO, VISTAS } from './desenho-ou-3d';
import type { PropsDaBateria } from './tipos';

/** O desenho das peças e, para quem quiser, a bateria em 3D com as baquetas batendo no tempo. */
export function Bateria3D({ children, ...props }: PropsDaBateria) {
  return <DesenhoOu3D desenho={children} em3D={(aoFalhar) => <Palco {...props} aoFalhar={aoFalhar} />} />;
}

type VistaEscolhida = (typeof VISTAS)[number]['valor'];

function Palco({ ex, compasso, passo, aoFalhar }: Omit<PropsDaBateria, 'children'> & { aoFalhar: () => void }) {
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const cena = useRef<CenaDaBateria | null>(null);
  const [vista, setVista] = useState<VistaEscolhida>('perto');
  const pose = baquetasNoPasso(ex, compasso, passo);
  const atual = useRef({ pose, vista });
  atual.current = { pose, vista };
  const mostrar = (v: VistaEscolhida) => { cena.current?.mudarVista(v === 'sem-mao' ? 'perto' : v); cena.current?.mostrarMao(v !== 'sem-mao'); };

  useEffect(() => {
    let vivo = true;
    // A biblioteca de 3D só é carregada aqui, por quem escolheu o 3D.
    import('./cena-bateria').then(({ CenaDaBateria: Classe }) => {
      if (!vivo || !caixa.current) return;
      cena.current = new Classe(caixa.current as unknown as HTMLElement, { cor: paletaAtual.primaria, pose: atual.current.pose, aoTocar: (p) => { tocarPeca(p); } });
      mostrar(atual.current.vista);
    }).catch(() => { if (vivo) aoFalhar(); });
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // O passo entra junto: dois toques iguais seguidos são duas batidas.
  const chave = `${compasso} ${passo} ${JSON.stringify(pose)}`;
  useEffect(() => { cena.current?.mudarPose(atual.current.pose); }, [chave]);
  useEffect(() => { mostrar(vista); }, [vista]);

  const comMao = !!pose.D;
  return (
    <>
      <View ref={caixa} style={PALCO} role="img" aria-label={`Bateria em 3D${comMao ? ' com as baquetas' : ''}. ${dizerBateria(ex, compasso)}`} />
      <Pilulas valor={vista} aoEscolher={setVista} opcoes={comMao ? VISTAS : VISTAS.slice(0, 3)} />
      <Texto suave>{`Arraste de lado para girar e toque numa peça para ouvir.${comMao ? ' D é a mão direita e E é a esquerda, para quem toca destro.' : ''}`}</Texto>
    </>
  );
}
