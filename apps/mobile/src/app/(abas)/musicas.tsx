import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Cartao, Tela, Texto } from '@/lib/componentes';

const nomeCamada = { nosso: 'Nosso', comunidade: 'Da comunidade', igreja: 'Da igreja' } as const;

export default function Musicas() {
  const musicas = useQuery({ queryKey: ['musicas'], queryFn: api.musicas });

  if (musicas.isPending) return <Tela><ActivityIndicator /></Tela>;
  if (musicas.isError) {
    return <Tela><Cartao titulo="Músicas"><Texto>Não consegui carregar o catálogo.</Texto></Cartao></Tela>;
  }
  if (musicas.data.itens.length === 0) {
    return (
      <Tela>
        <Cartao titulo="Músicas">
          <Texto>O catálogo ainda está vazio. As primeiras músicas vêm com a Igreja Cen.</Texto>
        </Cartao>
      </Tela>
    );
  }
  return (
    <Tela>
      {musicas.data.itens.map((m) => (
        <Cartao key={m.id} titulo={m.titulo}>
          <Texto suave>
            {[m.autores.join(', '), m.tomOriginal && `Tom ${m.tomOriginal}`, m.bpm && `${m.bpm} BPM`, nomeCamada[m.camada]]
              .filter(Boolean)
              .join(' · ')}
          </Texto>
        </Cartao>
      ))}
    </Tela>
  );
}
