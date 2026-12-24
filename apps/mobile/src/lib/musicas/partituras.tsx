import { tr } from '@/lib/idioma';
import type { Partitura } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { cores, espaco } from '../tema';
import { abrirPartitura, escolherPartitura, temArquivos, type ArquivoEscolhido } from './arquivo-partitura';
import { Acao, Aviso, Fila, Rotulo } from './campos-musica';
import { CamposOrigem, origemPronta, textoDaOrigem, type Origem } from './origem';

interface Acesso { igrejaId: string; token: string }
const SEM_ORIGEM: Origem = { origem: null, detalhe: '', declaro: false };

/** Um botão por partitura, para abrir na hora do ensaio. */
export function AbrirPartituras({ partituras, igrejaId, token }: Acesso & { partituras: Partitura[] }) {
  const abrir = useMutation({ mutationFn: (id: string) => abrirPartitura(() => api.arquivoDaPartitura(token, igrejaId, id)) });
  const vivas = partituras.filter((p) => !p.retirada);
  if (vivas.length === 0) return null;
  if (!temArquivos) return <Texto suave>{tr('Partituras: {0}. Abra pelo navegador para ver.', vivas.map((p) => p.nome).join(', '))}</Texto>;
  return (
    <View style={{ gap: espaco.p }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
        {vivas.map((p) => <Acao key={p.id} titulo={tr('Partitura: {0}', p.nome)} aoTocar={() => abrir.mutate(p.id)} />)}
      </View>
      {abrir.isError && <Aviso>{abrir.error.message}</Aviso>}
    </View>
  );
}

/** Partituras da versão: abre, anexa e apaga. Só a igreja vê. */
export function PartiturasDaVersao({ versaoId, musicaId, igrejaId, token, lider }: Acesso & { versaoId: string; musicaId: string; lider: boolean }) {
  const cliente = useQueryClient();
  const chave = ['partituras', igrejaId, versaoId];
  const [aberta, setAberta] = useState(false);
  const [certeza, setCerteza] = useState<string | null>(null);
  const [novo, setNovo] = useState<ArquivoEscolhido | null>(null);
  const [origem, setOrigem] = useState(SEM_ORIGEM);
  const lista = useQuery({ queryKey: chave, queryFn: () => api.partituras(token, igrejaId, musicaId, versaoId), enabled: aberta });
  const atualizar = () => {
    void cliente.invalidateQueries({ queryKey: chave });
    void cliente.invalidateQueries({ queryKey: ['partituras-culto', igrejaId] });
  };
  const escolher = useMutation({ mutationFn: escolherPartitura, onSuccess: (a) => { if (a) { setNovo(a); setOrigem(SEM_ORIGEM); anexar.reset(); } } });
  const anexar = useMutation({
    mutationFn: (a: ArquivoEscolhido) => api.anexarPartitura(token, igrejaId, musicaId, versaoId,
      { nome: a.nome.trim(), arquivo: a.base64, origem: origem.origem!, detalheOrigem: origem.detalhe, declaro: true }),
    onSuccess: () => { setNovo(null); atualizar(); },
  });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarPartitura(token, igrejaId, id), onSuccess: () => { setCerteza(null); atualizar(); } });

  if (!aberta) return <Fila><Acao titulo={tr('Partituras')} aoTocar={() => setAberta(true)} /></Fila>;
  if (lista.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (lista.isError) return <Aviso>{lista.error.message}</Aviso>;
  const itens = lista.data.itens;
  const retirada = itens.find((p) => p.retirada)?.retirada;
  if (retirada) return <Aviso>{tr('As partituras saíram a pedido de quem tem o direito. Motivo: {0}', retirada.motivo)}</Aviso>;
  if (novo) {
    return (
      <View style={{ gap: espaco.p }}>
        <Rotulo>{tr('Nome da partitura')}</Rotulo>
        <Campo accessibilityLabel={tr('Nome da partitura')} value={novo.nome} onChangeText={(nome) => setNovo({ ...novo, nome })} placeholder={tr('Piano, sax alto, grade')} maxLength={80} />
        <CamposOrigem valor={origem} aoMudar={setOrigem} oque={tr('esta partitura')} />
        {anexar.isError && <Aviso>{anexar.error.message}</Aviso>}
        <Botao titulo={tr('Anexar partitura')} onPress={() => anexar.mutate(novo)} carregando={anexar.isPending} desabilitado={novo.nome.trim().length < 2 || !origemPronta(origem)} />
        <Acao titulo={tr('Cancelar')} aoTocar={() => setNovo(null)} />
      </View>
    );
  }
  return (
    <View style={{ gap: espaco.p }}>
      <Rotulo>{tr('Partituras')}</Rotulo>
      {itens.length === 0 && <Texto suave>{tr('Nenhuma partitura ainda. Só a sua igreja vê o que for anexado.')}</Texto>}
      {itens.map((p) => (
        <View key={p.id} style={{ gap: 4 }}>
          <AbrirPartituras partituras={[p]} igrejaId={igrejaId} token={token} />
          <Texto suave>{textoDaOrigem(p.origem, p.detalheOrigem)}</Texto>
          {lider && <Acao alerta titulo={certeza === p.id ? tr('Toque de novo para apagar') : tr('Apagar {0}', p.nome)} aoTocar={() => (certeza === p.id ? apagar.mutate(p.id) : setCerteza(p.id))} />}
        </View>
      ))}
      {(escolher.error ?? apagar.error) && <Aviso>{(escolher.error ?? apagar.error)!.message}</Aviso>}
      {temArquivos ? <Acao titulo={tr('Escolher PDF ou foto')} aoTocar={() => escolher.mutate()} /> : <Texto suave>{tr('Para anexar, abra o app pelo navegador.')}</Texto>}
      <Acao titulo={tr('Fechar partituras')} aoTocar={() => setAberta(false)} />
    </View>
  );
}
