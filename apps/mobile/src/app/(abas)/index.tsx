import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator } from 'react-native';
import { api, API_URL } from '@/lib/api';
import { Cartao, Tela, Texto } from '@/lib/componentes';

export default function Hoje() {
  const saude = useQuery({ queryKey: ['saude'], queryFn: api.saude });

  return (
    <Tela>
      <Cartao titulo="Bem-vindo ao MyGospelBand">
        <Texto>
          Aqui vão aparecer o seu treino do dia, a próxima escala e quanto a sua equipe está pronta para domingo.
        </Texto>
      </Cartao>
      <Cartao titulo="Servidor">
        {saude.isPending && <ActivityIndicator />}
        {saude.isError && (
          <>
            <Texto>Não consegui falar com o servidor.</Texto>
            <Texto suave>{`Endereço: ${API_URL}`}</Texto>
          </>
        )}
        {saude.data && (
          <>
            <Texto>{saude.data.situacao === 'ok' ? 'Tudo certo.' : 'Funcionando com problemas.'}</Texto>
            <Texto suave>{`Versão ${saude.data.versao} · banco ${saude.data.banco}`}</Texto>
          </>
        )}
      </Cartao>
    </Tela>
  );
}
