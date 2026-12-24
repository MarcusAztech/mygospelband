import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { fraseDoRascunho, resumoDoRascunho } from './rascunho-dados';

/** Como entra quem for escalado agora: avisado na hora ou em rascunho. */
export function ModoDaEscala({ rascunho, aoMudar }: { rascunho: boolean; aoMudar: (rascunho: boolean) => void }) {
  return (
    <Pilulas opcoes={[{ valor: 'avisar', rotulo: tr('Avisar na hora') }, { valor: 'rascunho', rotulo: tr('Montar em rascunho') }]}
      valor={rascunho ? 'rascunho' : 'avisar'} aoEscolher={(v) => aoMudar(v === 'rascunho')} />
  );
}

/** Quanto há em rascunho nestes encontros, com o botão de publicar. Some quando não há nada. */
export function PublicarRascunho({ cultos, igrejaId, token, aoPublicar }: { cultos: Culto[]; igrejaId: string; token: string; aoPublicar: () => unknown }) {
  const resumo = resumoDoRascunho(cultos);
  const publicar = useMutation({ mutationFn: () => api.publicarEscala(token, igrejaId, resumo.cultoIds), onSuccess: aoPublicar });
  if (resumo.cultoIds.length === 0) return publicar.isSuccess ? <Texto>{tr('✓ Escala publicada. Quem entrou recebe o aviso em alguns minutos.')}</Texto> : null;
  return (
    <View style={{ gap: espaco.p }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: 2 }}>
          <Texto forte>{fraseDoRascunho(resumo)}</Texto>
          <Texto suave>{tr('Só a liderança vê. Ao publicar, a banda passa a ver e quem entrou é avisado para confirmar.')}</Texto>
        </View>
        <Botao titulo={tr('Publicar e avisar')} onPress={() => publicar.mutate()} carregando={publicar.isPending} />
      </View>
      {publicar.isError && <Texto>{publicar.error.message}</Texto>}
    </View>
  );
}
