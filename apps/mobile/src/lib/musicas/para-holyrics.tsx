import { tr } from '@/lib/idioma';
import { useMutation } from '@tanstack/react-query';
import { baixar } from '../baixar';
import { Texto } from '../componentes';
import { temArquivos } from './arquivo-partitura';
import { Acao, Aviso } from './campos-musica';

/** Baixa as letras no arquivo que o Holyrics lê e ensina onde abrir. `nome` vai sem a extensão. */
export function ParaHolyrics({ titulo, nome, juntar }: { titulo: string; nome: string; juntar: () => Promise<unknown[]> }) {
  const baixa = useMutation({
    // Sem internet, o react-query deixaria o pedido parado sem dizer nada.
    networkMode: 'always',
    mutationFn: async () => {
      const musicas = await juntar();
      if (musicas.length > 0) baixar(JSON.stringify(musicas, null, 2), `${nome}.json`, 'application/json');
      return musicas.length;
    },
  });
  if (!temArquivos) return null;
  return (
    <>
      <Acao titulo={baixa.isPending ? tr('Juntando as letras…') : titulo} aoTocar={() => { if (!baixa.isPending) baixa.mutate(); }} />
      {baixa.isError && <Aviso>{baixa.error.message}</Aviso>}
      {baixa.data === 0 && <Texto suave>{tr('Ainda não há letras guardadas para levar.')}</Texto>}
      {!!baixa.data && (
        <Texto suave>
          {tr('Arquivo baixado com {0} {1}. No Holyrics, abra Músicas, Importar, Outros, "Holyrics File JSON" e escolha o arquivo. Antes, faça uma cópia de segurança do Holyrics: música com o mesmo nome pode ser trocada ou repetida, conforme a configuração dele.', baixa.data, baixa.data === 1 ? tr('música') : tr('músicas'))}
        </Texto>
      )}
    </>
  );
}
