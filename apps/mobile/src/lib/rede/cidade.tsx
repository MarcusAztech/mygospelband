import { tr } from '@/lib/idioma';
import { type Cidade, nomeDaCidade, type Posicao } from '@mgb/contratos';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform } from 'react-native';
import { api } from '../api';
import { Campo } from '../campos';
import { Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { cores } from '../tema';

/** Só o navegador sabe dizer onde a pessoa está; no app do celular a escolha é pela cidade. */
const SABE_ONDE = Platform.OS === 'web' && typeof navigator !== 'undefined' && !!navigator.geolocation;

const ondeEstou = () => new Promise<Posicao>((certo, errado) => navigator.geolocation.getCurrentPosition(
  (p) => certo({ lat: p.coords.latitude, lon: p.coords.longitude }),
  (e) => errado(new Error(e.code === 1 ? tr('O navegador não deixou ver onde você está. Escolha a cidade pelo nome.') : tr('Não deu para achar onde você está. Escolha a cidade pelo nome.'))),
  { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
));

/** Escolhe a cidade pelo nome ou, no navegador, pelo lugar em que a pessoa está. `posicao` só vem no segundo caso. */
export function EscolherCidade({ token, cidade, detalhe, aoEscolher }: {
  token: string; cidade: Cidade | null; detalhe?: string; aoEscolher: (c: Cidade, posicao: Posicao | null) => void;
}) {
  const [trocando, setTrocando] = useState(false);
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  useEffect(() => { const t = setTimeout(() => setBusca(texto.trim()), 300); return () => clearTimeout(t); }, [texto]);
  const achadas = useQuery({ queryKey: ['cidades', busca], queryFn: () => api.cidades(token, busca), enabled: busca.length >= 2, staleTime: Infinity });
  const escolher = (c: Cidade, posicao: Posicao | null) => { setTrocando(false); setTexto(''); aoEscolher(c, posicao); };
  const localizar = useMutation({
    mutationFn: async () => { const p = await ondeEstou(); return { cidade: await api.cidadePerto(token, p), posicao: p }; },
    onSuccess: (r) => escolher(r.cidade, r.posicao),
  });
  const usarOnde = SABE_ONDE && <Acao titulo={localizar.isPending ? tr('Procurando…') : tr('📍 Usar onde estou')} aoTocar={() => { if (!localizar.isPending) localizar.mutate(); }} />;
  if (cidade && !trocando) {
    return (
      <>
        <Texto forte>{`${nomeDaCidade(cidade)}${detalhe ? ` · ${detalhe}` : ''}`}</Texto>
        <Fila><Acao titulo={tr('Trocar a cidade')} aoTocar={() => setTrocando(true)} />{usarOnde}</Fila>
        {localizar.isError && <Aviso>{localizar.error.message}</Aviso>}
      </>
    );
  }
  return (
    <>
      <Campo value={texto} onChangeText={setTexto} placeholder={tr('Campinas SP')} accessibilityLabel={tr('Nome da cidade')} autoCorrect={false} maxLength={80} />
      {achadas.isFetching && <ActivityIndicator color={cores.primaria} />}
      {achadas.isError && <Aviso>{achadas.error.message}</Aviso>}
      {achadas.data?.itens.length === 0 && <Texto suave>{tr('Não achei essa cidade. Confira o nome.')}</Texto>}
      <Fila>
        {(busca.length >= 2 ? achadas.data?.itens ?? [] : []).map((c) => <Acao key={c.id} titulo={nomeDaCidade(c)} aoTocar={() => escolher(c, null)} />)}
        {usarOnde}
        {cidade && <Acao titulo={tr('Deixar como estava')} aoTocar={() => setTrocando(false)} />}
      </Fila>
      {localizar.isError && <Aviso>{localizar.error.message}</Aviso>}
    </>
  );
}
