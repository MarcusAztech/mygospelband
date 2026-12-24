import { tr } from '@/lib/idioma';
import { mapaEscrito, textoMudaTom, type ParteMapa, type VersaoMusica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Campo } from '../campos';
import { Texto } from '../componentes';
import { dataBonita } from '../datas';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { arranjoOuNulo, arranjosUsados, MAXIMO_DE_PARTES, mudarTomNaParte, porNoFim, semMudarTom, versaoComOArranjo } from './arranjo';
import { Acao, Aviso, Fila, mover, PARTES, Redondo } from './campos-musica';
import { aproveitar, lerMapaEscrito } from './mapa-da-cifra';

/** Semitons. Subir até 2 tons é o que as bandas costumam fazer. */
const TONS = [1, 2, 3, 4, -1, -2, 0];

/** Muda a ordem, as repetições e o tom das partes só neste repertório. Nulo = segue o mapa da versão. */
export function Arranjo({ valor, versao, musicaId, titulo, igrejaId, token, aoMudar }: { valor: ParteMapa[] | null; versao: VersaoMusica; musicaId: string; titulo: string; igrejaId: string; token: string; aoMudar: (a: ParteMapa[] | null) => void }) {
  const [aberto, setAberto] = useState(false);
  const [escrito, setEscrito] = useState<string | null>(null);
  const [noTom, setNoTom] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const cliente = useQueryClient();
  const daVersao = versao.mapa;
  const atual = valor ?? daVersao;
  const guardar = useMutation({
    mutationFn: () => api.salvarVersao(token, igrejaId, musicaId, versaoComOArranjo(versao, atual), versao.id),
    onSuccess: async () => {
      await Promise.all(['musicas-igreja', 'musica', 'cultos', 'repertorios', 'letras-culto'].map((chave) => cliente.invalidateQueries({ queryKey: [chave, igrejaId] })));
      setConfirmando(false);
      // Agora a ordem é a da própria versão. Só a mudança de tom continua sendo deste repertório.
      aoMudar(arranjoOuNulo(atual, semMudarTom(atual)));
    },
  });
  const outros = useQuery({ queryKey: ['repertorios', igrejaId], queryFn: () => api.repertorios(token, igrejaId), enabled: aberto });
  const lido = lerMapaEscrito(escrito ?? '');
  const temOrdemPropria = !!valor && !!arranjoOuNulo(semMudarTom(valor), daVersao);
  const mudar = (novo: ParteMapa[]) => aoMudar(arranjoOuNulo(novo, daVersao));
  if (!aberto) {
    return (
      <>
        <Acao titulo={tr('Arranjo')} rotulo={tr('Mudar o arranjo de {0} neste repertório', titulo)} aoTocar={() => setAberto(true)} />
        {valor && <View style={estilos.inteira}><Texto suave>{tr('Arranjo só daqui: {0}', mapaEscrito(valor))}</Texto></View>}
      </>
    );
  }
  // As partes da música vêm primeiro; as outras continuam à mão.
  const opcoes = [...new Set([...daVersao.map((p) => p.parte), ...PARTES])];
  const usados = arranjosUsados(outros.data?.itens ?? [], versao.id, atual);
  return (
    <View style={estilos.quadro}>
      <Texto suave>{tr('{0} Vale só neste repertório. A versão da igreja não muda.', atual.length === 0 ? tr('Toque nas partes na ordem em que a banda vai tocar.') : tr('Mude a ordem e as repetições.'))}</Texto>
      {usados.length > 0 && (
        <>
          <Texto forte>{tr('Usado em outros repertórios')}</Texto>
          {usados.map((u, n) => (
            <View key={n} style={estilos.linha}>
              <View style={{ flex: 1 }}>
                <Texto>{mapaEscrito(u.arranjo)}</Texto>
                <Texto suave>{u.data ? dataBonita(u.data) : tr('No repertório {0}', u.nome)}</Texto>
              </View>
              <Acao titulo={tr('Usar')} rotulo={tr('Usar o arranjo {0}', mapaEscrito(u.arranjo))} aoTocar={() => { mudar(u.arranjo); setEscrito(null); }} />
            </View>
          ))}
        </>
      )}
      {atual.map((p, n) => (
        <View key={n} style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.parte}>{`${n + 1}. ${tr(p.parte)}`}</Text>
            {!!p.mudaTom && <Texto suave>{textoMudaTom(p.mudaTom)}</Texto>}
          </View>
          <Redondo rotulo={tr('Menos vezes: {0}', tr(p.parte))} texto="−" aoTocar={() => mudar(atual.map((x, k) => (k === n ? { ...x, vezes: Math.max(1, x.vezes - 1) } : x)))} />
          <Text style={estilos.vezes}>{tr('{0}x', p.vezes)}</Text>
          <Redondo rotulo={tr('Mais vezes: {0}', tr(p.parte))} texto="+" aoTocar={() => mudar(atual.map((x, k) => (k === n ? { ...x, vezes: Math.min(16, x.vezes + 1) } : x)))} />
          <Redondo rotulo={tr('Subir {0}', tr(p.parte))} texto="↑" aoTocar={() => mudar(mover(atual, n, n - 1))} />
          {/* A última não sai: sem nenhuma parte, voltaria o mapa inteiro da versão. */}
          {atual.length > 1 && <Redondo rotulo={tr('Tirar {0}', tr(p.parte))} texto="✕" alerta aoTocar={() => mudar(atual.filter((_, k) => k !== n))} />}
        </View>
      ))}
      {atual.length < MAXIMO_DE_PARTES && <Fila>{opcoes.map((parte) => <Acao key={parte} titulo={`+ ${tr(parte)}`} aoTocar={() => mudar(porNoFim(atual, parte, daVersao))} />)}</Fila>}
      {noTom !== null && atual.length > 0 && (
        <>
          <Texto suave>{tr('Em que parte o tom muda? Dali em diante a cifra deste culto já vem no tom novo.')}</Texto>
          <Pilulas opcoes={atual.map((p, n) => ({ valor: String(n), rotulo: `${n + 1}. ${p.parte}` }))} valor={String(Math.min(noTom, atual.length - 1))} aoEscolher={(v) => setNoTom(Number(v))} />
          <Pilulas opcoes={TONS.map((t) => ({ valor: String(t), rotulo: textoMudaTom(t) || tr('não muda') }))} valor={String(atual[Math.min(noTom, atual.length - 1)]!.mudaTom ?? 0)}
            aoEscolher={(t) => mudar(mudarTomNaParte(atual, Math.min(noTom, atual.length - 1), Number(t)))} />
        </>
      )}
      {escrito !== null && (
        <>
          <Campo value={escrito} onChangeText={setEscrito} multiline accessibilityLabel={tr('Arranjo escrito de {0}', titulo)} placeholder={tr('Intro, Verso, Refrão 2x, Ponte 4x, Refrão 3x')} />
          {lido.length > 0 && <Texto suave>{mapaEscrito(lido)}</Texto>}
        </>
      )}
      <Fila>
        {escrito === null ? <Acao titulo={tr('Escrever de uma vez')} aoTocar={() => setEscrito('')} />
          : lido.length > 0 && <Acao titulo={tr('Usar este arranjo')} aoTocar={() => { mudar(aproveitar(lido, daVersao)); setEscrito(null); }} />}
        {atual.length > 0 && <Acao titulo={noTom === null ? tr('Mudar o tom numa parte') : tr('Fechar o tom')} aoTocar={() => setNoTom((t) => (t === null ? atual.length - 1 : null))} />}
        {valor && <Acao titulo={tr('Voltar ao da versão')} aoTocar={() => { aoMudar(null); setEscrito(null); }} />}
        {temOrdemPropria && versao.daIgreja && !confirmando && <Acao titulo={tr('Guardar na versão')} rotulo={tr('Guardar esta ordem na versão {0} de {1}', versao.nome, titulo)} aoTocar={() => setConfirmando(true)} />}
        <Acao titulo={tr('Fechar')} rotulo={tr('Fechar o arranjo de {0}', titulo)} aoTocar={() => { setAberto(false); setEscrito(null); }} />
      </Fila>
      {temOrdemPropria && confirmando && (
        <>
          <Texto>{tr('A versão {0} passa a ter esta ordem, e todo repertório que usa a versão, sem arranjo próprio, também.', versao.nome)}</Texto>
          <Fila>
            <Acao titulo={guardar.isPending ? tr('Guardando…') : tr('Guardar')} rotulo={tr('Guardar esta ordem na versão')} aoTocar={() => { if (!guardar.isPending) guardar.mutate(); }} />
            <Acao titulo={tr('Cancelar')} rotulo={tr('Não guardar na versão')} aoTocar={() => { setConfirmando(false); guardar.reset(); }} />
          </Fila>
          {guardar.isError && <Aviso>{guardar.error.message}</Aviso>}
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  inteira: { width: '100%' },
  quadro: { width: '100%', gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  parte: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  vezes: { minWidth: 24, textAlign: 'center', fontFamily: fontes.textoForte, color: cores.texto },
});
