import { tr } from '@/lib/idioma';
import type { FraseDeOuvido } from '@mgb/contratos';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { cores, espaco, fontes, raio } from '../tema';
import { TicoDiz } from '../tico';
import { ajusteDe, alturaDe } from './altura';
import { nomeNota } from './avaliacao';
import type { AoQuadro } from './entrada-microfone';
import { quadroDaFrase } from './frase-no-instrumento';
import { COMECO } from './ler-notas';
import { useMidi } from './midi';
import { TrechoNoInstrumento } from './no-instrumento';
import { brilho, OuvinteNotas, volume } from './ouvido';
import { dicaDaVez, duracaoDaFrase, type EntradaDaFrase, notaDaFrase, responderFrase, sonsDaFrase } from './repetir';
import { tocarNota, tocarSons } from './som';
import { Tecladinho } from './tecladinho';

/** O baixo precisa do trecho maior; o violão usa só o fim dele. */
export const TRECHO_DA_FRASE = 8192;
const AJUSTES = { cordas: ajusteDe([40]), baixo: ajusteDe([28]) };

/** Ouvir uma frase curta e tocar de volta. O microfone fica com a tela, para não religar a cada frase: ele chega por `quadro`. */
export function RepetirFrase({ frase, entrada, ouvindo, quadro, titulo, ultima, aoTerminar }: {
  frase: FraseDeOuvido; entrada: EntradaDaFrase; ouvindo: boolean; quadro: RefObject<AoQuadro | null>;
  titulo: string; ultima: boolean; aoTerminar: (nota: number) => void;
}) {
  const { notas, tomFalado } = frase;
  const [resposta, setResposta] = useState(COMECO);
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const pararFrase = useRef<(() => void) | null>(null);
  const pararTecla = useRef(new Map<number, () => void>());
  const mudoAte = useRef(0);
  const ouvinte = useRef(new OuvinteNotas());
  const terminou = resposta.em === notas.length;

  const calar = () => { pararFrase.current?.(); pararFrase.current = null; };
  useEffect(() => () => pararFrase.current?.(), []);
  const ouvir = () => {
    calar();
    pararFrase.current = tocarSons(sonsDaFrase(notas));
    if (!pararFrase.current) { setSemSom(true); return; }
    // O microfone não pode ouvir a frase que o próprio app toca.
    mudoAte.current = performance.now() + duracaoDaFrase(notas);
    setOuviu(true);
  };
  const responder = (n: number) => setResposta((e) => responderFrase(e, n, notas, entrada));
  const tocarTecla = (n: number, comSom: boolean) => {
    if (!ouviu) return;
    calar();
    if (comSom) { pararTecla.current.get(n)?.(); pararTecla.current.set(n, tocarNota(n, 1.2)); }
    responder(n);
  };
  // O teclado ligado por cabo já faz o próprio som.
  const { aparelho } = useMidi((e) => { if (e.tipo === 'toque' && entrada === 'teclado') tocarTecla(e.nota, false); }, ['teclado'], { semPedir: true });

  const ajuste = entrada === 'teclado' ? null : AJUSTES[entrada];
  useEffect(() => {
    if (!ajuste || !ouvindo) return;
    ouvinte.current = new OuvinteNotas((ajuste.tamanho / 44_100) * 1000);
    const ouvirNota: AoQuadro = (buf, taxa, t) => {
      if (!ouviu || terminou || t < mudoAte.current) return;
      const fim = buf.subarray(buf.length - 1024);
      const nota = ouvinte.current.quadro(t, alturaDe(buf, taxa, ajuste), volume(fim), brilho(fim));
      if (nota !== null) setResposta((e) => responderFrase(e, nota, notas, entrada));
    };
    quadro.current = ouvirNota;
    return () => { if (quadro.current === ouvirNota) quadro.current = null; };
  }, [ajuste, ouvindo, ouviu, terminou, notas, entrada, quadro]);

  const nota = notaDaFrase(resposta);
  const quadroNoInstrumento = useMemo(() => quadroDaFrase(notas, entrada), [notas, entrada]);
  const onde = entrada !== 'teclado' ? tr('Toque na região do braço que preferir.') : aparelho ? tr('Toque no {0} ou na tela.', aparelho) : tr('Toque na tela.');
  const daVez = notas[resposta.em];
  const nomes = new Map(notas.map((n) => [n.midi % 12, n.nome]));
  const nome = (n: number) => nomes.get(n % 12) ?? nomeNota(n);
  // A primeira é dada; as outras só aparecem no segundo erro.
  const mostrar = ouviu && daVez && (resposta.em === 0 || resposta.erros > 1) ? [daVez.midi] : [];
  return (
    <Cartao titulo={titulo}>
      <Texto forte>{tr('Ouça a frase e toque de volta, sem pressa.')}</Texto>
      <Texto suave>{tr('Tom de {0}. {1}', tomFalado, onde)}</Texto>
      {!(terminou && quadroNoInstrumento) && <Botao variante="ambar" titulo={ouviu ? tr('Ouvir de novo') : tr('Ouvir a frase')} onPress={ouvir} />}
      {semSom && <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para treinar o ouvido.')}</Aviso>}
      <View style={estilos.notas} role="img" accessibilityLabel={tr('{0} de {1} notas achadas', resposta.em, notas.length)}>
        {notas.map((n, i) => {
          const achada = i < resposta.em;
          return (
            <View key={i} style={[estilos.nota, i === resposta.em && ouviu && estilos.vez, achada && (resposta.deprimeira[i] ? estilos.certa : estilos.tropeco)]}>
              <Text style={estilos.nome}>{achada ? n.nome : '?'}</Text>
              {achada && <Text style={[estilos.sinal, { color: resposta.deprimeira[i] ? cores.certo : cores.alerta }]}>{resposta.deprimeira[i] ? '✓' : '○'}</Text>}
            </View>
          );
        })}
      </View>
      {ouviu && !terminou && <View accessibilityLiveRegion="polite"><Texto suave>{dicaDaVez(resposta, notas, entrada)}</Texto></View>}
      {entrada === 'teclado' && !terminou && (
        <Tecladinho notas={notas.map((n) => n.midi)} alvo={mostrar} acertadas={[]} errada={resposta.errada} nome={nome} aoTocar={(n) => tocarTecla(n, true)}
          aoSoltar={(n) => { pararTecla.current.get(n)?.(); pararTecla.current.delete(n); }} />
      )}
      {!ouviu && !semSom && <Texto suave>{tr('Ouça antes de tocar. Pode repetir quantas vezes quiser.')}</Texto>}
      {terminou && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <TicoDiz humor={nota >= 75 ? 'animado' : 'desconfiado'}>
            {tr('Nota {0}. {1}', nota, nota === 100 ? tr('Tudo de primeira.') : tr('O ○ marca as que você achou depois de errar.'))}
          </TicoDiz>
          {quadroNoInstrumento && (
            <>
              <Texto forte>{tr('A frase no instrumento')}</Texto>
              {entrada !== 'teclado' && <Texto suave>{tr('Um lugar para tocar. O seu também vale.')}</Texto>}
              <TrechoNoInstrumento quadro={quadroNoInstrumento} nome={nome} titulo={tr('Ouvir a frase')} />
            </>
          )}
          <Botao titulo={ultima ? tr('Ver resultado') : tr('Próxima frase')} onPress={() => aoTerminar(nota)} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  notas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, justifyContent: 'center' },
  nota: { minWidth: 48, minHeight: 56, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderRadius: raio.campo, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  vez: { borderColor: cores.primaria },
  certa: { borderColor: cores.certo },
  tropeco: { borderColor: cores.alerta },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  sinal: { fontFamily: fontes.textoForte, fontSize: 14 },
});
