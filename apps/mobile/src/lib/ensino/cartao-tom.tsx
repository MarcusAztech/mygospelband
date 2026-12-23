import type { PerguntaTonica } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { AcordeAndando } from './acorde-andando';
import { acertou, conferirTom, nomeDoTom, notaDoNome, somDaConferencia, type TomDito } from './achar-tom';
import { useMidi } from './midi';
import { tocarNota, tocarSons } from './som';
import { Tecladinho } from './tecladinho';

/** Uma oitava basta: o que vale é o nome da nota. */
const OITAVA = Array.from({ length: 12 }, (_, i) => 60 + i);

/** Ouvir a melodia, procurar a nota em que ela descansa e só então responder. Procurar não custa nota. */
export function CartaoTom({ p, perguntaModo, etapa, total, dito, aoResponder, aoAvancar }: {
  p: PerguntaTonica; perguntaModo: boolean; etapa: number; total: number; dito: TomDito | null;
  aoResponder: (t: TomDito) => void; aoAvancar: () => void;
}) {
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const [nota, setNota] = useState<number | null>(null);
  const [menor, setMenor] = useState<boolean | null>(perguntaModo ? null : false);
  const parar = useRef<(() => void) | null>(null);
  const teclas = useRef(new Map<number, () => void>());
  useEffect(() => () => parar.current?.(), []);

  const tocar = (sons: PerguntaTonica['melodia']) => {
    parar.current?.();
    parar.current = tocarSons(sons);
    if (parar.current) setOuviu(true);
    else setSemSom(true);
  };
  const soltar = (n: number) => { teclas.current.get(n)?.(); teclas.current.delete(n); };
  const tecla = (n: number, comSom: boolean) => {
    if (comSom) { soltar(n); teclas.current.set(n, tocarNota(n, 1.6)); }
    if (dito === null && ouviu) setNota(n % 12);
  };
  // O teclado ligado por cabo já faz o próprio som.
  const { aparelho } = useMidi((e) => { if (e.tipo === 'toque') tecla(e.nota, false); }, ['teclado'], { semPedir: true });

  const escolha: TomDito | null = nota === null || menor === null ? null : { tonica: nota, menor };
  // O teclado mostra um pouco mais de uma oitava: a mesma nota acende nas duas.
  const naTela = (c: number) => [60 + c, 72 + c];
  const certo = dito !== null && acertou(p, dito);
  const nome = (n: number) => notaDoNome({ tonica: n % 12, menor: dito ? p.menor : menor === true });
  return (
    <Cartao titulo={`Melodia ${etapa + 1} de ${total}`}>
      <Texto forte>Em que tom estão cantando?</Texto>
      <Botao variante="ambar" titulo={ouviu ? 'Ouvir de novo' : 'Ouvir a melodia'} onPress={() => tocar(p.melodia)} />
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.</Aviso>}
      {dito === null && (
        <Texto suave>
          {ouviu ? `Procure no teclado${aparelho ? ` (na tela ou no ${aparelho})` : ''} ou no seu instrumento a nota em que a melodia descansa. Procurar não tira ponto.` : 'Ouça antes de responder. Pode repetir quantas vezes quiser.'}
        </Texto>
      )}
      <Tecladinho notas={OITAVA} nome={nome} aoTocar={(n) => tecla(n, true)} aoSoltar={soltar}
        alvo={dito === null && nota !== null ? naTela(nota) : []}
        acertadas={dito ? naTela(p.tonica) : []} errada={dito && dito.tonica !== p.tonica ? 60 + dito.tonica : null} />
      {dito === null && perguntaModo && (
        <View style={{ gap: espaco.p }}>
          <Texto suave>E o acorde de casa, é maior ou menor?</Texto>
          <Pilulas opcoes={[{ valor: 'maior', rotulo: 'Maior' }, { valor: 'menor', rotulo: 'Menor' }]} valor={menor === null ? '' : menor ? 'menor' : 'maior'}
            aoEscolher={(v) => setMenor(v === 'menor')} />
        </View>
      )}
      {dito === null && (
        <Botao titulo={escolha ? `É ${nomeDoTom(escolha)}` : perguntaModo && nota !== null ? 'Diga se é maior ou menor' : 'Escolha a nota no teclado'}
          desabilitado={!escolha} onPress={() => { if (escolha) { parar.current?.(); aoResponder(escolha); } }} />
      )}
      {dito !== null && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Text style={[estilos.marca, { color: certo ? cores.certo : cores.alerta }]}>{certo ? '✓ Certo' : '✕ Ainda não'}</Text>
          <Texto forte>{conferirTom(p, dito)}</Texto>
          <Botao secundario titulo={`Ouvir chegando em ${p.tomFalado}`} onPress={() => tocar(somDaConferencia(p.melodia, p))} />
          {!certo && <Botao secundario titulo={`Ouvir chegando em ${nomeDoTom(dito)}, a sua resposta`} onPress={() => tocar(somDaConferencia(p.melodia, dito))} />}
          <Texto suave>{`O acorde de casa é ${p.tom}.`}</Texto>
          <AcordeAndando acorde={p.tom} tocando={false} />
          <Botao titulo={etapa + 1 < total ? 'Próxima melodia' : 'Ver resultado'} onPress={aoAvancar} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({ marca: { fontFamily: fontes.textoForte, fontSize: 16 } });
