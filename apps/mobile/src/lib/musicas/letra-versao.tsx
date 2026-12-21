import type { Letra, OrigemLetra, VersaoMusica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { api, ErroApi } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { SeletorTom } from '../seletor-tom';
import { cores, espaco } from '../tema';
import { Acao, Aviso, Rotulo } from './campos-musica';
import { Declaracao } from './comunidade';
import { FolhaLetra } from './folha-letra';

const ORIGENS: { valor: OrigemLetra; rotulo: string; pergunta: string; exemplo: string }[] = [
  { valor: 'composicao_propria', rotulo: 'Composição nossa', pergunta: 'Quem compôs', exemplo: 'Nome de quem compôs' },
  { valor: 'dominio_publico', rotulo: 'Domínio público', pergunta: 'De onde veio', exemplo: 'Hinário, autor e ano' },
  { valor: 'autorizada', rotulo: 'Autor ou editora liberou', pergunta: 'Quem autorizou', exemplo: 'Nome e como autorizou' },
  { valor: 'licenca', rotulo: 'Licença da igreja', pergunta: 'Qual licença', exemplo: 'Nome e número da licença' },
];
const EXEMPLO = '[Verso]\nG         D/F#\nEscreva a letra aqui\nEm        C\ne os acordes em cima\n\n[Refrão]\n[G]Ou entre col[D]chetes';

interface Props { versao: VersaoMusica; musicaId: string; igrejaId: string; token: string; lider: boolean }

/** Letra com cifra da versão: abre, escreve, confere e salva. Só a igreja vê. */
export function LetraDaVersao(props: Props) {
  const { versao, musicaId, igrejaId, token, lider } = props;
  const cliente = useQueryClient();
  const chave = ['letra', igrejaId, versao.id];
  const [aberta, setAberta] = useState(false);
  const [editando, setEditando] = useState(false);
  const [certeza, setCerteza] = useState(false);
  const letra = useQuery({
    queryKey: chave, enabled: aberta,
    // Sem letra ainda não é erro: é o convite para escrever.
    queryFn: () => api.letra(token, igrejaId, musicaId, versao.id).catch((e: unknown) => {
      if (e instanceof ErroApi && e.status === 404) return null;
      throw e;
    }),
  });
  const guardar = (l: Letra | null) => {
    cliente.setQueryData(chave, l);
    void cliente.invalidateQueries({ queryKey: ['letras-culto', igrejaId] });
    setEditando(false);
    setCerteza(false);
  };
  const apagar = useMutation({ mutationFn: () => api.apagarLetra(token, igrejaId, musicaId, versao.id), onSuccess: () => guardar(null) });

  if (!aberta) return <Acao titulo="Letra e cifra" aoTocar={() => setAberta(true)} />;
  if (letra.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (letra.isError) return <Aviso>{letra.error.message}</Aviso>;
  const l = letra.data;
  if (l?.retirada) return <Aviso>{`Esta letra saiu a pedido de quem tem o direito. Motivo: ${l.retirada.motivo}`}</Aviso>;
  if (editando || !l) return <EditorLetra {...props} letra={l} aoSalvar={guardar} fechar={() => (l ? setEditando(false) : setAberta(false))} />;
  return (
    <View style={{ gap: espaco.p }}>
      <FolhaLetra letra={l} tom={versao.tom} />
      <Texto suave>{`${ORIGENS.find((o) => o.valor === l.origem)!.rotulo}: ${l.detalheOrigem}`}</Texto>
      {apagar.isError && <Aviso>{apagar.error.message}</Aviso>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
        <Acao titulo="Editar letra" aoTocar={() => setEditando(true)} />
        {lider && <Acao alerta titulo={certeza ? 'Toque de novo para apagar' : 'Apagar letra'} aoTocar={() => (certeza ? apagar.mutate() : setCerteza(true))} />}
        <Acao titulo="Fechar letra" aoTocar={() => setAberta(false)} />
      </View>
    </View>
  );
}

function EditorLetra({ versao, musicaId, igrejaId, token, letra, aoSalvar, fechar }: Props & { letra: Letra | null; aoSalvar: (l: Letra) => void; fechar: () => void }) {
  const [conteudo, setConteudo] = useState(letra?.conteudo ?? '');
  const [tom, setTom] = useState(letra?.tom ?? versao.tom ?? '');
  const [origem, setOrigem] = useState<OrigemLetra | null>(letra?.origem ?? null);
  const [detalhe, setDetalhe] = useState(letra?.detalheOrigem ?? '');
  const [declaro, setDeclaro] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const salvar = useMutation({
    mutationFn: () => api.salvarLetra(token, igrejaId, musicaId, versao.id, { conteudo, tom: tom || null, origem: origem!, detalheOrigem: detalhe, declaro: true }),
    onSuccess: aoSalvar,
  });
  const o = ORIGENS.find((x) => x.valor === origem);
  return (
    <View style={{ gap: espaco.p }}>
      <Rotulo>Letra e cifra</Rotulo>
      <Texto suave>Só a sua igreja vê. Ponha os acordes na linha de cima ou entre colchetes, e o nome da parte entre colchetes.</Texto>
      {conferindo ? <FolhaLetra letra={{ conteudo, tom: tom || null }} tom={tom || null} /> : (
        <Campo accessibilityLabel="Letra e cifra" value={conteudo} onChangeText={setConteudo} multiline maxLength={20_000} placeholder={EXEMPLO}
          autoCorrect={false} autoCapitalize="sentences"
          style={{ minHeight: 260, textAlignVertical: 'top', fontSize: 14, lineHeight: 20, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }} />
      )}
      {conteudo.trim() !== '' && <Acao titulo={conferindo ? 'Voltar a escrever' : 'Conferir como fica'} aoTocar={() => setConferindo((c) => !c)} />}
      <SeletorTom rotulo="Tom em que a cifra está" valor={tom} aoMudar={setTom} />
      <Rotulo>Por que a igreja pode usar esta letra?</Rotulo>
      <Pilulas opcoes={ORIGENS} valor={origem} aoEscolher={setOrigem} />
      {o && (
        <>
          <Rotulo>{o.pergunta}</Rotulo>
          <Campo accessibilityLabel={o.pergunta} value={detalhe} onChangeText={setDetalhe} placeholder={o.exemplo} maxLength={300} />
        </>
      )}
      <Declaracao valor={declaro} aoMudar={setDeclaro}>Declaro que a igreja pode usar esta letra e que as informações são verdadeiras.</Declaracao>
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <Botao titulo="Salvar letra" onPress={() => salvar.mutate()} carregando={salvar.isPending}
        desabilitado={!conteudo.trim() || !origem || detalhe.trim().length < 3 || !declaro} />
      <Acao titulo="Cancelar" aoTocar={fechar} />
    </View>
  );
}
