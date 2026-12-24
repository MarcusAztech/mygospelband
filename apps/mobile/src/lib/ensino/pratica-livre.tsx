import { tr } from '@/lib/idioma';
import type { NivelOuvido, PraticaLivre } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { useSessao } from '../sessao';
import { CHAVES_DA_PRATICA } from './dia';
import { filaDeNotas } from './fila-de-notas';
import { NotasEsperando } from './guardar-nota';
import { voltaParaMusica, type MusicaDeOrigem } from './musica-pedida';
import { SeguirTreino } from './treino-de-hoje';

/** Guarda a nota de uma prática fora das aulas, para contar no treino do dia. */
export function useGuardarPratica(tipo: PraticaLivre, nivel?: NivelOuvido) {
  const { token } = useSessao();
  const cliente = useQueryClient();
  return useMutation({
    networkMode: 'always', // sem internet também roda: a nota fica no aparelho
    mutationFn: (nota: number) => filaDeNotas.enviarOuGuardar(token!, 'livre', [], { tipo, nota, ...(nivel ? { nivel } : {}) }),
    onSuccess: (chegou) => chegou && Promise.all(CHAVES_DA_PRATICA.map((queryKey) => cliente.invalidateQueries({ queryKey }))),
  });
}

/** Com a prática guardada: a volta para a música de onde a pessoa veio ou, sem ela, o que falta para a meta. */
export function SeguirDepoisDaPratica({ tipo }: { tipo: PraticaLivre }) {
  const router = useRouter();
  const volta = voltaParaMusica(useLocalSearchParams<MusicaDeOrigem>());
  if (!volta) return <NotasEsperando><SeguirTreino depoisDe={tipo} /></NotasEsperando>;
  return (
    <><NotasEsperando /><Cartao titulo={tr('Agora na música')}>
      <Texto suave>{tr('Leve o que você treinou para {0}.', volta.titulo)}</Texto>
      <Botao variante="ambar" titulo={tr('Voltar para a música')} onPress={() => router.dismissTo(volta.rota)} />
    </Cartao></>
  );
}

/** Depois de guardar, o que vem a seguir; se não guardou, como tentar de novo. */
export function DepoisDaPratica({ tipo, guardar }: { tipo: PraticaLivre; guardar: ReturnType<typeof useGuardarPratica> }) {
  if (guardar.isSuccess) return <SeguirDepoisDaPratica tipo={tipo} />;
  if (!guardar.isError) return null;
  return (
    <>
      <Aviso>{tr('Não consegui guardar a prática. {0}', guardar.error.message)}</Aviso>
      <Botao titulo={tr('Guardar de novo')} onPress={() => guardar.mutate(guardar.variables)} />
    </>
  );
}
