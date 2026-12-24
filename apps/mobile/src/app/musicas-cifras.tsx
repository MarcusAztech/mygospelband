import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api, ErroApi } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { escolherVarios, temArquivos } from '@/lib/musicas/arquivo-partitura';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { lerArquivoDeCifra } from '@/lib/musicas/chordpro';
import { faltaMapa } from '@/lib/musicas/sem-mapa';
import { cifrasDoArquivo, destinos, guardarCifra, type CifraDoArquivo, type Destino, type PortaCifras } from '@/lib/musicas/cifras-lote';
import { Declaracao } from '@/lib/musicas/comunidade';
import { CamposOrigem, origemPronta, textoDaOrigem, type Origem } from '@/lib/musicas/origem';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const MAXIMO = 100;
const NOVAS_POR_VEZ = 30;
/** Uma biblioteca inteira do Holyrics passa do limite de uma cifra. */
const TAMANHO_MAXIMO = 20_000_000;
const SEM_ORIGEM: Origem = { origem: null, detalhe: '', declaro: false };

const EXPLICA: Record<Destino['tipo'], (d: Destino) => string> = {
  nova: () => tr('Música nova.'),
  'outra versao': () => tr('A igreja já tem a música. Entra como outra versão.'),
  versao: (d) => (d.tipo === 'versao' ? tr('A igreja já tem a música. A cifra entra na versão "{0}", se ela não tiver ou tiver só a letra.', d.versao.nome) : ''),
  repetida: () => tr('Repetida nos arquivos: fica de fora.'),
  grande: () => tr('Texto grande demais para uma música só: fica de fora.'),
};

