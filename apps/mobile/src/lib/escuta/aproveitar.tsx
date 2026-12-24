import { tr } from '@/lib/idioma';
import type { Musica, VersaoMusica } from '@mgb/contratos';
import { rascunhoDaCifra, type Analise, type Instrumento } from '@mgb/escuta';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { api } from '../api';
import { baixar } from '../baixar';
import { VOLUMES } from '../banda/faixas';
import { donoDe, guardarComeco, guardarFaixa, listarFaixas } from '../banda/guarda-faixas';
import { FAIXAS_POR_MUSICA } from '../banda/usar-faixas';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila, paraVersao, rascunhoDaVersao } from '../musicas/campos-musica';
import { buscarLetra } from '../musicas/buscar-letra';
import { nomeDeArquivo } from '../musicas/chordpro';
import { guardarNaAba } from '../musicas/guardar-na-aba';
import { mapaEscrito } from '../musicas/mapa-da-cifra';
import type { Origem } from '../musicas/origem';
import { compassoDosTempos, instrumentosDaMusica, mapaDaEscuta, NOME_DO_INSTRUMENTO } from './contas';
import type { Faixas } from './ouvinte';

export interface Alvo { musica: Musica; versao: VersaoMusica; igrejaId: string; token: string; usuarioId: string }

/** Leva o que foi ouvido para a versão da música. Nada é gravado sem a pessoa tocar, e a cifra ainda passa pelo editor. */
export function Aproveitar({ analise, faixas, alvo, nome }: { analise: Analise; faixas: Faixas | null; alvo: Alvo | null; nome: string }) {
  const texto = rascunhoDaCifra(analise);
  return (
    <Cartao titulo={tr('Levar para a música')}>
      {alvo && analise.partes.length > 0 && <UsarNaCifra alvo={alvo} texto={texto} tom={analise.tom} />}
      {alvo && analise.partes.length > 0 && <CompletarVersao alvo={alvo} analise={analise} />}
      {alvo && faixas && <GuardarFaixas alvo={alvo} analise={analise} faixas={faixas} />}
      {analise.partes.length > 0 && <Fila><Acao titulo={tr('Baixar o rascunho em texto')} aoTocar={() => baixar(texto, `${nomeDeArquivo(nome)}.txt`, 'text/plain')} /></Fila>}
      {!alvo && <Texto suave>{tr('Para levar para a cifra, abra a música, toque em Letra e cifra e depois em Ouvir uma gravação.')}</Texto>}
    </Cartao>
  );
}

function UsarNaCifra({ alvo: { musica, versao, igrejaId, token }, texto, tom }: { alvo: Alvo; texto: string; tom: string | null }) {
  const router = useRouter();
  const letra = useQuery({ queryKey: ['letra', igrejaId, versao.id], queryFn: () => buscarLetra(token, igrejaId, musica.id, versao.id) });
  if (letra.data?.retirada) return null;
  const levar = () => {
    // O editor da cifra abre com este texto, como se a pessoa tivesse parado no meio.
    const origem: Origem = { origem: null, detalhe: '', declaro: false };
    guardarNaAba(`letra.${versao.id}`, { salva: letra.data?.conteudo ?? '', conteudo: texto, tom: tom ?? '', origem });
    router.replace({ pathname: '/musica/[id]', params: { id: musica.id, igrejaId } });
  };
  return (
    <>
      <Texto>{letra.data?.conteudo
        ? tr('Esta versão já tem cifra. O rascunho abre no editor no lugar dela, e a de agora só muda se você salvar.')
        : tr('O rascunho abre no editor da cifra, com as partes e os acordes. A letra você escreve.')}</Texto>
      {letra.isError && <Aviso>{letra.error.message}</Aviso>}
      <Botao titulo={tr('Usar como rascunho da cifra')} onPress={levar} carregando={letra.isPending} desabilitado={letra.isError} />
    </>
  );
}

