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
      () => setAviso({ texto: 'Este aparelho não deixou guardar.', erro: true }),
    );
  };
  const link = atual && linkDaSequencia(API_URL || (typeof window !== 'undefined' ? window.location.origin : ''), atual);
  const mandar = async () => {
    if (!link || !atual) return;
    const mensagem = `Vamos treinar esta sequência: ${atual.acordes}, em ${atual.bpm} BPM. ${link}`;
    if (Platform.OS === 'web') await Linking.openURL(linkWhatsappGrupo(mensagem)).catch(() => undefined);
    else await Share.share({ message: mensagem }).catch(() => undefined);
  };
  if (!atual && !lista.length) return null;
  return (
    <View style={{ gap: espaco.p }}>
      {atual && (
        <Fila>
          <Acao titulo="Guardar esta" aoTocar={() => gravar(guardarSequencia(lista, atual), 'Guardada neste aparelho.')} />
          <Acao titulo="Mandar para a banda" aoTocar={() => void mandar()} />
        </Fila>
      )}
      {aviso && (aviso.erro ? <Aviso>{aviso.texto}</Aviso> : <View accessibilityLiveRegion="polite"><Texto suave>{aviso.texto}</Texto></View>)}
      {lista.length > 0 && (
        <>
          <Texto suave>{apagando ? 'Toque na que você quer apagar:' : 'Guardadas:'}</Texto>
          <Fila>
            {lista.map((s) => (
              <Acao key={`${s.acordes} ${s.compasso}`} alerta={apagando} titulo={`${s.acordes} · ${s.compasso} · ${s.bpm}`} rotulo={`${apagando ? 'Apagar' : 'Abrir'} ${s.acordes}, em ${s.compasso}, ${s.bpm} BPM`}
                aoTocar={() => { if (apagando) gravar(lista.filter((x) => x !== s), 'Apagada.'); else { setAviso(null); aoAbrir(s); } }} />
            ))}
            <Acao titulo={apagando ? 'Pronto' : 'Apagar alguma'} aoTocar={() => { setAviso(null); setApagando(!apagando); }} />
          </Fila>
        </>
      )}
    </View>
  );
}
