import { tr } from '@/lib/idioma';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../../componentes';
import { Pilulas } from '../../pilulas';
import { paletaAtual } from '../../tema';
import { tocarPeca } from '../som';
import { baquetasNoPasso, dizerBateria } from './baquetas';
import type { CenaDaBateria } from './cena-bateria';
import { DesenhoOu3D, PALCO, VISTAS } from './desenho-ou-3d';
import type { PropsDaBateria, PropsDasBaquetas } from './tipos';

/** O desenho das peças e, para quem quiser, a bateria em 3D com as baquetas batendo no tempo. */
export function Bateria3D({ children, ex, compasso, passo }: PropsDaBateria) {
  return (
    <Baquetas3D pose={baquetasNoPasso(ex, compasso, passo)} vez={`${compasso} ${passo}`} diz={dizerBateria(ex, compasso)}
      nota={tr('D é a mão direita e E é a esquerda, para quem toca destro.')}>
      {children}
    </Baquetas3D>
  );
}

/** O mesmo, para quem já sabe o que cada mão faz. */
export function Baquetas3D({ children, ...props }: PropsDasBaquetas) {
  return <DesenhoOu3D desenho={children} em3D={(aoFalhar) => <Palco {...props} aoFalhar={aoFalhar} />} />;
}

type VistaEscolhida = (typeof VISTAS)[number]['valor'];

function Palco({ pose, vez, diz, nota, naCaixa, aoFalhar }: Omit<PropsDasBaquetas, 'children'> & { aoFalhar: () => void }) {
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const cena = useRef<CenaDaBateria | null>(null);
  const [vista, setVista] = useState<VistaEscolhida>('perto');
  const atual = useRef({ pose, vista });
  atual.current = { pose, vista };
  const mostrar = (v: VistaEscolhida) => { cena.current?.mudarVista(v === 'sem-mao' ? 'perto' : v); cena.current?.mostrarMao(v !== 'sem-mao'); };

  useEffect(() => {
    let vivo = true;
    // A biblioteca de 3D só é carregada aqui, por quem escolheu o 3D.
    import('./cena-bateria').then(({ CenaDaBateria: Classe }) => {
      if (!vivo || !caixa.current) return;
      cena.current = new Classe(caixa.current as unknown as HTMLElement, { cor: paletaAtual.primaria, pose: atual.current.pose, naCaixa, aoTocar: (p) => { tocarPeca(p); } });
      mostrar(atual.current.vista);
    }).catch(() => { if (vivo) aoFalhar(); });
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const chave = `${vez} ${JSON.stringify(pose)}`;
  useEffect(() => { cena.current?.mudarPose(atual.current.pose); }, [chave]);
  useEffect(() => { mostrar(vista); }, [vista]);

  const comMao = !!pose.D;
  return (
    <>
      <View ref={caixa} style={PALCO} role="img" aria-label={tr('{0} em 3D{1}. {2}', naCaixa ? tr('Caixa') : tr('Bateria'), comMao ? tr(' com as baquetas') : '', diz)} />
      <Pilulas valor={vista} aoEscolher={setVista} opcoes={VISTAS.filter((v) => (comMao || v.valor !== 'sem-mao') && !(naCaixa && v.valor === 'inteira'))} />
      <Texto suave>{tr('Arraste de lado para girar e toque {0} para ouvir.{1}', naCaixa ? tr('na caixa') : tr('numa peça'), comMao ? ` ${nota}` : '')}</Texto>
    </>
  );
}
