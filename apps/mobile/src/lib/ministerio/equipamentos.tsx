import { tr } from '@/lib/idioma';
import type { Equipamento, EstadoEquipamento, MudarEquipamento } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, baixarTexto } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { textoDaDevolucao, textoDaRevisao } from './devolucao';
import { prazoDaquiA } from './metas-prazo';

const DEVOLVER = [{ rotulo: tr('3 dias'), dias: 3 }, { rotulo: tr('1 semana'), dias: 7 }, { rotulo: tr('2 semanas'), dias: 14 }, { rotulo: tr('Sem data'), dias: null }] as const;
const REVISAR = [{ rotulo: tr('Todo mês'), meses: 1 }, { rotulo: tr('3 meses'), meses: 3 }, { rotulo: tr('6 meses'), meses: 6 }, { rotulo: tr('1 ano'), meses: 12 }, { rotulo: tr('Não revisar'), meses: null }] as const;
const ROTULO: Record<EstadoEquipamento, string> = { ok: 'Ok', defeito: tr('Com defeito'), conserto: tr('Em conserto'), emprestado: tr('Emprestado') };
const TOM: Record<EstadoEquipamento, 'marca' | 'ambar' | 'neutro' | 'alerta'> = { ok: 'marca', defeito: 'alerta', conserto: 'ambar', emprestado: 'neutro' };

