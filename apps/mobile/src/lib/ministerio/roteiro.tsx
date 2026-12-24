import { tr } from '@/lib/idioma';
import { duracaoLegivel, MOMENTOS_COMUNS, type Culto, type MomentoRoteiro } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { linkWhatsappGrupo } from '../mensagem-culto';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes, raio } from '../tema';
import { horaPrevista, opcoesDePosicao, roteiroDoCulto, textoDoRoteiro } from './roteiro-dados';

type Rascunho = { posicao: number; titulo: string; minutos: string; responsavel: string; notas: string; telao: string };

const paraRascunho = (m: MomentoRoteiro): Rascunho => ({
  posicao: m.posicao, titulo: m.titulo, minutos: m.duracaoMin ? String(m.duracaoMin) : '', responsavel: m.responsavel ?? '', notas: m.notas ?? '', telao: m.telao ?? '',
});
const paraMomento = (r: Rascunho): MomentoRoteiro => ({
  posicao: r.posicao, titulo: r.titulo.trim(), duracaoMin: Number(r.minutos) > 0 ? Math.min(180, Math.round(Number(r.minutos))) : null,
  responsavel: r.responsavel.trim() || null, notas: r.notas.trim() || null, telao: r.telao.trim() || null,
});

/** Roteiro do culto: momentos e músicas com horário previsto. A liderança monta; todo mundo vê. */
export function RoteiroDoCulto({ culto, igrejaId, token, lider }: { culto: Culto; igrejaId: string; token: string; lider: boolean }) {
  const cliente = useQueryClient();
  const chave = ['roteiro', culto.id];
  const roteiro = useQuery({ queryKey: chave, queryFn: () => api.roteiro(token, igrejaId, culto.id) });
  const [editando, setEditando] = useState<Rascunho[] | null>(null);
  const salvar = useMutation({
    mutationFn: (lista: Rascunho[]) => api.definirRoteiro(token, igrejaId, culto.id, lista.map(paraMomento)),
    onSuccess: (r) => { cliente.setQueryData(chave, r); setEditando(null); },
  });
  const momentos = roteiro.data?.momentos ?? [];
  const nMusicas = culto.repertorio.length;

  if (editando) {
    const mudar = (k: number, campo: Partial<Rascunho>) => setEditando(editando.map((r, i) => (i === k ? { ...r, ...campo } : r)));
    const mover = (k: number, passo: number) => {
      const j = k + passo;
      if (j < 0 || j >= editando.length) return;
      const nova = [...editando];
      [nova[k], nova[j]] = [nova[j]!, nova[k]!];
      setEditando(nova);
    };
    const validos = editando.every((r) => r.titulo.trim().length >= 2);
    return (
      <Cartao titulo={tr('Montar o roteiro')}>
        <Texto suave>{tr('As músicas vêm do repertório. Aqui entram os outros momentos e onde cada um fica.')}</Texto>
        {editando.map((r, k) => (
          <View key={k} style={estilos.momento}>
            <View style={estilos.linhaTopo}>
              <Text style={estilos.numero}>{k + 1}</Text>
              <View style={{ flex: 1 }}>
                <Campo value={r.titulo} onChangeText={(t) => mudar(k, { titulo: t })} placeholder={tr('Nome do momento')} maxLength={80} accessibilityLabel={tr('Momento {0}', k + 1)} />
              </View>
            </View>
            <View style={estilos.dupla}>
              <View style={{ width: 96 }}>
                <Campo value={r.minutos} onChangeText={(t) => mudar(k, { minutos: t.replace(/\D/g, '') })} placeholder={tr('min')} keyboardType="number-pad" accessibilityLabel={tr('Minutos')} />
              </View>
              <View style={{ flex: 1 }}>
                <Campo value={r.responsavel} onChangeText={(t) => mudar(k, { responsavel: t })} placeholder={tr('Quem conduz')} maxLength={80} />
              </View>
            </View>
            <Campo value={r.notas} onChangeText={(t) => mudar(k, { notas: t })} placeholder={tr('Anotação (opcional)')} maxLength={500} />
            <Campo value={r.telao} onChangeText={(t) => mudar(k, { telao: t })} placeholder={tr('No telão: versículo, aviso… (opcional)')} multiline maxLength={1000} accessibilityLabel={tr('Texto do telão, momento {0}', k + 1)} style={{ minHeight: 64 }} />
            {nMusicas > 0 && (
              <Pilulas opcoes={opcoesDePosicao(nMusicas)} valor={String(Math.min(r.posicao, nMusicas))} aoEscolher={(v) => mudar(k, { posicao: Number(v) })} />
            )}
            <View style={estilos.acoes}>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Subir')} onPress={() => mover(k, -1)} style={estilos.mini}><Text style={estilos.miniTexto}>↑</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Descer')} onPress={() => mover(k, 1)} style={estilos.mini}><Text style={estilos.miniTexto}>↓</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => setEditando(editando.filter((_, i) => i !== k))} style={estilos.mini}>
                <Text style={estilos.miniTexto}>{tr('Tirar')}</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <Texto suave>{tr('Acrescentar:')}</Texto>
        <View style={estilos.chips}>
          {MOMENTOS_COMUNS.map((t) => (
            <Pressable key={t} accessibilityRole="button" onPress={() => setEditando([...editando, {
              posicao: t === 'Abertura' || t === 'Oração' ? 0 : nMusicas, titulo: tr(t), minutos: '', responsavel: '', notas: '', telao: '',
            }])} style={estilos.chip}>
              <Text style={estilos.chipTexto}>{`+ ${tr(t)}`}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={() => setEditando([...editando, { posicao: nMusicas, titulo: '', minutos: '', responsavel: '', notas: '', telao: '' }])} style={estilos.chip}>
            <Text style={estilos.chipTexto}>{tr('+ Outro')}</Text>
          </Pressable>
        </View>
        {salvar.isError && <Texto>{salvar.error.message}</Texto>}
        <Botao titulo={tr('Salvar roteiro')} onPress={() => salvar.mutate(editando)} carregando={salvar.isPending} desabilitado={!validos} />
        <Botao secundario titulo={tr('Desistir')} onPress={() => setEditando(null)} />
      </Cartao>
    );
  }

  const r = roteiroDoCulto(culto, momentos);
  const temRoteiro = momentos.length > 0;
  return (
    <Cartao titulo={tr('Roteiro')} acao={r.totalMin ? <Etiqueta>{`≈ ${duracaoLegivel(r.totalMin)}`}</Etiqueta> : undefined}>
      {roteiro.isError && <Texto>{roteiro.error.message}</Texto>}
      {!temRoteiro && <Texto suave>{lider ? tr('Monte a ordem do culto: abertura, oração, palavra, avisos… entre as músicas.') : tr('A liderança ainda não montou o roteiro.')}</Texto>}
      {temRoteiro && r.itens.map((i, k) => (
        <View key={k} style={estilos.item}>
          <Text style={estilos.hora}>{horaPrevista(culto.data, i.inicioMin)}</Text>
          <View style={[estilos.marcador, i.tipo === 'musica' && estilos.marcadorMusica]} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[estilos.titulo, i.tipo === 'musica' && estilos.tituloMusica]}>
              {i.tipo === 'musica' ? `🎵 ${i.titulo}${i.tom ? ` · ${i.tom}` : ''}` : i.titulo}
            </Text>
            {i.tipo === 'momento' && (i.responsavel || i.minutos) && (
              <Text style={estilos.meta}>{[i.responsavel, i.minutos ? `${i.minutos} min` : null].filter(Boolean).join(' · ')}</Text>
            )}
            {i.tipo === 'momento' && momentos[i.indice]?.telao && <Text style={estilos.meta}>{tr('Tem texto para o telão')}</Text>}
            {i.tipo === 'momento' && i.notas && <Text style={estilos.meta}>{i.notas}</Text>}
          </View>
        </View>
      ))}
      {temRoteiro && <Texto suave>{tr('Fim previsto: {0}{1}', horaPrevista(culto.data, r.totalMin), r.itens.some((i) => i.tipo === 'musica' && i.estimado) ? tr(' (música sem duração conta 5 min)') : '')}</Texto>}
      {temRoteiro && (
        <Botao secundario titulo={tr('Mandar o roteiro no WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(textoDoRoteiro(culto, momentos)))} />
      )}
      {lider && <Botao secundario={temRoteiro} titulo={temRoteiro ? tr('Mudar o roteiro') : tr('Montar o roteiro')} onPress={() => setEditando(momentos.map(paraRascunho))} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.p },
  hora: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave, width: 44, marginTop: 2 },
  marcador: { width: 10, height: 10, borderRadius: 5, backgroundColor: cores.ambar, marginTop: 6 },
  marcadorMusica: { backgroundColor: cores.primaria },
  titulo: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  tituloMusica: { fontFamily: fontes.textoMedio, color: cores.primariaTexto },
  meta: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  momento: { gap: espaco.p, padding: espaco.p, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.campoBorda },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  numero: { fontFamily: fontes.titulo, fontSize: 18, color: cores.primariaTexto, width: 20, textAlign: 'center' },
  dupla: { flexDirection: 'row', gap: espaco.p },
  acoes: { flexDirection: 'row', gap: espaco.p },
  mini: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  miniTexto: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: raio.pilula, backgroundColor: cores.cartao, borderWidth: 2, borderColor: cores.campoBorda, borderStyle: 'dashed' },
  chipTexto: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.texto },
});
