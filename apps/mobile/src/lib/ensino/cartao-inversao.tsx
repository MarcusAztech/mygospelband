import { tr } from '@/lib/idioma';
import type { SequenciaDeInversoes } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { nomeNosAcordes } from './dedilhado';
import { dedosNaInversao, dedosNasTeclas, NUMERO_NA_TECLA } from './dedos-do-acorde';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { Teclado3D } from './em-3d/teclado-3d';
import { conferirTroca, notaDaTroca, recadoDaTroca, type Troca } from './inversoes';
import { useMidi } from './midi';
import { tocarNota } from './som';
import { Tecladinho } from './tecladinho';

/** Uma troca: a mão está num acorde e a pessoa acha a posição mais perto do seguinte. */
export function CartaoInversao({ sequencia, passo, titulo, ultima, aoAvancar }: {
  sequencia: SequenciaDeInversoes; passo: number; titulo: string; ultima: boolean; aoAvancar: (nota: number) => void;
}) {
  const [de, para] = [sequencia.acordes[passo]!, sequencia.acordes[passo + 1]!];
  const [juntas, setJuntas] = useState<number[]>([]);
  const [erros, setErros] = useState(0);
  const [viu, setViu] = useState(false);
  const [troca, setTroca] = useState<Troca | null>(null);
  const seguradas = useRef(new Set<number>());
  const calar = useRef<(() => void)[]>([]);
  useEffect(() => () => calar.current.forEach((c) => c()), []);
  const nome = useMemo(() => nomeNosAcordes(sequencia.acordes), [sequencia]);
  const terminou = viu || troca?.resultado === 'perto';

  const soar = (notas: number[]) => { calar.current.forEach((c) => c()); calar.current = notas.map((n) => tocarNota(n, 1.2)); };
  const conferir = (notas: number[]) => {
    const t = conferirTroca(de.notas, para.notas, notas);
    setTroca(t);
    if (t.resultado !== 'perto') setErros((n) => n + 1);
  };
  /** Na tela se toca uma tecla de cada vez: elas ficam juntas até completar três. Tocar de novo tira. */
  const naTela = (n: number) => {
    calar.current.push(tocarNota(n, 0.8));
    if (terminou) return;
    const novas = juntas.includes(n) ? juntas.filter((x) => x !== n) : [...juntas, n];
    if (novas.length < 3) { setJuntas(novas); if (!juntas.length) setTroca(null); return; }
    setJuntas([]);
    conferir(novas);
  };
  const { aparelho } = useMidi((e) => {
    if (e.tipo === 'solta') { seguradas.current.delete(e.nota); return; }
    if (e.tipo !== 'toque') return;
    seguradas.current.add(e.nota);
    if (!terminou && seguradas.current.size === 3) { setJuntas([]); conferir([...seguradas.current]); }
  });

  // A mão mostrada: no acorde de saída enquanto a pessoa procura, e no de chegada depois.
  const mao = terminou ? para.notas : de.notas;
  const dedos = dedosNasTeclas(mao);
  const caminho = terminou ? dedosNaInversao(de.notas, para.notas, nome) : null;
  const todas = sequencia.acordes.flatMap((a) => a.notas);
  const alvo = terminou ? para.notas : juntas.length ? juntas : de.notas;
  return (
    <Cartao titulo={titulo}>
      <View style={estilos.linha} accessible accessibilityLabel={tr('De {0} para {1}', de.nome, para.nome)}>
        <Text style={estilos.de}>{de.nome}</Text>
        <Text style={estilos.seta}>→</Text>
        <Text style={estilos.para}>{para.nome}</Text>
      </View>
      <Texto>{terminou ? tr('A mão fica aqui, em {0}.', para.nome) : tr('As teclas acesas mostram a mão em {0}. Toque {1} andando o mínimo.', de.nome, para.nome)}</Texto>
      <Teclado3D notas={todas} pose={{ ...poseNoTeclado(mao, dedos), certas: juntas }} nome={nome} aoTocar={naTela}>
        <Tecladinho notas={todas} alvo={alvo} acertadas={[]} errada={null} nome={nome} acesa={!terminou && juntas.length ? 'escolhida' : tr('a mão está aqui')} aoTocar={naTela} aoSoltar={() => undefined}
          dedos={juntas.length ? null : dedos} />
      </Teclado3D>
      {dedos && <Texto suave>{NUMERO_NA_TECLA}</Texto>}
      <View accessibilityLiveRegion="polite">
        {troca && !viu && <Texto forte>{recadoDaTroca(para.nome, troca)}</Texto>}
        {caminho && <Texto>{caminho}</Texto>}
        {!terminou && <Texto suave>{juntas.length ? tr('{0} de 3 notas. Toque de novo para tirar uma.', juntas.length) : aparelho ? tr('Toque as três juntas no {0}, só com a mão direita.', aparelho) : tr('Na tela, toque as três notas, uma de cada vez.')}</Texto>}
      </View>
      {!terminou && <Botao secundario titulo={tr('Ouvir {0}', de.nome)} onPress={() => soar(de.notas)} />}
      {!terminou && erros > 0 && <Botao secundario titulo={tr('Mostrar a posição')} onPress={() => { setJuntas([]); setViu(true); soar(para.notas); }} />}
      {terminou && <Botao titulo={ultima ? tr('Ver resultado') : tr('Próxima troca')} onPress={() => aoAvancar(notaDaTroca(erros, viu))} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: espaco.m },
  de: { fontFamily: fontes.titulo, fontSize: 28, color: cores.textoSuave },
  seta: { fontFamily: fontes.textoForte, fontSize: 24, color: cores.textoSuave },
  para: { fontFamily: fontes.tituloForte, fontSize: 48, color: cores.primariaTexto },
});
