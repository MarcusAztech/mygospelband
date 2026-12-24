import { tr } from '@/lib/idioma';
import { SINAIS_DE_SEMPRE, SINAL_VALE_MS, textoDoSinal, type EstadoSinal, type MandarSinal, type ParteMapa } from '@mgb/contratos';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Texto } from '../componentes';
import { Acao, Aviso, Redondo } from '../musicas/campos-musica';
import { cores, espaco, fontes } from '../tema';
import { moverTom } from '../musicas/ajustar-lista';

interface Alvo { token: string | null; igrejaId: string | undefined; cultoId: string | undefined }

const esperar = (ms: number, sinal: AbortSignal) => new Promise<void>((r) => {
  const t = setTimeout(r, ms);
  sinal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true });
});

/** O recado que está valendo agora. Some sozinho; o que chega atrasado, depois de a internet cair, nem aparece. */
function useSinal({ token, igrejaId, cultoId }: Alvo) {
  const [estado, setEstado] = useState<EstadoSinal | null>(null);
  useEffect(() => {
    if (!token || !igrejaId || !cultoId) return;
    const fim = new AbortController();
    const rodar = async () => {
      let vista: string | undefined;
      while (!fim.signal.aborted) {
        try {
          const e = await api.verSinal(token, igrejaId, cultoId, vista, fim.signal);
          if (fim.signal.aborted) return;
          if (e.versao !== vista) setEstado(e);
          vista = e.versao;
        } catch {
          vista = undefined;
          await esperar(3000, fim.signal);
        }
      }
    };
    void rodar();
    return () => { fim.abort(); setEstado(null); };
  }, [token, igrejaId, cultoId]);
  const sinal = estado?.sinal ?? null;
  const falta = sinal ? SINAL_VALE_MS - sinal.haMs : 0;
  useEffect(() => {
    if (falta <= 0) return;
    const t = setTimeout(() => setEstado(null), falta);
    return () => clearTimeout(t);
  }, [estado, falta]);
  return { sinal: falta > 0 ? sinal : null, fechar: () => setEstado(null) };
}

/** Recado rápido de quem lidera, grande na tela de todos. Com `mapa`, a pessoa também pode mandar. */
export function SinalDaBanda({ mapa, tom, combinado, responder, tamanho = 26, ...alvo }: Alvo & {
  /** Partes da música de agora. */
  mapa?: Pick<ParteMapa, 'parte'>[];
  /** Tom em que a pessoa está, para oferecer os que vêm depois dele. */
  tom?: string | null;
  /** Tom do repertório, para poder voltar a ele. */
  combinado?: string | null;
  /** Tamanho da letra do recado, para telas vistas de longe. */
  tamanho?: number;
  /** O que dá para fazer com o recado nesta tela, logo abaixo dele. */
  responder?: (s: NonNullable<EstadoSinal['sinal']>) => ReactNode;
}) {
  const { sinal, fechar } = useSinal(alvo);
  const [aberto, setAberto] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const mandar = async (s: MandarSinal) => {
    const { token, igrejaId, cultoId } = alvo;
    if (!token || !igrejaId || !cultoId) return;
    setAberto(false);
    setFalhou(false);
    // Quem mandou vê o recado chegar do mesmo jeito que os outros: é a prova de que saiu.
    try { await api.mandarSinal(token, igrejaId, cultoId, s); } catch { setFalhou(true); }
  };
  const partes = [...new Set((mapa ?? []).map((p) => p.parte))];
  const tons = tom ? [
    { nome: tr('Sobe meio tom'), tom: moverTom(tom, 1) }, { nome: tr('Sobe um tom'), tom: moverTom(tom, 2) }, { nome: tr('Desce um tom'), tom: moverTom(tom, -2) },
    ...(combinado && combinado !== tom ? [{ nome: tr('Volta ao combinado'), tom: combinado }] : []),
  ] : [];
  return (
    <View style={{ gap: espaco.p }}>
      <View accessibilityLiveRegion="assertive">
        {sinal && (
          <View style={estilos.sinal}>
            <View style={{ flex: 1 }}>
              <Text style={[estilos.texto, { fontSize: tamanho }]}>{textoDoSinal(sinal)}</Text>
              {sinal.por && <Text style={estilos.quem}>{sinal.por.nome.split(' ')[0]}</Text>}
            </View>
            <Redondo rotulo={tr('Fechar o recado')} texto="✕" aoTocar={fechar} />
          </View>
        )}
      </View>
      {sinal && responder?.(sinal)}
      {falhou && <Aviso>{tr('O recado não saiu. Confira a internet.')}</Aviso>}
      {mapa && <View style={{ alignItems: 'flex-start' }}><Acao titulo={aberto ? tr('Fechar os recados') : tr('Avisar a banda')} aoTocar={() => { setAberto((a) => !a); setFalhou(false); }} /></View>}
      {mapa && aberto && (
        <>
          <View style={estilos.fila}>
            {partes.map((parte) => <Acao key={parte} titulo={parte} rotulo={tr('Avisar: {0}', textoDoSinal({ tipo: 'parte', parte }))} aoTocar={() => void mandar({ tipo: 'parte', parte })} />)}
            {SINAIS_DE_SEMPRE.map((tipo) => <Acao key={tipo} titulo={textoDoSinal({ tipo })} rotulo={tr('Avisar: {0}', textoDoSinal({ tipo }))} aoTocar={() => void mandar({ tipo })} />)}
            {tons.map((t) => <Acao key={t.nome} titulo={`${t.nome}: ${t.tom}`} rotulo={tr('Avisar: {0}, para {1}', t.nome, t.tom)} aoTocar={() => void mandar({ tipo: 'tom', tom: t.tom })} />)}
          </View>
          <Texto suave>{tr('Aparece por alguns segundos para quem está em Acompanhar, na faixa guia ou no controle do telão.')}</Texto>
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  sinal: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, padding: espaco.p, paddingLeft: espaco.m, borderRadius: 16, backgroundColor: cores.primaria },
  texto: { fontFamily: fontes.titulo, color: cores.sobrePrimaria },
  quem: { fontFamily: fontes.texto, fontSize: 14, color: cores.sobrePrimaria },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
