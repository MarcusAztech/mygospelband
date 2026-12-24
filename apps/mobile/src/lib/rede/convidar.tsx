import { tr } from '@/lib/idioma';
import { type ConviteRede, type Culto, lerReais, MAX_CACHE_CENTAVOS, type MusicoPerto } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { dataBonita, paraIso, proximoDomingo } from '../datas';
import { Acao, Aviso, Fila, Rotulo } from '../musicas/campos-musica';
import { Declaracao } from '../musicas/comunidade';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { nomeDoEvento } from '../evento';
import { OPCOES_INSTRUMENTO } from './perfil';

type Instrumento = MusicoPerto['instrumentos'][number];
export type EncontroDaRede = { culto: Culto; igrejaId: string };

/** Convite para tocar: num encontro da igreja (data e local vêm dele) ou num dia combinado. */
export function Convidar({ musico: m, encontro, instrumento, token, aoMandar, aoDesistir }: {
  musico: MusicoPerto; encontro: EncontroDaRede | null; instrumento: Instrumento | null; token: string;
  aoMandar: (c: ConviteRede) => void; aoDesistir: () => void;
}) {
  const cliente = useQueryClient();
  const [toca, setToca] = useState<Instrumento>(instrumento && m.instrumentos.includes(instrumento) ? instrumento : m.instrumentos[0]!);
  const [data, setData] = useState(proximoDomingo());
  const [hora, setHora] = useState('19:00');
  const [local, setLocal] = useState(encontro?.culto.local ?? '');
  const [detalhes, setDetalhes] = useState('');
  const [comCache, setComCache] = useState(m.aceita === 'cache');
  const [valor, setValor] = useState(m.cacheMinimoCentavos ? String(m.cacheMinimoCentavos / 100).replace('.', ',') : '');
  const [veiculo, setVeiculo] = useState(false);
  const [proprio, setProprio] = useState(false);
  const quando = encontro ? encontro.culto.data : paraIso(data, hora);
  const centavos = comCache ? lerReais(valor) : null;
  const valorRuim = comCache && (centavos === null || centavos < 100 || centavos > MAX_CACHE_CENTAVOS);
  const mandar = useMutation({
    mutationFn: () => api.convidarNaRede(token, {
      paraId: m.usuarioId, instrumento: toca, local: local.trim(), detalhes: detalhes.trim(), valorCentavos: centavos, pedeVeiculo: veiculo, pedeInstrumento: proprio,
      ...(encontro ? { culto: { igrejaId: encontro.igrejaId, cultoId: encontro.culto.id } } : { quando: quando! }),
    }),
    onSuccess: (c) => { void cliente.invalidateQueries({ queryKey: ['rede'] }); aoMandar(c); },
  });
  return (
    <View style={{ gap: espaco.p }}>
      {encontro && <Texto forte>{`${nomeDoEvento(encontro.culto)} · ${dataBonita(encontro.culto.data)}`}</Texto>}
      <Rotulo>{tr('Para tocar o quê?')}</Rotulo>
      <Pilulas opcoes={OPCOES_INSTRUMENTO.filter((o) => m.instrumentos.includes(o.valor))} valor={toca} aoEscolher={setToca} />
      {!encontro && (
        <>
          <Rotulo>{tr('Data (dia/mês/ano)')}</Rotulo>
          <Campo value={data} onChangeText={setData} placeholder="27/12/2026" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Data')} />
          <Rotulo>{tr('Horário')}</Rotulo>
          <Campo value={hora} onChangeText={setHora} placeholder="19:00" keyboardType="numbers-and-punctuation" accessibilityLabel={tr('Horário')} />
        </>
      )}
      <Rotulo>{encontro ? tr('Local (vazio usa o do encontro)') : tr('Local')}</Rotulo>
      <Campo value={local} onChangeText={setLocal} maxLength={160} placeholder={tr('Igreja, rua e bairro')} accessibilityLabel={tr('Local')} />
      <Rotulo>{tr('Valor')}</Rotulo>
      {m.aceita === 'os_dois'
        ? <Pilulas opcoes={[{ valor: 'nao', rotulo: tr('Voluntário') }, { valor: 'sim', rotulo: tr('Com cachê') }]} valor={comCache ? 'sim' : 'nao'} aoEscolher={(v) => setComCache(v === 'sim')} />
        : <Texto>{m.aceita === 'cache' ? tr('Esta pessoa toca com cachê.') : tr('Esta pessoa toca só como voluntária.')}</Texto>}
      {comCache && (
        <>
          <Campo value={valor} onChangeText={setValor} keyboardType="numbers-and-punctuation" placeholder="150" accessibilityLabel={tr('Cachê em reais')} maxLength={10} />
          <Texto suave>{tr('Cachê em reais, pago direto de você para a pessoa. Ela pode aceitar ou propor outro valor.')}</Texto>
          {valorRuim && !!valor.trim() && <Aviso>{tr('Escreva só o valor, como 150 ou 150,50.')}</Aviso>}
        </>
      )}
      <Declaracao valor={veiculo} aoMudar={setVeiculo}>{tr('Precisa ir de carro ou moto própria')}</Declaracao>
      <Declaracao valor={proprio} aoMudar={setProprio}>{tr('Precisa levar o instrumento')}</Declaracao>
      <Rotulo>{tr('Recado (opcional)')}</Rotulo>
      <Campo value={detalhes} onChangeText={setDetalhes} multiline maxLength={500} accessibilityLabel={tr('Recado')} placeholder={tr('Estilo, passagem de som, o que tem no palco…')} />
      {!quando && <Aviso>{tr('Confira a data e o horário.')}</Aviso>}
      {mandar.isError && <Aviso>{mandar.error.message}</Aviso>}
      <Botao titulo={tr('Mandar convite')} onPress={() => mandar.mutate()} carregando={mandar.isPending} desabilitado={!quando || valorRuim || (!encontro && local.trim().length < 3)} />
      <Fila><Acao titulo={tr('Desistir')} aoTocar={aoDesistir} /></Fila>
    </View>
  );
}
