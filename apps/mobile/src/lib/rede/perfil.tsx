import { type AceitaTocar, type Cidade, lerReais, type MinhaRede, type Posicao, RAIOS_KM, SalvarPerfilRede } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { Acao, Aviso, EscolherVarios, Fila, Rotulo } from '../musicas/campos-musica';
import { Declaracao } from '../musicas/comunidade';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS } from '../ministerio/cores';
import { Pilulas } from '../pilulas';
import { MinhasAvaliacoes } from './avaliacao';
import { EscolherCidade } from './cidade';

export const OPCOES_INSTRUMENTO = INSTRUMENTOS.map((i) => ({ valor: i, rotulo: FUNCAO_DO_INSTRUMENTO[i] }));
export const OPCOES_RAIO = RAIOS_KM.map((r) => ({ valor: String(r), rotulo: `${r} km` }));
const ACEITA: { valor: AceitaTocar; rotulo: string }[] = [
  { valor: 'os_dois', rotulo: 'Voluntário ou com cachê' }, { valor: 'voluntario', rotulo: 'Só voluntário' }, { valor: 'cache', rotulo: 'Só com cachê' },
];
const emReais = (centavos: number | null | undefined) => (centavos ? (centavos / 100).toFixed(2).replace('.', ',').replace(',00', '') : '');