/** Só preenche o que está vazio na versão. */
function CompletarVersao({ alvo: { musica, versao, igrejaId, token }, analise }: { alvo: Alvo; analise: Analise }) {
  const cliente = useQueryClient();
  const compasso = compassoDosTempos(analise.tempos);
  // Com outro compasso no cadastro (6/8, por exemplo), a conta de compassos da escuta não serve para o mapa.
  const combina = !versao.compasso || versao.compasso === compasso;
  const mapa = mapaDaEscuta(analise.partes);
  const novo = {
    ...(!versao.tom && analise.tom && { tom: analise.tom }), ...(!versao.bpm && { bpm: String(Math.round(analise.bpm)) }),
    ...(!versao.compasso && compasso && { compasso }), ...(versao.mapa.length === 0 && combina && { mapa }),
  };
  const salvar = useMutation({
    mutationFn: () => api.salvarVersao(token, igrejaId, musica.id, paraVersao({ ...rascunhoDaVersao(versao), ...novo })!, versao.id),
    onSuccess: (m) => { cliente.setQueryData(['musica', igrejaId, m.id], m); void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] }); },
  });
  const itens = ['tom' in novo && tr('tom {0}', analise.tom), 'bpm' in novo && `${Math.round(analise.bpm)} BPM`, 'compasso' in novo && tr('compasso {0}', compasso)].filter(Boolean);
  if (salvar.isSuccess) return <Texto>{tr('Guardei na versão. Dá para ajustar em Editar, na página da música.')}</Texto>;
  if (!versao.daIgreja || Object.keys(novo).length === 0) return null;
  return (
    <>
      <Texto>{tr('Falta no cadastro desta versão, e o app ouviu: {0}.', [...itens, 'mapa' in novo && `mapa ${mapaEscrito(mapa)}`].filter(Boolean).join(', '))}</Texto>
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <Fila><Acao titulo={salvar.isPending ? tr('Guardando…') : tr('Preencher o que falta')} aoTocar={() => { if (!salvar.isPending) salvar.mutate(); }} /></Fila>
    </>
  );
}

function GuardarFaixas({ alvo: { versao, usuarioId }, analise, faixas }: { alvo: Alvo; analise: Analise; faixas: Faixas }) {
  const router = useRouter();
  const [quantas, setQuantas] = useState(0);
  const guardar = useMutation({
    mutationFn: async () => {
      const dono = donoDe(usuarioId, versao.id);
      const quais = instrumentosDaMusica(analise.partes);
      const ja = await listarFaixas(dono);
      if (ja.length + quais.length > FAIXAS_POR_MUSICA) throw new Error(tr('Cabem {0} faixas por música. Apague alguma na tela Ensaiar com a banda.', FAIXAS_POR_MUSICA));
      const agora = String(Date.now()).padStart(14, '0');
      for (const [i, k] of quais.entries()) await guardarFaixa({ id: `${agora}-${i}${k}`, dono, nome: NOME_DO_INSTRUMENTO[k as Instrumento], volume: VOLUMES - 2, muda: false, arquivo: faixas[k] });
      // As faixas começam junto com a gravação, e o primeiro compasso vem um pouco depois.
      if (ja.length === 0 && analise.compassos[0]) await guardarComeco(dono, Math.round(analise.compassos[0].em * 1000));
      setQuantas(quais.length);
    },
  });
  if (guardar.isSuccess) {
    return (
      <>
        <Texto>{tr('Guardei {0} faixas neste aparelho. Elas tocam junto com o clique em Ensaiar.', quantas)}</Texto>
        <Fila><Acao titulo={tr('Abrir os repertórios')} aoTocar={() => router.push('/repertorios')} /></Fila>
      </>
    );
  }
  return (
    <>
      <Texto>{tr('Os instrumentos separados podem tocar no ensaio, cada um com o seu volume. Ficam só neste aparelho.')}</Texto>
      {guardar.isError && <Aviso>{guardar.error.message}</Aviso>}
      <Fila><Acao titulo={guardar.isPending ? tr('Guardando…') : tr('Guardar as faixas separadas')} aoTocar={() => { if (!guardar.isPending) guardar.mutate(); }} /></Fila>
    </>
  );
}
