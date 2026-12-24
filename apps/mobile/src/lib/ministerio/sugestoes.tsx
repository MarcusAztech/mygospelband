import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '../acessivel';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { quandoFoi } from '../recados';
import { cores, espaco, fontes, raio } from '../tema';

/**
 * Caixinha de sugestões na página do ministério. Quem é do ministério manda (com nome ou anônimo);
 * a liderança (da igreja ou do ministério) vê todas, marca como lida e apaga.
 */
export function SugestoesDoMinisterio({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['sugestoes', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.sugestoesMinisterio(token, igrejaId, ministerioId) });
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [anonima, setAnonima] = useState(false);
  const [mandada, setMandada] = useState<null | boolean>(null);
  const recarregar = () => { void cliente.invalidateQueries({ queryKey: chave }); void cliente.invalidateQueries({ queryKey: ['sugestoes-novas'] }); };
  const mandar = useMutation({
    mutationFn: () => api.mandarSugestao(token, igrejaId, ministerioId, texto.trim(), anonima),
    onSuccess: (r) => { setMandada(r.anonima); setTexto(''); setAnonima(false); setAberto(false); recarregar(); },
  });
  const marcar = useMutation({ mutationFn: (v: { id: string; lida: boolean }) => api.marcarSugestao(token, igrejaId, ministerioId, v.id, v.lida), onSuccess: recarregar });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarSugestao(token, igrejaId, ministerioId, id), onSuccess: recarregar });
  if (!q.data) return null;
  const { todas, naoLidas, itens } = q.data;
  const agora = new Date();

  return (
    <Cartao titulo={todas && naoLidas > 0 ? tr('💡 Caixinha de sugestões ({0} {1})', naoLidas, naoLidas === 1 ? tr('nova') : tr('novas')) : tr('💡 Caixinha de sugestões')}>
      {todas && itens.length === 0 && <Texto suave>{tr('Nenhuma sugestão ainda. Quem é do ministério pode mandar daqui, com nome ou sem.')}</Texto>}
      {todas && itens.map((s) => (
        <View key={s.id} style={[estilos.item, !s.lidaEm && estilos.nova]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            <Text style={estilos.autor}>{s.autor ? s.autor.nome.split(' ')[0] : tr('Anônima')}</Text>
            <Text style={estilos.quando}>{quandoFoi(s.criadoEm, agora)}</Text>
            {!s.lidaEm && <Etiqueta tom="marca">{tr('Nova')}</Etiqueta>}
          </View>
          <Texto>{s.texto}</Texto>
          <View style={{ flexDirection: 'row', gap: espaco.m }}>
            <Pressable accessibilityRole="button" disabled={marcar.isPending} onPress={() => marcar.mutate({ id: s.id, lida: !s.lidaEm })} style={estilos.acao}>
              <Text style={estilos.link}>{s.lidaEm ? tr('Marcar como nova') : tr('Marcar como lida')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar esta sugestão')} disabled={apagar.isPending} onPress={() => apagar.mutate(s.id)} style={estilos.acao}>
              <Text style={estilos.apagar}>{tr('Apagar')}</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {!todas && itens.length > 0 && (
        <View style={{ gap: espaco.pp }}>
          <Texto suave>{tr('Suas sugestões com nome:')}</Texto>
          {itens.slice(0, 5).map((s) => (
            <Text key={s.id} style={estilos.minha} numberOfLines={2}>{`${s.lidaEm ? tr('✓ Lida') : tr('• Enviada')} ${quandoFoi(s.criadoEm, agora)}: ${s.texto}`}</Text>
          ))}
        </View>
      )}
      {mandada !== null && <Texto>{mandada ? tr('Sugestão anônima enviada. Seu nome não ficou guardado.') : tr('Sugestão enviada para a liderança. Obrigado!')}</Texto>}
      {!aberto && <Botao secundario titulo={todas ? tr('Mandar uma sugestão') : tr('Mandar uma sugestão para a liderança')} onPress={() => { setAberto(true); setMandada(null); }} />}
      {aberto && (
        <View style={{ gap: espaco.p }}>
          <Campo value={texto} onChangeText={(t) => setTexto(t.slice(0, 1000))} multiline accessibilityLabel={tr('Sua sugestão')}
            placeholder={tr('Ideia para os ensaios, o som, o repertório…')} />
          <Pressable accessibilityRole="checkbox" aria-checked={anonima} {...pressionado(anonima)} onPress={() => setAnonima(!anonima)} style={estilos.caixa}>
            <Text style={estilos.marca}>{anonima ? '☑' : '☐'}</Text>
            <Text style={estilos.minha}>{tr('Mandar sem meu nome (nem você verá depois)')}</Text>
          </Pressable>
          {mandar.isError && <Texto>{mandar.error.message}</Texto>}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao titulo={tr('Mandar')} onPress={() => mandar.mutate()} carregando={mandar.isPending} desabilitado={texto.trim().length < 3} /></View>
            <View style={{ flex: 1 }}><Botao secundario titulo={tr('Cancelar')} onPress={() => setAberto(false)} /></View>
          </View>
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  nova: { borderLeftWidth: 3, borderLeftColor: cores.primaria },
  autor: { fontFamily: fontes.titulo, color: cores.texto, fontSize: 15 },
  quando: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 13 },
  minha: { fontFamily: fontes.texto, color: cores.texto, fontSize: 15, flexShrink: 1 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  apagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 15 },
  caixa: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 44 },
  marca: { fontSize: 22, color: cores.primaria },
});
