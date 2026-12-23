import { Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { faseEm, NIVEIS_DE_FOLEGO, type NivelDeFolego, roteiroDoFolego, sonsDoFolego } from '@/lib/ensino/respirar';
import { tocarSons } from '@/lib/ensino/som';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

const NIVEIS = Object.keys(NIVEIS_DE_FOLEGO) as NivelDeFolego[];
const TEXTO = { puxe: 'Puxe o ar', solte: 'Solte em "sss"', descanse: 'Respire normal' };
const [MENOR, MAIOR] = [110, 200];

/** Fôlego para cantar: o círculo enche e esvazia, com um som a cada mudança. Não pede login, microfone nem internet. */
export default function TelaRespirar() {
  const [nivel, setNivel] = useState<NivelDeFolego>('curto');
  const [agora, setAgora] = useState<{ fase: number; conta: number } | null>(null);
  const [acabou, setAcabou] = useState(false);
  const fases = useMemo(() => roteiroDoFolego(nivel), [nivel]);
  const parar = useRef<(() => void) | null>(null);
  const calar = useCallback(() => { parar.current?.(); parar.current = null; setAgora(null); }, []);
  useEffect(() => () => parar.current?.(), []);

  const comecar = () => {
    calar();
    setAcabou(false);
    // Sem som, a tela guia sozinha.
    const calarSons = tocarSons(sonsDoFolego(fases));
    const inicio = performance.now() + 50;
    const ver = () => {
      const onde = faseEm(fases, (performance.now() - inicio) / 1000);
      if (onde) return setAgora((a) => (a?.fase === onde.fase && a.conta === onde.conta ? a : onde));
      clearInterval(relogio);
      parar.current = calarSons;
      setAgora(null);
      setAcabou(true);
    };
    const relogio = setInterval(ver, 100);
    parar.current = () => { clearInterval(relogio); calarSons?.(); };
    ver();
  };

  const fase = agora && fases[agora.fase]!;
  const cheio = !fase ? 0 : fase.tipo === 'puxe' ? agora.conta / fase.dura : fase.tipo === 'solte' ? 1 - agora.conta / fase.dura : 0;
  const tamanho = MENOR + (MAIOR - MENOR) * cheio;
  const volta = agora ? Math.floor(agora.fase / 3) + 1 : 0;
  const voltas = NIVEIS_DE_FOLEGO[nivel].soltar.length;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Respirar para cantar', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!agora && (
        <Cartao titulo="Fôlego para a frase inteira">
          <Texto>Puxe o ar pela barriga, sem levantar os ombros. Depois solte em "sss", sempre com a mesma força, até a contagem acabar.</Texto>
          <Pilulas valor={nivel} aoEscolher={(n) => { setNivel(n); setAcabou(false); }} opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: NIVEIS_DE_FOLEGO[n].nome }))} />
          <Texto suave>{`São ${voltas} voltas, soltando o ar por ${NIVEIS_DE_FOLEGO[nivel].soltar.join(', ').replace(/, (\d+)$/, ' e $1')} segundos. Dá para fazer de olho fechado: um som avisa cada mudança.`}</Texto>
          <Botao variante="ambar" titulo={acabou ? 'Fazer de novo' : 'Começar'} onPress={comecar} />
          <Texto suave>Se ficar tonto, pare e respire normal. Acabou o ar antes da contagem? Tudo bem, espere a próxima volta.</Texto>
        </Cartao>
      )}
      {acabou && !agora && <TicoDiz humor="sorrindo">Pronto. Agora cante uma frase comprida e repare se sobra ar no fim.</TicoDiz>}
      {agora && fase && (
        <Cartao titulo={`Volta ${volta} de ${voltas}`}>
          <View style={estilos.palco}>
            <View style={[estilos.circulo, { width: tamanho, height: tamanho, borderRadius: tamanho / 2 }, fase.tipo === 'descanse' && { backgroundColor: cores.primariaClara }]}>
              <Text style={[estilos.numero, fase.tipo === 'descanse' && { color: cores.primariaTexto }]}>{agora.conta}</Text>
            </View>
          </View>
          <Text style={estilos.frase} accessibilityLiveRegion="polite">{TEXTO[fase.tipo]}</Text>
          <Texto suave>{`Por ${fase.dura} segundos.`}</Texto>
          <Botao secundario titulo="Parar" onPress={calar} />
        </Cartao>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  palco: { height: MAIOR + espaco.g, alignItems: 'center', justifyContent: 'center' },
  circulo: { alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primaria },
  numero: { fontFamily: fontes.tituloForte, fontSize: 56, color: cores.sobrePrimaria },
  frase: { fontFamily: fontes.titulo, fontSize: 26, color: cores.texto, textAlign: 'center' },
});