/** O que os outros veem na busca. Só aparece quem liga o "Aparecer na busca". */
export function MeuPerfilNaRede({ token, minha }: { token: string; minha: MinhaRede }) {
  const cliente = useQueryClient();
  const p = minha.perfil;
  const [visivel, setVisivel] = useState(p?.visivel ?? true);
  const [instrumentos, setInstrumentos] = useState<string[]>(p?.instrumentos ?? []);
  const [cidade, setCidade] = useState<Cidade | null>(p?.cidade ?? null);
  /** Indefinido: não mexeu. Nulo: só a cidade. */
  const [posicao, setPosicao] = useState<Posicao | null | undefined>(undefined);
  const [raio, setRaio] = useState(String(p?.raioKm ?? 25));
  const [aceita, setAceita] = useState<AceitaTocar>(p?.aceita ?? 'os_dois');
  const [minimo, setMinimo] = useState(emReais(p?.cacheMinimoCentavos));
  const [veiculo, setVeiculo] = useState(p?.veiculo ?? false);
  const [proprio, setProprio] = useState(p?.instrumentoProprio ?? false);
  const [sobre, setSobre] = useState(p?.sobre ?? '');
  const [video, setVideo] = useState(p?.video ?? '');
  const [whatsapp, setWhatsapp] = useState(p?.whatsapp ?? '');
  const [erro, setErro] = useState('');
  const salvar = useMutation({
    mutationFn: (corpo: SalvarPerfilRede) => api.salvarMinhaRede(token, corpo),
    onSuccess: (r) => { cliente.setQueryData(['rede', 'eu', token], r); setPosicao(undefined); },
  });
  const aproximado = posicao === undefined ? p?.lugar === 'aproximado' && p.cidade.id === cidade?.id : posicao !== null;

  const mandar = () => {
    const valor = aceita === 'voluntario' || !minimo.trim() ? null : lerReais(minimo);
    if (instrumentos.length === 0) return setErro('Marque pelo menos um instrumento.');
    if (!cidade) return setErro('Escolha a sua cidade.');
    if (minimo.trim() && aceita !== 'voluntario' && valor === null) return setErro('Escreva o cachê só com números, como 150 ou 150,50.');
    const corpo = SalvarPerfilRede.safeParse({
      visivel, instrumentos, cidadeId: cidade.id, posicao, raioKm: Number(raio), aceita, cacheMinimoCentavos: valor, veiculo, instrumentoProprio: proprio,
      sobre, video: video.trim() || null, whatsapp: whatsapp.trim() || null,
    });
    if (!corpo.success) {
      const campo = corpo.error.issues[0]?.path[0];
      return setErro(campo === 'video' ? 'Use um link do YouTube, Instagram ou Vimeo, começando com https://' : campo === 'whatsapp' ? 'Confira o WhatsApp, com DDD.' : 'O cachê mínimo vai de R$ 1 a R$ 20.000.');
    }
    setErro('');
    salvar.mutate(corpo.data);
  };

  return (
    <>
      <Cartao titulo="Como você aparece" acao={p ? <Etiqueta tom={p.visivel ? 'marca' : 'neutro'}>{p.visivel ? 'Na busca' : 'Escondido'}</Etiqueta> : undefined}>
        <Texto suave>Quem busca vê o primeiro nome, a inicial do sobrenome, a cidade e uma faixa de distância. O nome inteiro e o WhatsApp só aparecem para quem combinar com você.</Texto>
        <Declaracao valor={visivel} aoMudar={setVisivel}>Aparecer na busca de outras igrejas e músicos</Declaracao>
        <Rotulo>O que você toca</Rotulo>
        <EscolherVarios opcoes={OPCOES_INSTRUMENTO} valor={instrumentos} aoMudar={setInstrumentos} />
        <Rotulo>Sua cidade</Rotulo>
        <EscolherCidade token={token} cidade={cidade} detalhe={aproximado ? 'com o lugar aproximado' : undefined}
          aoEscolher={(c, onde) => { setCidade(c); setPosicao(onde); }} />
        {aproximado && (
          <>
            <Texto suave>O app guarda só a região, num quadrado de uns 2 km, para a distância sair mais certa. Ninguém vê o lugar.</Texto>
            <Fila><Acao titulo="Usar só a cidade" aoTocar={() => setPosicao(null)} /></Fila>
          </>
        )}
        <Rotulo>Até onde você topa ir</Rotulo>
        <Pilulas opcoes={OPCOES_RAIO} valor={raio} aoEscolher={setRaio} />
      </Cartao>
      <Cartao titulo="Como você toca">
        <Pilulas opcoes={ACEITA} valor={aceita} aoEscolher={setAceita} />
        {aceita !== 'voluntario' && (
          <>
            <Rotulo>Cachê mínimo em reais (opcional)</Rotulo>
            <Campo value={minimo} onChangeText={setMinimo} keyboardType="numbers-and-punctuation" placeholder="150" accessibilityLabel="Cachê mínimo em reais" maxLength={10} />
            <Texto suave>O cachê é combinado aqui e pago direto entre vocês. O app não recebe esse dinheiro.</Texto>
          </>
        )}
        <Declaracao valor={veiculo} aoMudar={setVeiculo}>Tenho carro ou moto para ir</Declaracao>
        <Declaracao valor={proprio} aoMudar={setProprio}>Levo o meu instrumento</Declaracao>
        <Rotulo>Sobre você (opcional)</Rotulo>
        <Campo value={sobre} onChangeText={setSobre} multiline maxLength={400} accessibilityLabel="Sobre você" placeholder="Há quanto tempo toca, estilos, dias livres…" />
        <Rotulo>Vídeo tocando (opcional)</Rotulo>
        <Campo value={video} onChangeText={setVideo} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={300} accessibilityLabel="Link do vídeo" placeholder="https://youtube.com/…" />
        <Rotulo>WhatsApp com DDD (opcional)</Rotulo>
        <Campo value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" autoComplete="tel" maxLength={20} accessibilityLabel="WhatsApp com DDD" placeholder="11 98888-7777" />
        <Texto suave>Só quem fechar um convite com você vê o número.</Texto>
        {!!erro && <Aviso>{erro}</Aviso>}
        {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
        <Botao titulo="Salvar" onPress={mandar} carregando={salvar.isPending} />
        {salvar.isSuccess && !erro && <Texto forte>{salvar.data.perfil?.visivel ? '✓ Salvo. Você já aparece na busca.' : '✓ Salvo. Você não aparece na busca.'}</Texto>}
      </Cartao>
      <MinhasAvaliacoes token={token} />
      <Bloqueados token={token} />
    </>
  );
}

function Bloqueados({ token }: { token: string }) {
  const cliente = useQueryClient();
  const q = useQuery({ queryKey: ['rede', 'bloqueios', token], queryFn: () => api.bloqueadosNaRede(token) });
  const voltar = useMutation({ mutationFn: (id: string) => api.bloquearNaRede(token, id, false), onSuccess: () => cliente.invalidateQueries({ queryKey: ['rede'] }) });
  if (!q.data?.itens.length) return null;
  return (
    <Cartao titulo="Quem você bloqueou">
      {q.data.itens.map((b) => (
        <Fila key={b.usuarioId}><Acao titulo={`Desbloquear ${b.nome}`} aoTocar={() => voltar.mutate(b.usuarioId)} /></Fila>
      ))}
      {voltar.isError && <Aviso>{voltar.error.message}</Aviso>}
    </Cartao>
  );
}
