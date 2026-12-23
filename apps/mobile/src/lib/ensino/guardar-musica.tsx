import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { armazenamento } from '../armazenamento';
import { Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { ABA_BLOQUEADA, abrirFolha } from '../musicas/imprimir';
import type { MusicaMontada } from './bateria-na-musica';
import { folhaDaMusica } from './folha-da-musica';
import { escreverMusicas, guardarMusica, lerMusicas, MAXIMO_DE_MUSICAS, type MusicaGuardada } from './musicas-guardadas';

const CHAVE = 'mgb.musicas-montadas';

/** Dar nome à música montada, guardar neste aparelho e abrir outra. */
export function GuardarMusica({ atual, aoAbrir }: { atual: MusicaMontada; aoAbrir: (m: MusicaMontada) => void }) {
  const [lista, setLista] = useState<MusicaGuardada[]>([]);
  const [nome, setNome] = useState('');
  const [apagando, setApagando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  useEffect(() => {
    let aqui = true;
    void armazenamento.ler(CHAVE).catch(() => null).then((t) => { if (aqui) setLista(lerMusicas(t)); });
    return () => { aqui = false; };
  }, []);
  const gravar = (nova: MusicaGuardada[], feito: string) => {
    armazenamento.gravar(CHAVE, escreverMusicas(nova)).then(
      () => { setLista(nova); setAviso({ texto: feito }); if (!nova.length) setApagando(false); },
      () => setAviso({ texto: 'Este aparelho não deixou guardar.', erro: true }),
    );
  };
  const guardar = () => {
    if (!nome.trim()) return setAviso({ texto: 'Escreva um nome para guardar.', erro: true });
    const nova = guardarMusica(lista, { nome, ...atual });
    if (nova) gravar(nova, `${nome.trim()} está guardada neste aparelho.`);
    else setAviso({ texto: `Já são ${MAXIMO_DE_MUSICAS} músicas. Apague uma para guardar esta.`, erro: true });
  };
  return (
    <Cartao titulo="Minhas músicas">
      <Texto suave>Ficam só neste aparelho. Guardar com o mesmo nome troca a antiga.</Texto>
      <Campo value={nome} onChangeText={setNome} placeholder="Nome da música" accessibilityLabel="Nome da música" maxLength={60} />
      <Fila>
        <Acao titulo="Guardar esta música" aoTocar={guardar} />
        {Platform.OS === 'web' && <Acao titulo="Imprimir a folha" rotulo="Imprimir a folha com os acordes de cada compasso" aoTocar={() => setAviso(abrirFolha(folhaDaMusica(nome, atual)) ? null : { texto: ABA_BLOQUEADA, erro: true })} />}
      </Fila>
      {aviso && (aviso.erro ? <Aviso>{aviso.texto}</Aviso> : <View accessibilityLiveRegion="polite"><Texto suave>{aviso.texto}</Texto></View>)}
      {lista.length > 0 && (
        <>
          <Texto suave>{apagando ? 'Toque na que você quer apagar:' : 'Toque para abrir:'}</Texto>
          <Fila>
            {lista.map((m) => (
              <Acao key={m.nome} alerta={apagando} titulo={m.nome} rotulo={`${apagando ? 'Apagar' : 'Abrir'} ${m.nome}`}
                aoTocar={() => { if (apagando) gravar(lista.filter((x) => x !== m), `${m.nome} foi apagada.`); else { setAviso(null); setNome(m.nome); aoAbrir({ partes: m.partes, bpm: m.bpm, compasso: m.compasso }); } }} />
            ))}
            <Acao titulo={apagando ? 'Pronto' : 'Apagar alguma'} aoTocar={() => { setAviso(null); setApagando(!apagando); }} />
          </Fila>
        </>
      )}
    </Cartao>
  );
}
