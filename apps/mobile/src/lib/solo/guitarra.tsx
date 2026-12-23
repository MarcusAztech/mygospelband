import type { Solo } from '@mgb/contratos';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { paletaAtual, raio } from '../tema';
import type { Cena, Instante, Vista } from './cena';
import { GuitarraPlana } from './guitarra-plana';

export interface PropsDaGuitarra {
  solo: Solo;
  instante: () => Instante;
  vista: Vista;
  maos: boolean;
  aoTocar: (corda: number, casa: number) => void;
}

/** Se aqui dá para trocar a vista e esconder a mão. */
export const EM_3D = true;

/** A guitarra em 3D. A biblioteca de 3D só é carregada aqui; sem ela, fica o braço plano das aulas. */
export function Guitarra(props: PropsDaGuitarra) {
  const { solo, vista, maos } = props;
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const cena = useRef<Cena | null>(null);
  const atual = useRef(props);
  atual.current = props;
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let vivo = true;
    import('./cena').then(({ Cena: Classe }) => {
      if (!vivo || !caixa.current) return;
      cena.current = new Classe(caixa.current as unknown as HTMLElement, {
        solo, cor: paletaAtual.primaria, instante: () => atual.current.instante(), aoTocar: (corda, casa) => atual.current.aoTocar(corda, casa),
      });
      cena.current.mudarVista(atual.current.vista);
      cena.current.mostrarMaos(atual.current.maos);
    }).catch(() => { if (vivo) setFalhou(true); });
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; };
  }, [solo]);
  useEffect(() => { cena.current?.mudarVista(vista); }, [vista]);
  useEffect(() => { cena.current?.mostrarMaos(maos); }, [maos]);

  if (falhou) return <GuitarraPlana {...props} />;
  return <View ref={caixa} style={estilos.palco} role="img" aria-label="Guitarra em 3D com a mão tocando o solo. A tablatura e o texto abaixo dizem cada nota." />;
}

const estilos = StyleSheet.create({
  palco: { width: '100%', aspectRatio: 1.5, maxHeight: 460, minHeight: 250, borderRadius: raio.cartao, overflow: 'hidden', backgroundImage: 'radial-gradient(ellipse at 50% 35%, #4a4573 0%, #242142 55%, #14131d 100%)' } as object,
});
