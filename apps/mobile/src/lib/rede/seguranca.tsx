import { type MotivoDenuncia, NOMES_MOTIVO_DENUNCIA } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';

const MOTIVOS = Object.entries(NOMES_MOTIVO_DENUNCIA).map(([valor, rotulo]) => ({ valor: valor as MotivoDenuncia, rotulo }));

/** Bloquear ou denunciar uma pessoa da rede, na busca e no convite. */
export function BloquearOuDenunciar({ token, usuarioId, nome, conviteId, vagaId }: { token: string; usuarioId: string; nome: string; conviteId?: string; vagaId?: string }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState<'bloquear' | 'denunciar' | null>(null);
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(null);
  const [texto, setTexto] = useState('');
  const bloquear = useMutation({
    mutationFn: () => api.bloquearNaRede(token, usuarioId, true),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['rede'] }),
  });
  const denunciar = useMutation({ mutationFn: () => api.denunciarNaRede(token, { usuarioId, conviteId, vagaId, motivo: motivo!, texto: texto.trim() }) });

  if (bloquear.isSuccess) return <Texto suave>{`${nome} não encontra mais você na rede. Dá para voltar atrás em Meu perfil.`}</Texto>;
  if (aberto === 'bloquear') {
    return (
      <View style={{ gap: espaco.p }}>
        <Texto>{`Bloquear ${nome}? Vocês somem da busca um do outro e os convites entre vocês são cancelados. A pessoa não recebe aviso do bloqueio.`}</Texto>
        {bloquear.isError && <Aviso>{bloquear.error.message}</Aviso>}
        <Botao titulo="Bloquear" onPress={() => bloquear.mutate()} carregando={bloquear.isPending} />
        <Fila><Acao titulo="Cancelar" aoTocar={() => setAberto(null)} /></Fila>
      </View>
    );
  }
  if (aberto === 'denunciar') {
    if (denunciar.isSuccess) {
      return (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto>Denúncia enviada para quem cuida do MyGospelBand. A pessoa não sabe quem denunciou.</Texto>
          <Fila><Acao titulo={`Bloquear ${nome} também`} aoTocar={() => setAberto('bloquear')} /></Fila>
        </View>
      );
    }
    return (
      <View style={{ gap: espaco.p }}>
        <Rotulo>O que aconteceu?</Rotulo>
        <Pilulas opcoes={MOTIVOS} valor={motivo} aoEscolher={setMotivo} />
        <Campo value={texto} onChangeText={setTexto} multiline maxLength={500} accessibilityLabel="Conte mais sobre a denúncia" placeholder="Conte mais (opcional)" />
        {conviteId && <Texto suave>As últimas mensagens deste convite vão junto.</Texto>}
        {vagaId && <Texto suave>O texto da vaga vai junto.</Texto>}
        {denunciar.isError && <Aviso>{denunciar.error.message}</Aviso>}
        <Botao variante="ambar" titulo="Enviar denúncia" onPress={() => denunciar.mutate()} carregando={denunciar.isPending} desabilitado={!motivo} />
        <Fila><Acao titulo="Cancelar" aoTocar={() => setAberto(null)} /></Fila>
      </View>
    );
  }
  return (
    <Fila>
      <Acao titulo="Bloquear" rotulo={`Bloquear ${nome}`} aoTocar={() => setAberto('bloquear')} />
      <Acao titulo="Denunciar" rotulo={`Denunciar ${nome}`} aoTocar={() => setAberto('denunciar')} />
    </Fila>
  );
}
