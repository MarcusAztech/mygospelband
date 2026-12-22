import type { DadosDoLink } from '@mgb/contratos';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Aviso } from './campos-musica';

const LINKS_POR_VEZ = 40;

/** Botão que pergunta ao site o nome da música de cada link colado sozinho. Some quando não há o que perguntar. */
export function NomesDosLinks({ links, token, aoLer }: { links: string[]; token: string; aoLer: (lidos: DadosDoLink[]) => void }) {
  const ler = useMutation({
    mutationFn: async () => {
      const lidos: DadosDoLink[] = [];
      // De quatro em quatro, para não disparar dezenas de pedidos juntos.
      for (let i = 0; i < Math.min(links.length, LINKS_POR_VEZ); i += 4) {
        lidos.push(...await Promise.all(links.slice(i, i + 4).map((url) => api.lerLink(token, url))));
      }
      return lidos;
    },
    onSuccess: aoLer,
  });
  const naoLidos = (ler.data ?? []).filter((d) => !d.titulo && links.includes(d.url)).length;
  return (
    <>
      {links.length > naoLidos && (
        <Botao secundario titulo={links.length === 1 ? 'Buscar o nome de 1 link' : `Buscar os nomes de ${links.length} links`} onPress={() => ler.mutate()} carregando={ler.isPending} />
      )}
      {ler.isError && <Aviso>{ler.error.message}</Aviso>}
      {naoLidos > 0 && <Aviso>{`${naoLidos === 1 ? '1 link não disse' : `${naoLidos} links não disseram`} o nome da música. Escreva o nome antes do link, na mesma linha.`}</Aviso>}
    </>
  );
}