/** Equipamentos do ministério na página dele: a liderança cadastra e cuida; quem é do ministério avisa defeito. */
export function EquipamentosDoMinisterio({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['equipamentos', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.equipamentos(token, igrejaId, ministerioId) });
  const [aberto, setAberto] = useState(false);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [nome, setNome] = useState('');
  const [qtd, setQtd] = useState('1');
  const recarregar = () => void cliente.invalidateQueries({ queryKey: chave });
  const cadastrar = useMutation({
    mutationFn: () => api.cadastrarEquipamento(token, igrejaId, ministerioId, { nome: nome.trim(), quantidade: Math.max(1, Math.min(999, Number(qtd) || 1)) }),
    onSuccess: () => { setNome(''); setQtd('1'); recarregar(); },
  });
  if (!q.data) return null;
  const { lideranca, comProblema, atrasados, revisaoVencida, itens } = q.data;
  if (!lideranca && itens.length === 0) return null;
  const visiveis = mostrarTodos ? itens : itens.slice(0, 6);

  return (
    <Cartao titulo={tr('🎛️ Equipamentos')} acao={comProblema + atrasados + revisaoVencida > 0
      ? <Etiqueta tom="ambar">{[comProblema && tr('{0} com problema', comProblema), atrasados && `${atrasados} ${atrasados === 1 ? 'atrasado' : 'atrasados'}`,
          revisaoVencida && tr('{0} para revisar', revisaoVencida)].filter(Boolean).join(' · ')}</Etiqueta>
      : undefined}>
      {itens.length === 0 && <Texto suave>{tr('Cadastre microfones, cabos, pedestais e o que mais o ministério usa. Quem é do ministério avisa aqui quando algo quebrar.')}</Texto>}
      {visiveis.map((e) => <Item key={e.id} e={e} lideranca={lideranca} igrejaId={igrejaId} ministerioId={ministerioId} token={token} aoMudar={recarregar} />)}
      {itens.length > 6 && (
        <Pressable accessibilityRole="button" onPress={() => setMostrarTodos(!mostrarTodos)} style={estilos.acao}>
          <Text style={estilos.link}>{mostrarTodos ? tr('Mostrar menos') : tr('Ver todos ({0})', itens.length)}</Text>
        </Pressable>
      )}
      {Platform.OS === 'web' && itens.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => void baixarPlanilha(token, igrejaId, ministerioId)} style={estilos.acao}>
          <Text style={estilos.link}>{tr('📥 Baixar a lista em planilha (Excel)')}</Text>
        </Pressable>
      )}
      {lideranca && !aberto && <Botao secundario titulo={tr('Cadastrar equipamento')} onPress={() => setAberto(true)} />}
      {lideranca && aberto && (
        <View style={{ gap: espaco.p }}>
          <View style={{ flexDirection: 'row', gap: espaco.p, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Campo value={nome} onChangeText={(t) => setNome(t.slice(0, 80))} accessibilityLabel={tr('Nome do equipamento')} placeholder={tr('Ex.: Microfone sem fio')} /></View>
            <View style={{ width: 76 }}><Campo value={qtd} onChangeText={(t) => setQtd(t.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel={tr('Quantidade')} /></View>
          </View>
          {cadastrar.isError && <Texto>{cadastrar.error.message}</Texto>}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao titulo={tr('Cadastrar')} onPress={() => cadastrar.mutate()} carregando={cadastrar.isPending} desabilitado={nome.trim().length < 2} /></View>
            <View style={{ flex: 1 }}><Botao secundario titulo={tr('Fechar')} onPress={() => setAberto(false)} /></View>
          </View>
        </View>
      )}
    </Cartao>
  );
}

/** Só no navegador: baixa os equipamentos numa planilha que abre no Excel. */
async function baixarPlanilha(token: string, igrejaId: string, ministerioId: string) {
  const csv = await baixarTexto(token, `/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/equipamentos/planilha`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'equipamentos.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function Item({ e, lideranca, igrejaId, ministerioId, token, aoMudar }: {
  e: Equipamento; lideranca: boolean; igrejaId: string; ministerioId: string; token: string; aoMudar: () => void;
}) {
  const [modo, setModo] = useState<null | 'defeito' | 'emprestar' | 'revisao'>(null);
  const [nota, setNota] = useState('');
  const [dias, setDias] = useState<number | null>(7);
  const fim = () => { setModo(null); setNota(''); setDias(7); aoMudar(); };
  const devolucao = e.estado === 'emprestado' && e.devolverAte ? textoDaDevolucao(e.devolverAte, new Date()) : null;
  const avisar = useMutation({ mutationFn: () => api.avisarDefeito(token, igrejaId, ministerioId, e.id, nota.trim()), onSuccess: fim });
  const mudar = useMutation({ mutationFn: (corpo: MudarEquipamento) => api.mudarEquipamento(token, igrejaId, ministerioId, e.id, corpo), onSuccess: fim });
  const revisado = useMutation({ mutationFn: () => api.equipamentoRevisado(token, igrejaId, ministerioId, e.id), onSuccess: aoMudar });
  const revisao = e.revisarEm && e.revisarCadaMeses ? textoDaRevisao(e.revisarEm, e.revisarCadaMeses, new Date()) : null;
  const apagar = useMutation({ mutationFn: () => api.apagarEquipamento(token, igrejaId, ministerioId, e.id), onSuccess: aoMudar });
  const ocupado = avisar.isPending || mudar.isPending || apagar.isPending || revisado.isPending;
  return (
    <View style={estilos.item}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, flexWrap: 'wrap' }}>
        <Text style={estilos.nome}>{e.quantidade > 1 ? `${e.nome} (${e.quantidade})` : e.nome}</Text>
        <Etiqueta tom={TOM[e.estado]}>{ROTULO[e.estado]}</Etiqueta>
      </View>
      {e.nota && <Text style={estilos.suave}>{`${e.estado === 'emprestado' ? tr('Com quem: ') : ''}${e.nota}${e.alteradoPor && e.estado !== 'ok' ? ` · ${e.alteradoPor}` : ''}`}</Text>}
      {devolucao && <Text style={[estilos.suave, devolucao.atrasado && { color: cores.alerta }]}>{devolucao.texto}</Text>}
      {revisao && <Text style={[estilos.suave, revisao.vencida && { color: cores.alerta }]}>{`🧰 ${revisao.texto}`}</Text>}
      {modo === 'revisao' && (
        <View style={{ gap: espaco.p }}>
          <Text style={estilos.suave}>{tr('Revisar (trocar cordas, pilhas, conferir cabos) de quanto em quanto tempo?')}</Text>
          <View style={{ flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' }}>
            {REVISAR.map((r) => (
              <Pressable key={r.rotulo} accessibilityRole="radio" aria-checked={e.revisarCadaMeses === r.meses} disabled={ocupado}
                onPress={() => mudar.mutate({ revisarCadaMeses: r.meses })} style={[estilos.chip, e.revisarCadaMeses === r.meses && estilos.chipAtivo]}>
                <Text style={estilos.chipTexto}>{r.rotulo}</Text>
              </Pressable>
            ))}
          </View>
          <Botao secundario titulo={tr('Fechar')} onPress={() => setModo(null)} />
        </View>
      )}
      {modo && modo !== 'revisao' && (
        <View style={{ gap: espaco.p }}>
          <Campo value={nota} onChangeText={(t) => setNota(t.slice(0, 200))} accessibilityLabel={modo === 'defeito' ? tr('O que aconteceu') : tr('Com quem está')}
            placeholder={modo === 'defeito' ? tr('O que aconteceu? Ex.: chiando quando mexe') : tr('Com quem está? Ex.: com o Jovens')} />
          {modo === 'emprestar' && (
            <View style={{ flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap', alignItems: 'center' }}>
              <Text style={estilos.suave}>{tr('Volta em:')}</Text>
              {DEVOLVER.map((d) => (
                <Pressable key={d.rotulo} accessibilityRole="radio" aria-checked={dias === d.dias} onPress={() => setDias(d.dias)}
                  style={[estilos.chip, dias === d.dias && estilos.chipAtivo]}>
                  <Text style={estilos.chipTexto}>{d.rotulo}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}>
              <Botao titulo={modo === 'defeito' ? tr('Avisar a liderança') : tr('Emprestar')} carregando={ocupado} desabilitado={nota.trim().length < 3}
                onPress={() => (modo === 'defeito' ? avisar.mutate() : mudar.mutate({ estado: 'emprestado', nota: nota.trim(), devolverAte: dias === null ? null : prazoDaquiA(dias, new Date()) }))} />
            </View>
            <View style={{ flex: 1 }}><Botao secundario titulo={tr('Cancelar')} onPress={() => setModo(null)} /></View>
          </View>
        </View>
      )}
      {!modo && (
        <View style={{ flexDirection: 'row', gap: espaco.m, flexWrap: 'wrap', alignItems: 'center' }}>
          {e.estado !== 'defeito' && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Avisar defeito em {0}', e.nome)} disabled={ocupado} onPress={() => setModo('defeito')} style={estilos.acao}>
              <Text style={estilos.alerta}>{tr('Avisar defeito')}</Text>
            </Pressable>
          )}
          {lideranca && e.estado === 'defeito' && (
            <Pressable accessibilityRole="button" disabled={ocupado} onPress={() => mudar.mutate({ estado: 'conserto' })} style={estilos.acao}>
              <Text style={estilos.link}>{tr('Mandou consertar')}</Text>
            </Pressable>
          )}
          {lideranca && e.estado === 'ok' && (
            <Pressable accessibilityRole="button" disabled={ocupado} onPress={() => setModo('emprestar')} style={estilos.acao}>
              <Text style={estilos.link}>{tr('Emprestar')}</Text>
            </Pressable>
          )}
          {lideranca && e.estado !== 'ok' && (
            <Pressable accessibilityRole="button" disabled={ocupado} onPress={() => mudar.mutate({ estado: 'ok' })} style={estilos.acao}>
              <Text style={estilos.link}>{e.estado === 'emprestado' ? tr('Voltou') : tr('Está ok')}</Text>
            </Pressable>
          )}
          {lideranca && revisao?.vencida && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Marcar {0} como revisado hoje', e.nome)} disabled={ocupado} onPress={() => revisado.mutate()} style={estilos.acao}>
              <Text style={estilos.link}>{tr('Revisado hoje')}</Text>
            </Pressable>
          )}
          {lideranca && (
            <Pressable accessibilityRole="button" disabled={ocupado} onPress={() => setModo('revisao')} style={estilos.acao}>
              <Text style={estilos.link}>{tr('Revisão')}</Text>
            </Pressable>
          )}
          {lideranca && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar {0}', e.nome)} disabled={ocupado} onPress={() => apagar.mutate()} style={estilos.acao}>
              <Text style={estilos.alerta}>{tr('Apagar')}</Text>
            </Pressable>
          )}
        </View>
      )}
      {(avisar.isError || mudar.isError || revisado.isError) && <Texto>{(avisar.error ?? mudar.error ?? revisado.error)!.message}</Texto>}
    </View>
  );
}

const estilos = StyleSheet.create({
  chip: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.neutroSuave },
  chipAtivo: { backgroundColor: cores.primariaFundo },
  chipTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  item: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  nome: { fontFamily: fontes.titulo, color: cores.texto, fontSize: 16, flexShrink: 1 },
  suave: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 14 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  alerta: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 15 },
});
