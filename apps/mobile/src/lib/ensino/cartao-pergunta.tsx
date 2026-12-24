import { tr } from '@/lib/idioma';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { sinalDaOpcao } from '@/lib/ensino/treino-ouvido';
import { Aviso } from '@/lib/musicas/campos-musica';
import { cores, espaco, fontes, raio } from '@/lib/tema';

const MARCA = { certa: '✓', errada: '✕' };

/** O que toda pergunta de escolher tem na tela. */
export interface PerguntaNaTela { pergunta: string; contexto?: string; opcoes: { rotulo: string }[]; certa: number; explicacao: string }

/**
 * Pergunta de ouvido: ouvir, escolher e, depois da resposta, comparar o som das opções. `tocarOpcao` devolve como parar, ou nulo sem som.
 * Sem `tocarOpcao`, a pergunta é só de ler: responde na hora e as opções não tocam.
 */
export function CartaoPergunta({ p, tocarOpcao, etapa, total, resposta, aoResponder, aoAvancar, depois }: {
  p: PerguntaNaTela; tocarOpcao?: (opcao: number) => (() => void) | null; etapa: number; total: number; resposta: number | null;
  aoResponder: (opcao: number) => void; aoAvancar: () => void;
  /** O que mostrar junto da explicação, já respondida. */
  depois?: ReactNode;
}) {
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const fechada = tocarOpcao ? !ouviu : resposta !== null;
  const tocar = (opcao: number) => {
    parar.current?.();
    parar.current = tocarOpcao!(opcao);
    if (parar.current) setOuviu(true);
    else setSemSom(true);
  };

  return (
    <Cartao titulo={tr('Pergunta {0} de {1}', etapa + 1, total)}>
      <Texto forte>{p.pergunta}</Texto>
      {!!p.contexto && <Texto suave>{p.contexto}</Texto>}
      {tocarOpcao && <Botao variante="ambar" titulo={ouviu ? tr('Ouvir de novo') : tr('Ouvir')} onPress={() => tocar(p.certa)} />}
      {semSom && <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.')}</Aviso>}
      <View style={estilos.opcoes}>
        {p.opcoes.map((o, i) => {
          const sinal = sinalDaOpcao(p, resposta, i);
          const estado = sinal === 'certa' ? ', a certa' : sinal === 'errada' ? tr(', a sua resposta, errada') : '';
          return (
            <Pressable key={o.rotulo} accessibilityRole="button" disabled={fechada} aria-disabled={fechada}
              accessibilityLabel={resposta === null ? o.rotulo : `${tocarOpcao ? tr('Ouvir ') : ''}${o.rotulo}${estado}`}
              onPress={() => (resposta === null ? aoResponder(i) : tocar(i))}
              style={({ pressed }) => [estilos.opcao, fechada && !sinal && { opacity: 0.5 }, sinal && estilos[sinal], pressed && { backgroundColor: cores.primariaClara }]}>
              <Text style={estilos.rotulo}>{o.rotulo}</Text>
              {sinal && <Text style={[estilos.marca, { color: sinal === 'certa' ? cores.certo : cores.alerta }]}>{MARCA[sinal]}</Text>}
            </Pressable>
          );
        })}
      </View>
      {tocarOpcao && !ouviu && !semSom && <Texto suave>{tr('Ouça antes de responder. Pode repetir quantas vezes quiser.')}</Texto>}
      {resposta !== null && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{`${resposta === p.certa ? tr('Isso!') : tr('Quase.')} ${p.explicacao}`}</Texto>
          {tocarOpcao && <Texto suave>{tr('Toque nas opções para comparar o som de cada uma.')}</Texto>}
          {depois}
          <Botao titulo={etapa + 1 < total ? tr('Próxima pergunta') : tr('Ver resultado')} onPress={aoAvancar} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  opcoes: { gap: espaco.p },
  opcao: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
  },
  certa: { borderColor: cores.certo },
  errada: { borderColor: cores.alerta },
  rotulo: { flexShrink: 1, fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  marca: { fontFamily: fontes.textoForte, fontSize: 18 },
});
