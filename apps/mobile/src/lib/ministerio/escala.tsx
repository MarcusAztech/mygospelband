import type { Culto, Membro, SugestaoEscala } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { FUNCOES, IconeInstrumento } from '../instrumentos';
import { SeletorTom } from '../seletor-tom';
import { cores, espaco, fontes, raio } from '../tema';
import { FUNCAO_DO_INSTRUMENTO, type InstrumentoApi } from './cores';

/** Link do WhatsApp com a mensagem pronta, a partir de um número com DDD (com ou sem +55). */
export function linkWhatsapp(contato: string, mensagem: string): string | null {
  const digitos = contato.replace(/\D/g, '');
  if (digitos.length < 10) return null;
  const numero = digitos.length <= 11 ? `55${digitos}` : digitos;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

/** Escolhe uma ou mais funções por ícone. */
function Funcoes({ escolhidas, aoMudar }: { escolhidas: string[]; aoMudar: (f: string[]) => void }) {
  return (
    <View style={estilos.funcoes}>
      {FUNCOES.map((f) => {
        const ativa = escolhidas.includes(f);
        return (
          <Pressable key={f} accessibilityRole="checkbox" accessibilityState={{ checked: ativa }} accessibilityLabel={f}
            onPress={() => aoMudar(ativa ? escolhidas.filter((x) => x !== f) : [...escolhidas, f])}
            style={[estilos.funcao, ativa && estilos.funcaoAtiva]}>
            <IconeInstrumento funcao={f} cor={ativa ? cores.sobrePrimaria : cores.primariaTexto} tamanho={26} />
            <Text style={[estilos.textoFuncao, ativa && { color: cores.sobrePrimaria }]}>{f}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Cartão de pessoa para escolher por avatar e nome. */
function Pessoa({ nome, avatar, ativa, escalada, naoPode, aoEscolher }: {
  nome: string; avatar: string | null; ativa: boolean; escalada: boolean; naoPode: boolean; aoEscolher: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: ativa }}
      accessibilityLabel={`${nome}${naoPode ? ', marcou que não pode' : ''}`} onPress={aoEscolher}
      style={[estilos.pessoa, ativa && estilos.pessoaAtiva, naoPode && !ativa && { opacity: 0.6 }]}>
      <Avatar nome={nome} pixel={avatar} tamanho={48} />
      <Text style={estilos.nomePessoa} numberOfLines={2}>{nome}</Text>
      {escalada && <Text style={estilos.jaEscalada}>✓ escalado</Text>}
      {naoPode && !escalada && <Text style={estilos.naoPode}>não pode</Text>}
    </Pressable>
  );
}

/**
 * Escala do culto: quem já está (com convidados de fora) e como escalar alguém
 * escolhendo por avatar + nome, em uma ou mais funções, ou chamando alguém de fora.
 */
export function EscalaDoCulto({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token, igrejaId) });
  const ministerio = ministerios.data?.itens.find((m) => m.id === culto.ministerioId);
  const indisponiveis = useQuery({
    queryKey: ['indisponiveis', igrejaId, culto.id], queryFn: () => api.indisponiveisNoCulto(token, igrejaId, culto.id),
  });
  const naoPodem = new Set(indisponiveis.data?.membroIds ?? []);
  const [membroId, setMembroId] = useState<string | null>(null);
  const [funcoes, setFuncoes] = useState<string[]>([]);
  const [tom, setTom] = useState('');
  const [deFora, setDeFora] = useState(false);
  const [convNome, setConvNome] = useState('');
  const [convContato, setConvContato] = useState('');
  const [convFuncoes, setConvFuncoes] = useState<string[]>([]);
  const [chamar, setChamar] = useState<{ nome: string; link: string } | null>(null);
  const atualizar = () => Promise.all([
    cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }),
  ]);

  // Do ministério primeiro (com os instrumentos de cada um), depois o resto da igreja.
  const grupos = useMemo(() => {
    const todos = membros.data?.itens ?? [];
    if (!ministerio) return [{ titulo: 'Membros da igreja', pessoas: todos }];
    const ids = new Set(ministerio.membros.map((m) => m.membroId));
    return [
      { titulo: `Do ${ministerio.nome}`, pessoas: todos.filter((m) => ids.has(m.id)) },
      { titulo: 'Outros da igreja', pessoas: todos.filter((m) => !ids.has(m.id)) },
    ].filter((g) => g.pessoas.length > 0);
  }, [membros.data, ministerio]);
  const escalados = new Set(culto.escala.flatMap((e) => (e.membroId ? [e.membroId] : [])));

  function escolher(m: Membro) {
    setMembroId(m.id);
    const doMinisterio = ministerio?.membros.find((x) => x.membroId === m.id)?.instrumentos ?? m.instrumentos;
    setFuncoes((doMinisterio as InstrumentoApi[]).map((i) => FUNCAO_DO_INSTRUMENTO[i]).filter((f) => (FUNCOES as readonly string[]).includes(f)));
  }

  const escalar = useMutation({
    mutationFn: async () => {
      for (const f of funcoes) await api.escalar(token, igrejaId, culto.id, membroId!, f, tom.trim());
    },
    onSuccess: () => { setMembroId(null); setFuncoes([]); setTom(''); return atualizar(); },
  });
  const convidar = useMutation({
    mutationFn: async () => {
      for (const f of convFuncoes) await api.escalarConvidado(token, igrejaId, culto.id, convNome.trim(), convContato.trim(), f);
    },
    onSuccess: () => {
      const data = new Date(culto.data).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const link = linkWhatsapp(convContato, `Oi, ${convNome.trim().split(' ')[0]}! Você topa tocar com a gente (${convFuncoes.join(' e ')}) ${data}${culto.local ? ` no ${culto.local}` : ''}?`);
      setChamar(link ? { nome: convNome.trim(), link } : null);
      setConvNome(''); setConvContato(''); setConvFuncoes([]); setDeFora(false);
      return atualizar();
    },
  });
  const [sugestao, setSugestao] = useState<SugestaoEscala | null>(null);
  const [fora, setFora] = useState<Set<number>>(new Set());
  const sugerir = useMutation({
    mutationFn: () => api.sugestaoEscala(token, igrejaId, culto.id),
    onSuccess: (s) => { setSugestao(s); setFora(new Set()); },
  });
  const aceitar = useMutation({
    mutationFn: async () => {
      for (const [k, s] of (sugestao?.sugestoes ?? []).entries()) {
        if (!fora.has(k)) await api.escalar(token, igrejaId, culto.id, s.membroId, s.funcao);
      }
    },
    onSuccess: () => { setSugestao(null); return atualizar(); },
  });
  const tirar = useMutation({ mutationFn: (escalaId: string) => api.desescalar(token, igrejaId, escalaId), onSuccess: atualizar });

  return (
    <Cartao titulo="Escala">
      {culto.escala.length === 0 && <Texto suave>Ninguém escalado ainda.</Texto>}
      {culto.escala.map((e) => (
        <View key={e.id} style={estilos.linha}>
          <Avatar nome={e.nome} pixel={e.avatar} tamanho={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={estilos.linhaNome}>
              <Texto forte>{e.nome}</Texto>
              {e.convidado && <Etiqueta tom="ambar">De fora</Etiqueta>}
            </View>
            <View style={estilos.linhaFuncao}>
              <IconeInstrumento funcao={e.funcao} cor={cores.primariaTexto} tamanho={16} />
              <Text style={estilos.textoLinhaFuncao}>{`${e.funcao}${e.tom ? ` · tom ${e.tom}` : ''}`}</Text>
            </View>
            {e.indisponivel && <Text style={estilos.aviso}>Marcou que está indisponível nesta data</Text>}
          </View>
          {e.convidado && e.contato && linkWhatsapp(e.contato, 'Oi!') && (
            <Pressable accessibilityRole="link" accessibilityLabel={`Chamar ${e.nome} no WhatsApp`} style={estilos.whats}
              onPress={() => void Linking.openURL(linkWhatsapp(e.contato!, `Oi, ${e.nome.split(' ')[0]}! Tudo certo para ${e.funcao.toLowerCase()} no culto?`)!)}>
              <Text style={estilos.textoWhats}>WhatsApp</Text>
            </Pressable>
          )}
          <Pressable accessibilityLabel={`Tirar ${e.nome} (${e.funcao}) da escala`} onPress={() => tirar.mutate(e.id)} style={estilos.remover}>
            <Text style={estilos.textoRemover}>Tirar</Text>
          </Pressable>
        </View>
      ))}

      {chamar && (
        <View style={estilos.chamar}>
          <Texto forte>{`${chamar.nome} entrou na escala. Quer mandar o convite agora?`}</Texto>
          <Botao titulo="Chamar no WhatsApp" onPress={() => { void Linking.openURL(chamar.link); setChamar(null); }} />
        </View>
      )}

      {!sugestao ? (
        <Botao secundario titulo="Sugerir a escala (rodízio)" onPress={() => sugerir.mutate()} carregando={sugerir.isPending} />
      ) : (
        <View style={estilos.escolha}>
          <Texto forte>Sugestão por rodízio</Texto>
          <Texto suave>Quem tocou menos nos últimos 60 dias, sem quem marcou que não pode. Toque para tirar alguém.</Texto>
          {sugestao.sugestoes.length === 0 && <Texto>Não sobrou ninguém para sugerir.</Texto>}
          {sugestao.sugestoes.map((s, k) => {
            const ativa = !fora.has(k);
            return (
              <Pressable key={`${s.funcao}-${s.membroId}`} accessibilityRole="checkbox" accessibilityState={{ checked: ativa }}
                accessibilityLabel={`${s.nome} em ${s.funcao}`}
                onPress={() => setFora((f) => { const n = new Set(f); if (ativa) n.add(k); else n.delete(k); return n; })}
                style={[estilos.linha, !ativa && { opacity: 0.4 }]}>
                <Avatar nome={s.nome} pixel={s.avatar} tamanho={36} />
                <View style={{ flex: 1 }}>
                  <View style={estilos.linhaFuncao}>
                    <IconeInstrumento funcao={s.funcao} cor={cores.primariaTexto} tamanho={16} />
                    <Texto forte>{`${s.funcao}: ${s.nome}`}</Texto>
                  </View>
                  <Text style={estilos.textoLinhaFuncao}>{s.motivo}</Text>
                </View>
                <Text style={estilos.marca}>{ativa ? '✓' : ''}</Text>
              </Pressable>
            );
          })}
          {sugestao.semGente.length > 0 && (
            <Text style={estilos.aviso}>{`Ninguém livre para: ${sugestao.semGente.join(', ')}. Dá para chamar alguém de fora.`}</Text>
          )}
          {aceitar.isError && <Texto>{aceitar.error.message}</Texto>}
          <Botao titulo={`Escalar ${sugestao.sugestoes.length - fora.size} ${sugestao.sugestoes.length - fora.size === 1 ? 'pessoa' : 'pessoas'}`}
            onPress={() => aceitar.mutate()} carregando={aceitar.isPending} desabilitado={sugestao.sugestoes.length - fora.size === 0} />
          <Botao secundario titulo="Fechar a sugestão" onPress={() => setSugestao(null)} />
        </View>
      )}
      {sugerir.isError && <Texto>{sugerir.error.message}</Texto>}

      <Text style={estilos.subtitulo}>Quem vai tocar?</Text>
      {grupos.map((g) => (
        <View key={g.titulo} style={{ gap: espaco.p }}>
          <Text style={estilos.grupo}>{g.titulo}</Text>
          <View style={estilos.grade}>
            {g.pessoas.map((m) => (
              <Pessoa key={m.id} nome={m.nome} avatar={m.avatar} ativa={membroId === m.id} escalada={escalados.has(m.id)} naoPode={naoPodem.has(m.id)}
                aoEscolher={() => (membroId === m.id ? setMembroId(null) : escolher(m))} />
            ))}
          </View>
        </View>
      ))}
      {membroId && (
        <View style={estilos.escolha}>
          <Texto forte>Em quê? Pode marcar mais de um.</Texto>
          <Funcoes escolhidas={funcoes} aoMudar={setFuncoes} />
          <SeletorTom valor={tom} aoMudar={setTom} rotulo="Tom (opcional)" />
          {escalar.isError && <Texto>{escalar.error.message}</Texto>}
          <Botao titulo={funcoes.length > 1 ? `Escalar em ${funcoes.length} funções` : 'Escalar'} onPress={() => escalar.mutate()}
            carregando={escalar.isPending} desabilitado={funcoes.length === 0} />
        </View>
      )}

      {!deFora ? (
        <Botao secundario titulo="Chamar alguém de fora" onPress={() => setDeFora(true)} />
      ) : (
        <View style={estilos.escolha}>
          <Texto forte>Alguém de fora da igreja</Texto>
          <Texto suave>Fica só nesta escala. O contato aparece só para a liderança.</Texto>
          <Campo value={convNome} onChangeText={setConvNome} placeholder="Nome" autoComplete="name" />
          <Campo value={convContato} onChangeText={setConvContato} placeholder="WhatsApp com DDD (opcional)" keyboardType="phone-pad" autoComplete="tel" />
          <Funcoes escolhidas={convFuncoes} aoMudar={setConvFuncoes} />
          {convidar.isError && <Texto>{convidar.error.message}</Texto>}
          <Botao titulo="Pôr na escala" onPress={() => convidar.mutate()} carregando={convidar.isPending}
            desabilitado={convNome.trim().length < 2 || convFuncoes.length === 0} />
          <Botao secundario titulo="Cancelar" onPress={() => setDeFora(false)} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  linhaFuncao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  textoLinhaFuncao: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  grupo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.6 },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 12 },
  naoPode: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 11 },
  marca: { fontFamily: fontes.titulo, fontSize: 18, color: cores.primariaTexto, width: 20, textAlign: 'center' },
  remover: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: cores.alertaClaro },
  textoRemover: { fontFamily: fontes.textoForte, color: cores.alerta },
  whats: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, backgroundColor: cores.certoClaro },
  textoWhats: { fontFamily: fontes.textoForte, color: cores.certo, fontSize: 12 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pessoa: { width: 84, alignItems: 'center', gap: 4, paddingVertical: espaco.p, borderRadius: raio.campo, borderWidth: 2,
    borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  pessoaAtiva: { borderColor: cores.primaria, backgroundColor: cores.primariaFundo },
  nomePessoa: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.texto, textAlign: 'center', paddingHorizontal: 4 },
  jaEscalada: { fontFamily: fontes.textoMedio, fontSize: 10, color: cores.certo },
  escolha: { gap: espaco.p, padding: espaco.m, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  chamar: { gap: espaco.p, padding: espaco.m, borderRadius: raio.campo, backgroundColor: cores.certoClaro },
  funcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  funcao: { width: 76, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: raio.campo, borderWidth: 2,
    borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  funcaoAtiva: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  textoFuncao: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.texto },
});
