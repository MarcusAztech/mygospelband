import { tr } from '@/lib/idioma';
import { useEffect, useState } from 'react';
import { Linking, Platform, Share, View } from 'react-native';
import { API_URL } from '../api';
import { armazenamento } from '../armazenamento';
import { Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { linkWhatsappGrupo } from '../mensagem-culto';
import { espaco } from '../tema';
import { guardarSequencia, lerGuardadas, linkDaSequencia, type SequenciaGuardada } from './sequencias-guardadas';

const CHAVE = 'mgb.sequencias';

/** Guardar a sequência neste aparelho, abrir uma guardada e mandar o link para a banda. */
export function GuardarSequencia({ atual, aoAbrir }: { /** Nulo enquanto não há acordes. */ atual: SequenciaGuardada | null; aoAbrir: (s: SequenciaGuardada) => void }) {
  const [lista, setLista] = useState<SequenciaGuardada[]>([]);
  const [apagando, setApagando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  useEffect(() => {
    let aqui = true;
    void armazenamento.ler(CHAVE).catch(() => null).then((t) => { if (aqui) setLista(lerGuardadas(t)); });
    return () => { aqui = false; };
  }, []);
  const gravar = (nova: SequenciaGuardada[], feito: string) => {
    armazenamento.gravar(CHAVE, JSON.stringify(nova)).then(
      () => { setLista(nova); setAviso({ texto: feito }); if (!nova.length) setApagando(false); },
      () => setAviso({ texto: tr('Este aparelho não deixou guardar.'), erro: true }),
    );
  };
  const link = atual && linkDaSequencia(API_URL || (typeof window !== 'undefined' ? window.location.origin : ''), atual);
  const mandar = async () => {
    if (!link || !atual) return;
    const mensagem = tr('Vamos treinar esta sequência: {0}, em {1} BPM. {2}', atual.acordes, atual.bpm, link);
    if (Platform.OS === 'web') await Linking.openURL(linkWhatsappGrupo(mensagem)).catch(() => undefined);
    else await Share.share({ message: mensagem }).catch(() => undefined);
  };
  if (!atual && !lista.length) return null;
  return (
    <View style={{ gap: espaco.p }}>
      {atual && (
        <Fila>
          <Acao titulo={tr('Guardar esta')} aoTocar={() => gravar(guardarSequencia(lista, atual), tr('Guardada neste aparelho.'))} />
          <Acao titulo={tr('Mandar para a banda')} aoTocar={() => void mandar()} />
        </Fila>
      )}
      {aviso && (aviso.erro ? <Aviso>{aviso.texto}</Aviso> : <View accessibilityLiveRegion="polite"><Texto suave>{aviso.texto}</Texto></View>)}
      {lista.length > 0 && (
        <>
          <Texto suave>{apagando ? tr('Toque na que você quer apagar:') : tr('Guardadas:')}</Texto>
          <Fila>
            {lista.map((s) => (
              <Acao key={`${s.acordes} ${s.compasso}`} alerta={apagando} titulo={`${s.acordes} · ${s.compasso} · ${s.bpm}`} rotulo={tr('{0} {1}, em {2}, {3} BPM', apagando ? tr('Apagar') : tr('Abrir'), s.acordes, s.compasso, s.bpm)}
                aoTocar={() => { if (apagando) gravar(lista.filter((x) => x !== s), tr('Apagada.')); else { setAviso(null); aoAbrir(s); } }} />
            ))}
            <Acao titulo={apagando ? tr('Pronto') : tr('Apagar alguma')} aoTocar={() => { setAviso(null); setApagando(!apagando); }} />
          </Fila>
        </>
      )}
    </View>
  );
}
