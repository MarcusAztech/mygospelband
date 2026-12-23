import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../../componentes';
import { Pilulas } from '../../pilulas';
import { paletaAtual } from '../../tema';
import type { CenaDoTeclado } from './cena-teclado';
import { DesenhoOu3D, PALCO, VISTAS } from './desenho-ou-3d';
import { dizerMaos, limitesDoTeclado } from './pose-no-teclado';
import type { PropsDoTeclado } from './tipos';

/** O desenho das teclas e, para quem quiser, o teclado em 3D com as mãos no lugar. */
export function Teclado3D({ children, ...props }: PropsDoTeclado) {
  return <DesenhoOu3D desenho={children} em3D={(aoFalhar) => <Palco {...props} aoFalhar={aoFalhar} />} />;
}

type VistaEscolhida = (typeof VISTAS)[number]['valor'];

function Palco(props: Omit<PropsDoTeclado, 'children'> & { aoFalhar: () => void }) {
  const { notas, pose, nome, aoFalhar } = props;
  const [de, ate] = limitesDoTeclado(notas);
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const cena = useRef<CenaDoTeclado | null>(null);
  const [vista, setVista] = useState<VistaEscolhida>('perto');
  const atual = useRef({ ...props, vista });
  atual.current = { ...props, vista };
  const mostrar = (v: VistaEscolhida) => { cena.current?.mudarVista(v === 'sem-mao' ? 'cima' : v); cena.current?.mostrarMao(v !== 'sem-mao'); };

  useEffect(() => {
    let vivo = true;
    // A biblioteca de 3D só é carregada aqui, por quem escolheu o 3D.
    import('./cena-teclado').then(({ CenaDoTeclado: Classe }) => {
      if (!vivo || !caixa.current) return;
      cena.current = new Classe(caixa.current as unknown as HTMLElement, {
        de, ate, cor: paletaAtual.primaria, pose: atual.current.pose, nome: (n) => atual.current.nome(n), aoTocar: (n) => atual.current.aoTocar(n),
      });
      mostrar(atual.current.vista);
    }).catch(() => { if (vivo) aoFalhar(); });
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [de, ate]);
  // As telas montam a posição a cada desenho: compara o que ela diz, não o objeto.
  const chave = JSON.stringify(pose);
  useEffect(() => { cena.current?.mudarPose(atual.current.pose); }, [chave]);
  useEffect(() => { mostrar(vista); }, [vista]);

  const comMao = pose.maos.length > 0;
  return (
    <>
      <View ref={caixa} style={PALCO} role="img" aria-label={`Teclado em 3D${comMao ? ' com a mão no lugar' : ''}. ${dizerMaos(pose, nome)}`} />
      <Pilulas valor={vista} aoEscolher={setVista} opcoes={comMao ? VISTAS : VISTAS.slice(0, 3)} />
      <Texto suave>{`Arraste de lado para girar e toque numa tecla para ouvir.${comMao ? ' O número é o dedo: 1 é o polegar e 5 é o mindinho.' : ''}`}</Texto>
    </>
  );
}
