import { tr } from '@/lib/idioma';
import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';
import { armazenamento } from '../armazenamento';
import { Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';

export interface AvisoDeGuardar { texto: string; erro?: boolean }

/** O que muda de uma coisa guardada para outra. Constante, fora do componente. */
export interface TipoGuardado<T extends { nome: string }> {
  chave: string;
  titulo: string;
  /** "Nome da música", "Guardar esta música", "músicas". */
  doNome: string; guardarEsta: string; varias: string;
  maximo: number;
  ler: (texto: string | null) => T[];
  escrever: (lista: T[]) => string;
  guardar: (lista: T[], nova: T) => T[] | null;
}

/** Dar nome, guardar neste aparelho, abrir outra e apagar. `atual` nulo: ainda não há o que guardar, só o que abrir. */
export function Guardados<T extends { nome: string }>({ tipo, atual, aoAbrir, acoes }: {
  tipo: TipoGuardado<T>; atual: Omit<T, 'nome'> | null; aoAbrir: (item: T) => void; acoes?: (nome: string, avisar: (a: AvisoDeGuardar | null) => void) => ReactNode;
}) {
  const [lista, setLista] = useState<T[]>([]);
  const [nome, setNome] = useState('');
  const [apagando, setApagando] = useState(false);
  const [aviso, setAviso] = useState<AvisoDeGuardar | null>(null);
  useEffect(() => {
    let aqui = true;
    void armazenamento.ler(tipo.chave).catch(() => null).then((t) => { if (aqui) setLista(tipo.ler(t)); });
    return () => { aqui = false; };
  }, [tipo]);
  const gravar = (nova: T[], feito: string) => {
    armazenamento.gravar(tipo.chave, tipo.escrever(nova)).then(
      () => { setLista(nova); setAviso({ texto: feito }); if (!nova.length) setApagando(false); },
      () => setAviso({ texto: tr('Este aparelho não deixou guardar.'), erro: true }),
    );
  };
  const guardar = () => {
    if (!nome.trim()) return setAviso({ texto: tr('Escreva um nome para guardar.'), erro: true });
    const nova = tipo.guardar(lista, { ...atual, nome } as T);
    if (nova) gravar(nova, tr('{0} está guardada neste aparelho.', nome.trim()));
    else setAviso({ texto: tr('Já são {0} {1}. Apague uma para guardar esta.', tipo.maximo, tipo.varias), erro: true });
  };
  if (!atual && !lista.length && !aviso) return null;
  return (
    <Cartao titulo={tipo.titulo}>
      <Texto suave>{tr('Ficam só neste aparelho.{0}', atual ? tr(' Guardar com o mesmo nome troca a antiga.') : '')}</Texto>
      {atual && (
        <>
          <Campo value={nome} onChangeText={setNome} placeholder={tipo.doNome} accessibilityLabel={tipo.doNome} maxLength={60} />
          <Fila>
            <Acao titulo={tipo.guardarEsta} aoTocar={guardar} />
            {acoes?.(nome, setAviso)}
          </Fila>
        </>
      )}
      {aviso && (aviso.erro ? <Aviso>{aviso.texto}</Aviso> : <View accessibilityLiveRegion="polite"><Texto suave>{aviso.texto}</Texto></View>)}
      {lista.length > 0 && (
        <>
          <Texto suave>{apagando ? tr('Toque na que você quer apagar:') : tr('Toque para abrir:')}</Texto>
          <Fila>
            {lista.map((m) => (
              <Acao key={m.nome} alerta={apagando} titulo={m.nome} rotulo={`${apagando ? tr('Apagar') : tr('Abrir')} ${m.nome}`}
                aoTocar={() => { if (apagando) gravar(lista.filter((x) => x !== m), tr('{0} foi apagada.', m.nome)); else { setAviso(null); setNome(m.nome); aoAbrir(m); } }} />
            ))}
            <Acao titulo={apagando ? tr('Pronto') : tr('Apagar alguma')} aoTocar={() => { setAviso(null); setApagando(!apagando); }} />
          </Fila>
        </>
      )}
    </Cartao>
  );
}
