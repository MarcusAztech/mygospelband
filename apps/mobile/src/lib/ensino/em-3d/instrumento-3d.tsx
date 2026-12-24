import { tr } from '@/lib/idioma';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../../componentes';
import { Pilulas } from '../../pilulas';
import { paletaAtual } from '../../tema';
import { notaDaCorda } from '../avaliacao';
import { useCanhoto } from '../canhoto';
import type { Cena } from './cena';
import { dizerAlterna } from './alterna';
import { dizerBatida } from './batida-na-mao';
import { dizerDedilha } from './dedilha';
import { DesenhoOu3D, PALCO, VISTAS } from './desenho-ou-3d';
import type { Vista } from './palco-3d';
import { dizerPose } from './pose';
import type { OutraMao, PropsDoInstrumento } from './tipos';

/** O desenho do braço e, para quem quiser, o instrumento em 3D com a mão na posição. */
export function Instrumento3D({ children, ...props }: PropsDoInstrumento) {
  return <DesenhoOu3D desenho={children} em3D={(aoFalhar) => <Palco {...props} aoFalhar={aoFalhar} />} />;
}

type VistaEscolhida = Vista | 'sem-mao' | 'outra-mao';
const NA_OUTRA_MAO: Record<OutraMao['jeito'], string> = {
  dedilha: tr('Na mão que toca, P é o polegar, I o indicador, M o médio e A o anelar.'),
  batida: tr('Descendo, a palheta vai da corda mais grossa para a mais fina. Subindo, faz o contrário.'),
  alterna: tr('Na mão que toca, I é o indicador e M o médio. Cada um toca e descansa na corda mais grossa ao lado.'),
};
const dizerOutraMao = (o: OutraMao) => (o.jeito === 'dedilha' ? dizerDedilha(o.cordas) : o.jeito === 'alterna' ? dizerAlterna() : dizerBatida((o.vez ?? o.proxima).cordas));
const OUTRA_MAO = { valor: 'outra-mao' as const, rotulo: tr('A mão que toca') };

function Palco(props: Omit<PropsDoInstrumento, 'children'> & { aoFalhar: () => void }) {
  const { instrumento, pose, outraMao, soou, aoFalhar } = props;
  const comOutra = outraMao?.jeito ?? null;
  const canhoto = useCanhoto();
  const caixa = useRef<ComponentRef<typeof View>>(null);
  const cena = useRef<Cena | null>(null);
  const [escolhida, setVista] = useState<VistaEscolhida>('perto');
  // Ao sair do dedilhado para a batida, a outra mão some e a vista volta para o braço.
  const vista = escolhida === 'outra-mao' && !comOutra ? 'perto' : escolhida;
  const atual = useRef({ ...props, vista });
  atual.current = { ...props, vista };
  const mostrar = (v: VistaEscolhida) => {
    cena.current?.mudarVista(v === 'sem-mao' ? 'cima' : v === 'outra-mao' ? 'perto' : v);
    cena.current?.olharOutraMao(v === 'outra-mao');
    cena.current?.mostrarMao(v !== 'sem-mao');
  };

  useEffect(() => {
    let vivo = true;
    // A biblioteca de 3D só é carregada aqui, por quem escolheu o 3D.
    import('./cena').then(({ Cena: Classe }) => {
      if (!vivo || !caixa.current) return;
      cena.current = new Classe(caixa.current as unknown as HTMLElement, {
        instrumento, canhoto, cor: paletaAtual.primaria, pose: atual.current.pose, outraMao: atual.current.outraMao,
        aoTocar: (corda, casa) => atual.current.aoTocar(notaDaCorda(atual.current.afinacao, corda, casa), { corda, casa }),
      });
      mostrar(atual.current.vista);
    }).catch(() => { if (vivo) aoFalhar(); });
    return () => { vivo = false; cena.current?.fechar(); cena.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instrumento, canhoto, comOutra]);
  // As telas montam a posição a cada desenho: compara o que ela diz, não o objeto.
  const chave = JSON.stringify([pose, outraMao]);
  useEffect(() => { cena.current?.mudarOutraMao(atual.current.outraMao ?? null); cena.current?.mudarPose(atual.current.pose); }, [chave]);
  useEffect(() => { if (soou !== null && soou !== undefined) cena.current?.soar(atual.current.soando?.corda); }, [soou, chave]);
  useEffect(() => { mostrar(vista); }, [vista]);

  const dito = [dizerPose(pose), outraMao && dizerOutraMao(outraMao)].filter(Boolean).join(' ');
  const vistas = pose.dedos ? VISTAS : VISTAS.slice(0, 3);
  return (
    <>
      <View ref={caixa} style={PALCO} role="img" aria-label={tr('Instrumento em 3D{0}. {1}', pose.dedos ? tr(' com a mão na posição') : '', dito)} />
      <Pilulas valor={vista} aoEscolher={setVista} opcoes={comOutra ? [vistas[0]!, OUTRA_MAO, ...vistas.slice(1)] : vistas} />
      <Texto suave>{tr('Arraste de lado para girar e toque numa corda para ouvir. O número é o dedo; o ✕ marca a corda que não se toca.{0}', comOutra ? ` ${NA_OUTRA_MAO[comOutra]}` : '')}</Texto>
    </>
  );
}
