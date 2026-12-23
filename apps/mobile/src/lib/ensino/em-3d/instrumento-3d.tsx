import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from '../../componentes';
import { Pilulas } from '../../pilulas';
import { espaco, paletaAtual, raio } from '../../tema';
import { notaDaCorda } from '../avaliacao';
import { useCanhoto } from '../canhoto';
import type { Cena, Vista } from './cena';
import { guardarEm3D, useEm3D } from './escolha';
import { dizerPose } from './pose';
import type { PropsDoInstrumento } from './tipos';

/** O desenho do braço e, para quem quiser, o instrumento em 3D com a mão na posição. */
export function Instrumento3D({ children, ...props }: PropsDoInstrumento) {
  const em3D = useEm3D();
  const [falhou, setFalhou] = useState(false);
  return (
    <View style={{ gap: espaco.p }}>
      <Pilulas valor={em3D ? '3d' : 'desenho'} aoEscolher={(v) => { setFalhou(false); guardarEm3D(v === '3d'); }} opcoes={[{ valor: 'desenho', rotulo: 'Desenho' }, { valor: '3d', rotulo: 'Em 3D' }]} />
      {em3D && !falhou ? <Palco {...props} aoFalhar={() => setFalhou(true)} /> : children}
      {em3D && falhou && <Texto suave>Este aparelho não conseguiu abrir o 3D. Fica o desenho.</Texto>}
    </View>
  );
}

const VISTAS: { valor: Vista | 'sem-mao'; rotulo: string }[] = [{ valor: 'perto', rotulo: 'De perto' }, { valor: 'cima', rotulo: 'De cima' }, { valor: 'inteira', rotulo: 'Inteiro' }, { valor: 'sem-mao', rotulo: 'Sem a mão' }];

function Palco(props: Omit<PropsDoInstrumento, 'children'> & { aoFalhar: () => void }) {
  const { instrumento, pose, soou, aoFalhar } = props;
  const canhoto = useCanhoto();
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const cena = useRef<Cena | null>(null);
  const [vista, setVista] = useState<Vista | 'sem-mao'>('perto');
  const atual = useRef({ ...props, vista });
  atual.current = { ...props, vista };
  const mostrar = (v: Vista | 'sem-mao') => { cena.current?.mudarVista(v === 'sem-mao' ? 'cima' : v); cena.current?.mostrarMao(v !== 'sem-mao'); };

  useEffect(() => {
    let vivo = true;
    // A biblioteca de 3D só é carregada aqui, por quem escolheu o 3D.
    import('./cena').then(({ Cena: Classe }) => {
      if (!vivo || !caixa.current) return;
      cena.current = new Classe(caixa.current as unknown as HTMLElement, {
        instrumento, canhoto, cor: paletaAtual.primaria, pose: atual.current.pose,
        aoTocar: (corda, casa) => atual.current.aoTocar(notaDaCorda(atual.current.afinacao, corda, casa), { corda, casa }),
      });
      mostrar(atual.current.vista);
    }).catch(() => { if (vivo) aoFalhar(); });
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instrumento, canhoto]);
  // As telas montam a posição a cada desenho: compara o que ela diz, não o objeto.
  const chave = JSON.stringify(pose);
  useEffect(() => { cena.current?.mudarPose(atual.current.pose); }, [chave]);
  useEffect(() => { if (soou !== null && soou !== undefined) cena.current?.soar(atual.current.soando?.corda); }, [soou, chave]);
  useEffect(() => { mostrar(vista); }, [vista]);

  const dito = dizerPose(pose);
  return (
    <>
      <View ref={caixa} style={estilos.palco} role="img" aria-label={`Instrumento em 3D${pose.dedos ? ' com a mão na posição' : ''}. ${dito}`} />
      <Pilulas valor={vista} aoEscolher={setVista} opcoes={pose.dedos ? VISTAS : VISTAS.slice(0, 3)} />
      <Texto suave>Arraste de lado para girar e toque numa corda para ouvir. O número é o dedo; o ✕ marca a corda que não se toca.</Texto>
    </>
  );
}

const estilos = StyleSheet.create({
  palco: { width: '100%', aspectRatio: 1.35, maxHeight: 460, minHeight: 250, borderRadius: raio.cartao, overflow: 'hidden', backgroundImage: 'radial-gradient(ellipse at 50% 35%, #4a4573 0%, #242142 55%, #14131d 100%)' } as object,
});
