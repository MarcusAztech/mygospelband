import { tr } from '@/lib/idioma';
import type { Musica, TipoAutorizacao } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { Acao, Aviso, Rotulo } from './campos-musica';

export const NOME_AUTORIZACAO: Record<TipoAutorizacao, string> = {
  composicao_propria: tr('Composição nossa'), autor: tr('O autor autorizou'), editora: tr('A editora autorizou'), dominio_publico: tr('Domínio público'),
};
const NOME_SITUACAO = { publicada: tr('Publicada'), retirada: tr('Retirada') } as const;
const TOM_SITUACAO = { publicada: 'marca', retirada: 'neutro' } as const;

/** Para a liderança: publica a música da igreja no banco "Da comunidade", dizendo quem autorizou. */
export function CompartilharComunidade({ musica, token, igrejaId }: { musica: Musica; token: string; igrejaId: string }) {
  const cliente = useQueryClient();
  const chave = ['publicacoes', igrejaId];
  const envios = useQuery({ queryKey: chave, queryFn: () => api.publicacoes(token, igrejaId) });
  // O mais novo vem primeiro.
  const atual = envios.data?.itens.find((p) => p.musicaId === musica.id);
  const ativo = atual?.situacao === 'publicada';
  const [aberto, setAberto] = useState(false);
  const [certeza, setCerteza] = useState(false);
  const [tipo, setTipo] = useState<TipoAutorizacao | null>(null);
  const [quem, setQuem] = useState('');
  const [como, setComo] = useState('');
  const [declaro, setDeclaro] = useState(false);
  const atualizar = () => cliente.invalidateQueries({ queryKey: chave });
  const enviar = useMutation({
    mutationFn: () => api.enviarParaComunidade(token, igrejaId, musica.id, { tipo: tipo!, autorizadoPor: quem.trim(), comprovacao: como.trim(), declaro: true }),
    onSuccess: () => {
      setAberto(false);
      setDeclaro(false);
      void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      return atualizar();
    },
  });
  const retirar = useMutation({
    mutationFn: () => api.retirarPublicacao(token, igrejaId, atual!.id),
    onSuccess: () => { setCerteza(false); void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] }); return atualizar(); },
  });
  if (!envios.data) return null;

  return (
    <Cartao titulo={tr('Banco da comunidade')} acao={atual && <Etiqueta tom={TOM_SITUACAO[atual.situacao]}>{NOME_SITUACAO[atual.situacao]}</Etiqueta>}>
      {atual?.motivo && !ativo && <Texto>{tr('Motivo: {0}', atual.motivo)}</Texto>}
      {ativo && (
        <>
          <Texto suave>{tr('Outras igrejas já podem usar. Autorizada por {0}.', atual.autorizadoPor)}</Texto>
          {retirar.isError && <Aviso>{retirar.error.message}</Aviso>}
          <Acao alerta titulo={certeza ? tr('Toque de novo para retirar') : tr('Retirar da comunidade')} aoTocar={() => (certeza ? retirar.mutate() : setCerteza(true))} />
        </>
      )}
      {!ativo && !aberto && (
        <>
          <Texto suave>{tr('Compartilhe com outras igrejas. Você informa quem autorizou e a música aparece na hora para todas.')}</Texto>
          <Acao titulo={atual ? tr('Publicar de novo') : tr('Compartilhar esta música')} aoTocar={() => setAberto(true)} />
        </>
      )}
      {!ativo && aberto && (
        <>
          <Texto suave>{tr('Vão o título, os autores, o tom, os temas e a versão principal com links e mapa. As observações da banda ficam só com vocês.')}</Texto>
          <Rotulo>{tr('Quem liberou?')}</Rotulo>
          <Pilulas opcoes={(Object.keys(NOME_AUTORIZACAO) as TipoAutorizacao[]).map((t) => ({ valor: t, rotulo: NOME_AUTORIZACAO[t] }))} valor={tipo} aoEscolher={setTipo} />
          <Rotulo>{tr('Nome de quem autorizou')}</Rotulo>
          <Campo value={quem} onChangeText={setQuem} placeholder={tr('Autor, editora ou quem compôs')} maxLength={160} />
          <Rotulo>{tr('Como dá para conferir')}</Rotulo>
          <Campo value={como} onChangeText={setComo} multiline maxLength={1000} placeholder={tr('Contato, link da autorização, contrato, ano da obra…')} />
          <Declaracao valor={declaro} aoMudar={setDeclaro}>{tr('Declaro que tenho essa autorização e que as informações são verdadeiras.')}</Declaracao>
          {enviar.isError && <Aviso>{enviar.error.message}</Aviso>}
          <Botao titulo={tr('Publicar na comunidade')} onPress={() => enviar.mutate()} carregando={enviar.isPending}
            desabilitado={!tipo || quem.trim().length < 3 || como.trim().length < 5 || !declaro} />
          <Acao titulo={tr('Cancelar')} aoTocar={() => setAberto(false)} />
        </>
      )}
    </Cartao>
  );
}

/** Caixa de "declaro que…", usada onde alguém responde pelo direito de uma música. */
export function Declaracao({ valor, aoMudar, children }: { valor: boolean; aoMudar: (v: boolean) => void; children: string }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={valor} onPress={() => aoMudar(!valor)} style={estilos.linha}>
      <View style={[estilos.caixa, valor && { backgroundColor: cores.primaria, borderColor: cores.primaria }]}>
        {valor && <Text style={estilos.marca}>✓</Text>}
      </View>
      <View style={{ flex: 1 }}><Texto>{children}</Texto></View>
    </Pressable>
  );
}

/** Em música da comunidade: avisa um problema de direito autoral ou de dado errado. */
export function AvisarProblema({ musicaId, token }: { musicaId: string; token: string }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const avisar = useMutation({ mutationFn: () => api.denunciarMusica(token, musicaId, motivo.trim()), onSuccess: () => setAberto(false) });
  if (avisar.isSuccess) return <Texto suave>{tr('Aviso enviado. Quem cuida da comunidade vai conferir.')}</Texto>;
  if (!aberto) return <Acao titulo={tr('Avisar um problema nesta música')} aoTocar={() => setAberto(true)} />;
  return (
    <Cartao titulo={tr('Qual é o problema?')}>
      <Campo value={motivo} onChangeText={setMotivo} multiline maxLength={1000} placeholder={tr('O autor não autorizou, o tom está errado…')} />
      {avisar.isError && <Aviso>{avisar.error.message}</Aviso>}
      <Botao titulo={tr('Enviar aviso')} onPress={() => avisar.mutate()} carregando={avisar.isPending} desabilitado={motivo.trim().length < 5} />
      <Acao titulo={tr('Cancelar')} aoTocar={() => setAberto(false)} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, minHeight: 44 },
  caixa: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center' },
  marca: { fontFamily: fontes.textoForte, color: cores.sobrePrimaria, fontSize: 15 },
});