/** Escolhe vários arquivos de cifra, confere e guarda tudo. Quem já tem cifra não muda. */
export default function MusicasPorCifra() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const cliente = useQueryClient();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const router = useRouter();
  const [cifras, setCifras] = useState<CifraDoArquivo[]>([]);
  /** As que a pessoa marcou ou desmarcou, ao contrário do que veio escolhido. */
  const [trocadas, setTrocadas] = useState<ReadonlySet<CifraDoArquivo>>(new Set());
  const [novasNaTela, setNovasNaTela] = useState(0);
  const [ilegiveis, setIlegiveis] = useState<string[]>([]);
  const [origem, setOrigem] = useState<Origem>(SEM_ORIGEM);
  const [feitas, setFeitas] = useState(0);
  const [resultado, setResultado] = useState<{ guardadas: number; jaTinham: string[]; erro: string | null } | null>(null);
  const existentes = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId,
  });
  const onde = useMemo(() => destinos(cifras, existentes.data?.itens ?? []), [cifras, existentes.data]);
  const podeEntrar = (n: number) => onde[n]!.tipo !== 'repetida' && onde[n]!.tipo !== 'grande';
  // O Holyrics traz a biblioteca toda, com o que a igreja nem canta mais: a que não está no app só entra se a pessoa marcar.
  const novaDoHolyrics = (n: number) => !!cifras[n]!.soLetra && onde[n]!.tipo === 'nova';
  const marcada = (n: number) => podeEntrar(n) && novaDoHolyrics(n) === trocadas.has(cifras[n]!);
  const marcadas = cifras.filter((_, n) => marcada(n));
  const vao = marcadas.slice(0, MAXIMO);
  const indices = cifras.map((_, n) => n);
  const novas = indices.filter(novaDoHolyrics);
  const naTela = [...indices.filter((n) => !novaDoHolyrics(n)), ...novas.slice(0, novasNaTela)];

  const escolher = async () => {
    const arquivos = await escolherVarios();
    if (arquivos.length === 0) return;
    const naoLidos: string[] = [];
    const lidas: CifraDoArquivo[] = [];
    for (const a of arquivos) {
      try {
        const doArquivo = cifrasDoArquivo(a.name, await lerArquivoDeCifra(a, TAMANHO_MAXIMO));
        if (doArquivo.length === 0) naoLidos.push(a.name);
        for (const c of doArquivo) lidas.push(c);
      } catch { naoLidos.push(a.name); }
    }
    setIlegiveis(naoLidos);
    setCifras(lidas);
    setTrocadas(new Set());
    setNovasNaTela(0);
    setOrigem((o) => ({ ...o, declaro: false }));
    setResultado(null);
  };

  const salvar = useMutation({
    mutationFn: async () => {
      const porta: PortaCifras = {
        criarMusica: (corpo) => api.criarMusica(token!, igrejaId!, corpo),
        criarVersao: (id, corpo) => api.salvarVersao(token!, igrejaId!, id, corpo),
        letra: (id, versaoId) => api.letra(token!, igrejaId!, id, versaoId).catch((e: unknown) => {
          if (e instanceof ErroApi && e.status === 404) return null;
          throw e;
        }),
        salvarLetra: (id, versaoId, corpo) => api.salvarLetra(token!, igrejaId!, id, versaoId, corpo),
      };
      const prontas = new Set<CifraDoArquivo>();
      const jaTinham: string[] = [];
      let erro: string | null = null;
      setFeitas(0);
      // Duas cifras da mesma música nova, de artistas diferentes: a segunda vira versão da que acabou de entrar.
      let lista = existentes.data?.itens ?? [];
      // Uma de cada vez: se a internet cair no meio, o que entrou fica e o resto continua na lista.
      for (const c of vao) {
        try {
          const r = await guardarCifra(porta, c, destinos([c], lista)[0]!, { origem: origem.origem!, detalhe: origem.detalhe, texto: textoDaOrigem(origem.origem!, origem.detalhe) });
          if (r.jaTinha) jaTinham.push(c.titulo);
          lista = [r.musica, ...lista.filter((m) => m.id !== r.musica.id)];
          prontas.add(c);
          setFeitas(prontas.size);
        } catch (e) { erro = `"${c.titulo}". ${e instanceof ErroApi ? e.message : tr('Confira a internet e tente de novo.')}`; break; }
      }
      // A lista nova vem antes: tentar de novo não pode criar a mesma música outra vez.
      await cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
      await cliente.invalidateQueries({ queryKey: ['letras-culto', igrejaId] });
      await cliente.invalidateQueries({ queryKey: ['versoes-com-letra', igrejaId] });
      return { prontas, jaTinham, erro };
    },
    onSuccess: ({ prontas, jaTinham, erro }) => {
      setCifras((cs) => cs.filter((c) => !prontas.has(c)));
      setResultado({ guardadas: prontas.size - jaTinham.length, jaTinham, erro });
    },
  });

  const falta = !origemPronta(origem) ? tr('Para guardar, diga por que a igreja pode usar estas letras e cifras e marque a declaração.') : null;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Trazer letras e cifras'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {carregando && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre numa igreja pelo Perfil para trazer cifras.')}</Texto></Cartao>}
      {!temArquivos && <Cartao><Texto>{tr('Para trazer arquivos, abra o MyGospelBand no navegador.')}</Texto></Cartao>}
      {igrejaId && token && temArquivos && (
        <>
          <Cartao titulo={tr('Escolha os arquivos')}>
            <Texto suave>{tr('Arquivos ChordPro (.cho, .chopro, .crd), de texto, ou o arquivo JSON que o Holyrics exporta, que traz só as letras. Só a sua igreja vê. A música que já tem cifra não muda. Se ela tem só a letra, a cifra entra no lugar.')}</Texto>
            <Botao secundario={cifras.length > 0} titulo={cifras.length > 0 ? tr('Escolher outros arquivos') : tr('Escolher arquivos')} onPress={() => void escolher()} desabilitado={salvar.isPending} />
            {ilegiveis.length > 0 && <Aviso>{tr('Não consegui ler: {0}', ilegiveis.join(', '))}</Aviso>}
          </Cartao>
          {existentes.isError && <Aviso>{tr('Não consegui conferir as músicas que a igreja já tem. Confira a internet e tente de novo.')}</Aviso>}
          {resultado && (
            <Cartao titulo={resultado.guardadas === 1 ? tr('1 música guardada') : tr('{0} músicas guardadas', resultado.guardadas)}>
              {resultado.jaTinham.length > 0 && <Texto>{tr('Já tinham letra ou cifra e ficaram como estavam: {0}.', resultado.jaTinham.join(', '))}</Texto>}
              {resultado.erro && <Aviso>{tr('Parei em {0} As que faltam continuam abaixo.', resultado.erro)}</Aviso>}
              {lider && resultado.guardadas > 0 && faltaMapa(existentes.data?.itens ?? []) && <Acao titulo={tr('Montar os mapas pelas partes da cifra')} aoTocar={() => router.push({ pathname: '/musicas-mapas', params: { igrejaId } })} />}
            </Cartao>
          )}
          {cifras.length > 0 && existentes.data && (
            <Cartao titulo={tr('Confira: {0} de {1} vão entrar', vao.length, cifras.length)}>
              {marcadas.length > MAXIMO && <Texto suave>{tr('Entram {0} por vez. As outras continuam aqui para a próxima.', MAXIMO)}</Texto>}
              {naTela.map((n) => {
                const c = cifras[n]!;
                const texto = [c.titulo, c.interprete, c.tomPelosAcordes ? tr('{0} (pelos acordes)', c.tom) : c.tom, c.capotraste && tr('capotraste na casa {0}', c.capotraste)].filter(Boolean).join(' · ');
                return (
                  <View key={n} style={{ gap: espaco.p / 2 }}>
                    {podeEntrar(n)
                      ? <Declaracao valor={marcada(n)} aoMudar={() => setTrocadas((f) => { const novo = new Set(f); if (!novo.delete(c)) novo.add(c); return novo; })}>{texto}</Declaracao>
                      : <Texto>{texto}</Texto>}
                    <Texto suave>{EXPLICA[onde[n]!.tipo](onde[n]!)}</Texto>
                  </View>
                );
              })}
              {novas.length > novasNaTela && (
                <Acao titulo={novasNaTela > 0 ? tr('Mostrar mais (faltam {0})', novas.length - novasNaTela) : tr('Ver as que a igreja não tem no app ({0})', novas.length)} aoTocar={() => setNovasNaTela((q) => q + NOVAS_POR_VEZ)} />
              )}
            </Cartao>
          )}
          {existentes.data && vao.length > 0 && (
            <>
              <Cartao>
                <Texto suave>{tr('Vale para todas as marcadas. Se o motivo muda de uma para outra, traga em partes.')}</Texto>
                <CamposOrigem valor={origem} aoMudar={setOrigem} oque={tr('estas letras e cifras')} />
              </Cartao>
              {falta && <Texto suave>{falta}</Texto>}
              {salvar.isPending && <Texto suave>{tr('Guardando {0} de {1}. Deixe esta tela aberta.', feitas, vao.length)}</Texto>}
              <Botao titulo={tr('Guardar {0} {1}', vao.length, vao.length === 1 ? tr('música') : tr('músicas'))} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!!falta} />
            </>
          )}
        </>
      )}
    </Tela>
  );
}
