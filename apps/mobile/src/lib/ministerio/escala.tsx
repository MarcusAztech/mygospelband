import { tr, LOCALE } from '@/lib/idioma';
import { faltamNasVagas, fraseDasVagas, podeMarcarCheguei, type Culto, type Membro, type SugestaoEscala } from '@mgb/contratos';
import { horaCurta } from './cheguei';
import { resumoDaChegada } from './chegada-resumo';
import { ChamarParaVagas } from './vagas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { useIgreja } from '../igreja-atual';
import { FUNCOES, FUNCOES_TECNICAS, funcaoLivre, IconeInstrumento } from '../instrumentos';
import { SeletorTom } from '../seletor-tom';
import { cores, espaco, fontes, raio } from '../tema';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTO_DA_FUNCAO, type InstrumentoApi } from './cores';
import { EquipesNoCulto } from './equipes';
import { ModoDaEscala, PublicarRascunho } from './rascunho';
import { Marcar } from './repetir-culto';
import { pressionado } from '@/lib/acessivel';

/** Link do WhatsApp com a mensagem pronta, a partir de um número com DDD (com ou sem +55). */
export function linkWhatsapp(contato: string, mensagem: string): string | null {
  const digitos = contato.replace(/\D/g, '');
  if (digitos.length < 10) return null;
  const numero = digitos.length <= 11 ? `55${digitos}` : digitos;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

const STATUS = { pendente: tr('⏳ sem resposta'), confirmado: tr('✓ confirmou'), recusado: tr('✗ não pode ir') } as const;

/** Quem recusou: lista quem pode entrar no lugar (rodízio) e troca com um toque. */
function Substituir({ culto, igrejaId, token, escalaId, funcao, rascunho, aoTrocar }: {
  culto: Culto; igrejaId: string; token: string; escalaId: string; funcao: string; rascunho: boolean; aoTrocar: () => Promise<unknown>;
}) {
  const [aberto, setAberto] = useState(false);
  const lista = useQuery({
    queryKey: ['substitutos', culto.id, funcao], queryFn: () => api.substitutos(token, igrejaId, culto.id, funcao), enabled: aberto,
  });
  const trocar = useMutation({
    mutationFn: async (membroId: string) => {
      await api.escalar(token, igrejaId, culto.id, membroId, funcao, undefined, rascunho);
      await api.desescalar(token, igrejaId, escalaId);
    },
    onSuccess: aoTrocar,
  });
  if (!aberto) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setAberto(true)} style={estilos.substituir}>
        <Text style={estilos.textoSubstituir}>{tr('Achar substituto')}</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 6, marginTop: 4 }}>
      {lista.isPending && <Texto suave>{tr('Procurando…')}</Texto>}
      {lista.data?.itens.length === 0 && <Texto suave>{tr('Ninguém livre que toque isso. Dá para chamar alguém de fora.')}</Texto>}
      {lista.data?.itens.map((p) => (
        <Pressable key={p.membroId} accessibilityRole="button" accessibilityLabel={tr('Pôr {0} no lugar', p.nome)}
          disabled={trocar.isPending} onPress={() => trocar.mutate(p.membroId)} style={estilos.opcaoSub}>
          <Avatar nome={p.nome} pixel={p.avatar} tamanho={28} />
          <View style={{ flex: 1 }}>
            <Texto forte>{p.nome}</Texto>
            <Text style={estilos.textoLinhaFuncao}>{p.motivo}</Text>
          </View>
          <Text style={estilos.textoSubstituir}>{tr('Pôr no lugar')}</Text>
        </Pressable>
      ))}
      {trocar.isError && <Texto>{trocar.error.message}</Texto>}
    </View>
  );
}

/** Escolhe uma ou mais funções por ícone: banda, equipe técnica ou outra escrita à mão. */
function Funcoes({ escolhidas, aoMudar }: { escolhidas: string[]; aoMudar: (f: string[]) => void }) {
  const [outra, setOutra] = useState('');
  const conhecidas: readonly string[] = [...FUNCOES, ...FUNCOES_TECNICAS];
  const extras = escolhidas.filter((f) => !conhecidas.includes(f));
  const botao = (f: string) => {
    const ativa = escolhidas.includes(f);
    return (
      <Pressable key={f} accessibilityRole="checkbox" aria-checked={ativa} accessibilityLabel={f}
        onPress={() => aoMudar(ativa ? escolhidas.filter((x) => x !== f) : [...escolhidas, f])}
        style={[estilos.funcao, ativa && estilos.funcaoAtiva]}>
        <IconeInstrumento funcao={f} cor={ativa ? cores.sobrePrimaria : cores.primariaTexto} tamanho={26} />
        <Text style={[estilos.textoFuncao, ativa && { color: cores.sobrePrimaria }]}>{tr(f)}</Text>
      </Pressable>
    );
  };
  const somar = () => {
    const f = funcaoLivre(outra);
    if (f.length >= 2 && !escolhidas.includes(f)) aoMudar([...escolhidas, f]);
    setOutra('');
  };
  return (
    <View style={{ gap: espaco.p }}>
      <View style={estilos.funcoes}>{FUNCOES.map(botao)}</View>
      <Text style={estilos.grupoFuncoes}>{tr('Equipe técnica')}</Text>
      <View style={estilos.funcoes}>{FUNCOES_TECNICAS.map(botao)}{extras.map(botao)}</View>
      <View style={estilos.outra}>
        <View style={{ flex: 1 }}>
          <Campo value={outra} onChangeText={setOutra} placeholder={tr('Outra (ex.: Sax)')} maxLength={60}
            onSubmitEditing={somar} accessibilityLabel={tr('Outra função')} />
        </View>
        <Botao secundario titulo={tr('Somar')} onPress={somar} desabilitado={funcaoLivre(outra).length < 2} />
      </View>
    </View>
  );
}

/** Cartão de pessoa para escolher por avatar e nome. */
function Pessoa({ nome, avatar, ativa, escalada, naoPode, aoEscolher }: {
  nome: string; avatar: string | null; ativa: boolean; escalada: boolean; naoPode: boolean; aoEscolher: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" {...pressionado(ativa)}
      accessibilityLabel={`${nome}${naoPode ? tr(', marcou que não pode') : ''}`} onPress={aoEscolher}
      style={[estilos.pessoa, ativa && estilos.pessoaAtiva, naoPode && !ativa && { opacity: 0.6 }]}>
      <Avatar nome={nome} pixel={avatar} tamanho={48} />
      <Text style={estilos.nomePessoa} numberOfLines={2}>{nome}</Text>
      {escalada && <Text style={estilos.jaEscalada}>{tr('✓ escalado')}</Text>}
      {naoPode && !escalada && <Text style={estilos.naoPode}>{tr('não pode')}</Text>}
    </Pressable>
  );
}

/**
 * Escala do culto: quem já está (com convidados de fora) e como escalar alguém
 * escolhendo por avatar + nome, em uma ou mais funções, ou chamando alguém de fora.
 */
export function EscalaDoCulto({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const router = useRouter();
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token, igrejaId) });
  const ministerio = ministerios.data?.itens.find((m) => m.id === culto.ministerioId);
  const { lider, usuarioId } = useIgreja(igrejaId);
  // Só a liderança pode ver quem marcou que não pode (a API responde 403 para os outros).
  const indisponiveis = useQuery({
    queryKey: ['indisponiveis', igrejaId, culto.id], queryFn: () => api.indisponiveisNoCulto(token, igrejaId, culto.id),
    enabled: lider,
  });
  const naoPodem = new Set(indisponiveis.data?.membroIds ?? []);
  const [membroId, setMembroId] = useState<string | null>(null);
  const [funcoes, setFuncoes] = useState<string[]>([]);
  const [tom, setTom] = useState('');
  const [aprendiz, setAprendiz] = useState(false);
  const [deFora, setDeFora] = useState(false);
  const [convNome, setConvNome] = useState('');
  const [convContato, setConvContato] = useState('');
  const [convFuncoes, setConvFuncoes] = useState<string[]>([]);
  const [chamar, setChamar] = useState<{ nome: string; link: string } | null>(null);
  // Sem escolha nesta visita, segue o encontro: se já há rascunho, quem entrar também fica nele.
  const [modo, setModo] = useState<boolean | null>(null);
  const rascunho = modo ?? !!culto.escalaEmRascunho;
  const atualizar = () => Promise.all([
    cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }),
  ]);

  // Do ministério primeiro (com os instrumentos de cada um), depois o resto da igreja.
  const grupos = useMemo(() => {
    const todos = membros.data?.itens ?? [];
    if (!ministerio) return [{ titulo: tr('Membros da igreja'), pessoas: todos }];
    const ids = new Set(ministerio.membros.map((m) => m.membroId));
    return [
      { titulo: tr('Do {0}', ministerio.nome), pessoas: todos.filter((m) => ids.has(m.id)) },
      { titulo: tr('Outros da igreja'), pessoas: todos.filter((m) => !ids.has(m.id)) },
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
      for (const f of funcoes) await api.escalar(token, igrejaId, culto.id, membroId!, f, tom.trim(), rascunho, aprendiz);
    },
    onSuccess: () => { setMembroId(null); setFuncoes([]); setTom(''); setAprendiz(false); return atualizar(); },
  });
  const convidados = useQuery({ queryKey: ['convidados', igrejaId], queryFn: () => api.convidados(token, igrejaId), enabled: deFora });
  const jaNaEscala = new Set(culto.escala.filter((e) => e.convidado).map((e) => e.nome.trim().toLocaleLowerCase('pt-BR')));
  const anteriores = (convidados.data?.itens ?? []).filter((c) => !jaNaEscala.has(c.nome.toLocaleLowerCase('pt-BR'))).slice(0, 8);
  const convidar = useMutation({
    mutationFn: async () => {
      for (const f of convFuncoes) await api.escalarConvidado(token, igrejaId, culto.id, convNome.trim(), convContato.trim(), f, rascunho);
    },
    onSuccess: () => {
      const data = new Date(culto.data).toLocaleString(LOCALE, { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const link = linkWhatsapp(convContato, tr('Oi, {0}! Você topa tocar com a gente ({1}) {2}{3}?', convNome.trim().split(' ')[0], convFuncoes.map((x) => tr(x)).join(tr(' e ')), data, culto.local ? tr(' no {0}', culto.local) : ''));
      setChamar(link && !rascunho ? { nome: convNome.trim(), link } : null);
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
        if (!fora.has(k)) await api.escalar(token, igrejaId, culto.id, s.membroId, s.funcao, undefined, rascunho);
      }
    },
    onSuccess: () => { setSugestao(null); return atualizar(); },
  });
  // Gente de outro ministério para uma função sem ninguém: escala na hora e tira as outras opções daquela função.
  const chamarDeFora = useMutation({
    mutationFn: (p: { membroId: string; funcao: string }) => api.escalar(token, igrejaId, culto.id, p.membroId, p.funcao, undefined, rascunho),
    onSuccess: (_c, p) => {
      setSugestao((s) => s && { ...s, semGente: s.semGente.filter((f) => f !== p.funcao), deFora: s.deFora?.filter((d) => d.funcao !== p.funcao) });
      return atualizar();
    },
  });
  const tirar = useMutation({ mutationFn: (escalaId: string) => api.desescalar(token, igrejaId, escalaId), onSuccess: atualizar });
  const semResposta = new Set(culto.escala.filter((e) => !e.convidado && !e.rascunho && e.confirmacao === 'pendente' && !e.troca && e.usuarioId !== usuarioId).map((e) => e.usuarioId)).size;
  const futuro = new Date(culto.data) > new Date();
  // A chamada abre 3 horas antes (o ensaio às vezes começa cedo) e fica aberta depois.
  const chamadaAberta = new Date(culto.data).getTime() - Date.now() <= 3 * 3_600_000;
  const presenca = useMutation({
    mutationFn: (v: { escalaId: string; presente: boolean | null }) => api.definirPresenca(token, igrejaId, v.escalaId, v.presente),
    onSuccess: atualizar,
  });
  const cobrar = useMutation({ mutationFn: () => api.cobrarEscala(token, igrejaId, culto.id) });
  const chegada = resumoDaChegada(culto.escala);
  const mostrarChegada = chamadaAberta && chegada.total > 0 && (chegada.chegaram.length > 0 || podeMarcarCheguei(culto.data, new Date()));
  const veioDeUmaVez = useMutation({
    mutationFn: async () => { for (const id of chegada.paraVeio) await api.definirPresenca(token, igrejaId, id, true); },
    onSuccess: atualizar,
  });
  const faltam = ministerio?.vagas ? faltamNasVagas(ministerio.vagas, culto.escala) : [];

  return (
    <Cartao titulo={tr('Escala')}>
      <PublicarRascunho cultos={[culto]} igrejaId={igrejaId} token={token} aoPublicar={() => { setModo(null); return atualizar(); }} />
      {culto.escala.length === 0 && <Texto suave>{tr('Ninguém escalado ainda.')}</Texto>}
      {mostrarChegada && (
        <View style={estilos.chegada} accessibilityLiveRegion="polite">
          <Texto forte>{tr('👋 Chegaram {0} de {1}', chegada.chegaram.length, chegada.total)}</Texto>
          {chegada.faltam.length > 0 && <Texto suave>{tr('Ainda não marcaram: {0}', chegada.faltam.join(', '))}</Texto>}
          {chegada.paraVeio.length > 0 && (
            <Botao secundario titulo={tr('Marcar "Veio" para quem chegou ({0})', chegada.paraVeio.length)} onPress={() => veioDeUmaVez.mutate()} carregando={veioDeUmaVez.isPending} />
          )}
        </View>
      )}
      {futuro && faltam.length > 0 && <Etiqueta tom="ambar">{tr('Falta: {0}', fraseDasVagas(faltam))}</Etiqueta>}
      {futuro && faltam.length > 0 && !culto.escalaEmRascunho && <ChamarParaVagas cultoId={culto.id} igrejaId={igrejaId} token={token} falta={fraseDasVagas(faltam)} />}
      {futuro && ministerio?.vagas && faltam.length === 0 && culto.escala.length > 0 && <Etiqueta tom="marca">{tr('Vagas completas ✓')}</Etiqueta>}
      {culto.escala.map((e) => (
        <View key={e.id} style={estilos.linha}>
          <Avatar nome={e.nome} pixel={e.avatar} tamanho={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={estilos.linhaNome}>
              <Texto forte>{e.nome}</Texto>
              {e.convidado && <Etiqueta tom="ambar">{tr('De fora')}</Etiqueta>}
              {e.rascunho && <Etiqueta>{tr('Rascunho')}</Etiqueta>}
              {e.aprendiz && <Etiqueta tom="marca">{tr('Aprendiz')}</Etiqueta>}
              {e.fixo && <Etiqueta tom="marca">{tr('Lugar fixo')}</Etiqueta>}
            </View>
            <View style={estilos.linhaFuncao}>
              <IconeInstrumento funcao={e.funcao} cor={cores.primariaTexto} tamanho={16} />
              <Text style={estilos.textoLinhaFuncao}>{`${tr(e.funcao)}${e.tom ? tr(' · tom {0}', e.tom) : ''}`}</Text>
            </View>
            {e.indisponivel && <Text style={estilos.aviso}>{tr('Marcou que está indisponível nesta data')}</Text>}
            {e.passouDoLimite && <Text style={estilos.aviso}>{tr('Passa do tanto de vezes por mês que topa tocar')}</Text>}
            {e.choque && <Text style={estilos.aviso}>{e.choque}</Text>}
            {e.semJunto && <Text style={estilos.aviso}>{`👥 ${e.semJunto}`}</Text>}
            {e.troca && <Text style={estilos.aviso}>{tr('🔁 Pediu troca{0}. Esperando alguém assumir', e.troca.recado ? `: “${e.troca.recado}”` : '')}</Text>}
            {!e.convidado && !e.rascunho && <Text style={[estilos.status, e.confirmacao === 'recusado' && { color: cores.alerta },
              e.confirmacao === 'confirmado' && { color: cores.certo }]}>{STATUS[e.confirmacao]}</Text>}
            {e.chegouEm && <Text style={[estilos.status, { color: cores.certo }]}>{tr('👋 Chegou às {0}', horaCurta(e.chegouEm))}</Text>}
            {chamadaAberta && !e.rascunho && e.confirmacao !== 'recusado' && (
              <View style={estilos.chamada} accessibilityLabel={tr('Chamada de {0}', e.nome)}>
                {([[true, tr('Veio')], [false, tr('Faltou')]] as const).map(([valor, rotulo]) => {
                  const ativo = e.presente === valor;
                  return (
                    <Pressable key={rotulo} accessibilityRole="button" {...pressionado(ativo)}
                      onPress={() => presenca.mutate({ escalaId: e.id, presente: ativo ? null : valor })}
                      style={[estilos.botaoChamada, ativo && (valor ? estilos.veio : estilos.faltou)]}>
                      <Text style={[estilos.textoChamada, ativo && { color: valor ? cores.sobreCerto : cores.sobreAlerta }]}>{`${valor ? '✓' : '✗'} ${rotulo}`}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {e.confirmacao === 'recusado' && (
              <Substituir culto={culto} igrejaId={igrejaId} token={token} escalaId={e.id} funcao={e.funcao} rascunho={rascunho} aoTrocar={atualizar} />
            )}
          </View>
          {e.convidado && e.contato && linkWhatsapp(e.contato, 'Oi!') && (
            <Pressable accessibilityRole="link" accessibilityLabel={tr('Chamar {0} no WhatsApp', e.nome)} style={estilos.whats}
              onPress={() => void Linking.openURL(linkWhatsapp(e.contato!, tr('Oi, {0}! Tudo certo para {1} no culto?', e.nome.split(' ')[0], tr(e.funcao).toLowerCase()))!)}>
              <Text style={estilos.textoWhats}>{tr('WhatsApp')}</Text>
            </Pressable>
          )}
          <Pressable accessibilityLabel={tr('Tirar {0} ({1}) da escala', e.nome, e.funcao)} onPress={() => tirar.mutate(e.id)} style={estilos.remover}>
            <Text style={estilos.textoRemover}>{tr('Tirar')}</Text>
          </Pressable>
        </View>
      ))}

      {futuro && (semResposta > 0 || cobrar.data) && (
        cobrar.data ? (
          <Texto>{(cobrar.data.avisados === 0 ? (cobrar.data.noCelular ? '' : tr('Ninguém para cobrar por e-mail.'))
            : tr('✓ {0} um e-mail para responder.', cobrar.data.avisados === 1 ? tr('1 pessoa recebeu') : tr('{0} pessoas receberam', cobrar.data.avisados)))
            + (cobrar.data.noCelular ? tr('{0}Aviso no celular para {1} (quem ligou as notificações).', cobrar.data.avisados ? ' ' : '✓ ', cobrar.data.noCelular === 1 ? tr('1 pessoa') : tr('{0} pessoas', cobrar.data.noCelular)) : '')
            + (cobrar.data.semEmail.length ? tr(' Sem e-mail: {0}. Vale chamar no WhatsApp.', cobrar.data.semEmail.join(', ')) : '')}</Texto>
        ) : (
          <View style={{ gap: espaco.p }}>
            <Botao secundario titulo={tr('Cobrar quem não respondeu ({0})', semResposta)} onPress={() => cobrar.mutate()} carregando={cobrar.isPending} />
            {cobrar.isError && <Texto>{cobrar.error.message}</Texto>}
            <Texto suave>{tr('Quem não responder recebe sozinho um lembrete por e-mail de 1 a 3 dias antes.')}</Texto>
          </View>
        )
      )}

      {chamar && (
        <View style={estilos.chamar}>
          <Texto forte>{tr('{0} entrou na escala. Quer mandar o convite agora?', chamar.nome)}</Texto>
          <Botao titulo={tr('Chamar no WhatsApp')} onPress={() => { void Linking.openURL(chamar.link); setChamar(null); }} />
        </View>
      )}

      {futuro && (
        <View style={{ gap: espaco.p }}>
          <Text style={estilos.subtitulo}>{tr('Quem eu escalar agora')}</Text>
          <ModoDaEscala rascunho={rascunho} aoMudar={setModo} />
          <Texto suave>{rascunho ? tr('Fica só com a liderança até você publicar.') : tr('Recebe o aviso para confirmar em alguns minutos.')}</Texto>
        </View>
      )}
      <EquipesNoCulto culto={culto} igrejaId={igrejaId} token={token} rascunho={rascunho} aoMudar={atualizar} />

      {!sugestao ? (
        <Botao secundario titulo={tr('Sugerir a escala (rodízio)')} onPress={() => sugerir.mutate()} carregando={sugerir.isPending} />
      ) : (
        <View style={estilos.escolha}>
          <Texto forte>{tr('Sugestão por rodízio')}</Texto>
          <Texto suave>{tr('Quem tocou menos nos últimos 60 dias, sem quem marcou que não pode. Toque para tirar alguém.')}</Texto>
          {sugestao.sugestoes.length === 0 && <Texto>{tr('Não sobrou ninguém para sugerir.')}</Texto>}
          {sugestao.sugestoes.map((s, k) => {
            const ativa = !fora.has(k);
            return (
              <Pressable key={`${s.funcao}-${s.membroId}`} accessibilityRole="checkbox" aria-checked={ativa}
                accessibilityLabel={tr('{0} em {1}', s.nome, s.funcao)}
                onPress={() => setFora((f) => { const n = new Set(f); if (ativa) n.add(k); else n.delete(k); return n; })}
                style={[estilos.linha, !ativa && { opacity: 0.4 }]}>
                <Avatar nome={s.nome} pixel={s.avatar} tamanho={36} />
                <View style={{ flex: 1 }}>
                  <View style={estilos.linhaFuncao}>
                    <IconeInstrumento funcao={s.funcao} cor={cores.primariaTexto} tamanho={16} />
                    <Texto forte>{`${tr(s.funcao)}: ${s.nome}`}</Texto>
                  </View>
                  <Text style={estilos.textoLinhaFuncao}>{s.motivo}</Text>
                </View>
                <Text style={estilos.marca}>{ativa ? '✓' : ''}</Text>
              </Pressable>
            );
          })}
          {sugestao.semGente.length > 0 && (
            <Text style={estilos.aviso}>{tr('Ninguém livre para: {0}. Dá para chamar alguém de fora.', sugestao.semGente.join(', '))}</Text>
          )}
          {(sugestao.deFora?.length ?? 0) > 0 && (
            <View style={{ gap: espaco.p }}>
              <Texto forte>{tr('Da igreja, fora deste ministério')}</Texto>
              <Texto suave>{tr('Tocam o instrumento e estão livres no dia. Toque para escalar.')}</Texto>
              {sugestao.deFora!.map((d) => (
                <Pressable key={`${d.funcao}-${d.membroId}`} accessibilityRole="button" accessibilityLabel={tr('Escalar {0} em {1}', d.nome, tr(d.funcao))}
                  disabled={chamarDeFora.isPending} onPress={() => chamarDeFora.mutate({ membroId: d.membroId, funcao: d.funcao })} style={estilos.linha}>
                  <Avatar nome={d.nome} pixel={d.avatar} tamanho={36} />
                  <View style={{ flex: 1 }}>
                    <View style={estilos.linhaFuncao}>
                      <IconeInstrumento funcao={d.funcao} cor={cores.primariaTexto} tamanho={16} />
                      <Texto forte>{`${tr(d.funcao)}: ${d.nome}`}</Texto>
                    </View>
                    <Text style={estilos.textoLinhaFuncao}>{d.motivo}</Text>
                  </View>
                  <Text style={estilos.marca}>+</Text>
                </Pressable>
              ))}
              {chamarDeFora.isError && <Texto>{chamarDeFora.error.message}</Texto>}
            </View>
          )}
          {aceitar.isError && <Texto>{aceitar.error.message}</Texto>}
          <Botao titulo={tr('Escalar {0} {1}', sugestao.sugestoes.length - fora.size, sugestao.sugestoes.length - fora.size === 1 ? tr('pessoa') : tr('pessoas'))}
            onPress={() => aceitar.mutate()} carregando={aceitar.isPending} desabilitado={sugestao.sugestoes.length - fora.size === 0} />
          <Botao secundario titulo={tr('Fechar a sugestão')} onPress={() => setSugestao(null)} />
        </View>
      )}
      {sugerir.isError && <Texto>{sugerir.error.message}</Texto>}

      <Text style={estilos.subtitulo}>{tr('Quem vai tocar?')}</Text>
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
          <Texto forte>{tr('Em quê? Pode marcar mais de um.')}</Texto>
          <Funcoes escolhidas={funcoes} aoMudar={setFuncoes} />
          <SeletorTom valor={tom} aoMudar={setTom} rotulo={tr('Tom (opcional)')} />
          <Marcar rotulo={tr('Como aprendiz (toca junto para aprender, não ocupa a vaga)')} ligado={aprendiz} aoTrocar={() => setAprendiz((v) => !v)} />
          {escalar.isError && <Texto>{escalar.error.message}</Texto>}
          <Botao titulo={funcoes.length > 1 ? tr('Escalar em {0} funções', funcoes.length) : tr('Escalar')} onPress={() => escalar.mutate()}
            carregando={escalar.isPending} desabilitado={funcoes.length === 0} />
        </View>
      )}

      {!deFora ? (
        <>
          <Botao secundario titulo={tr('Chamar alguém de fora')} onPress={() => setDeFora(true)} />
          {futuro && lider && (
            <Botao secundario titulo={tr('Procurar na rede de músicos')}
              onPress={() => router.push({ pathname: '/rede', params: { cultoId: culto.id, igrejaId, instrumento: INSTRUMENTO_DA_FUNCAO[faltam[0]?.funcao ?? ''] ?? '' } })} />
          )}
        </>
      ) : (
        <View style={estilos.escolha}>
          <Texto forte>{tr('Alguém de fora da igreja')}</Texto>
          <Texto suave>{tr('Fica só nesta escala. O contato aparece só para a liderança.')}</Texto>
          {anteriores.length > 0 && (
            <>
              <Texto suave>{tr('Já tocaram com a gente:')}</Texto>
              <View style={estilos.chips}>
                {anteriores.map((c) => (
                  <Pressable key={c.nome} accessibilityRole="button" style={estilos.chip}
                    onPress={() => { setConvNome(c.nome); setConvContato(c.contato ?? ''); setConvFuncoes(c.funcoes.slice(0, 1)); }}>
                    <Text style={estilos.chipTexto}>{`${c.nome} · ${tr(c.funcoes[0]!)}${c.vezes > 1 ? ` (${c.vezes}x)` : ''}`}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          <Campo value={convNome} onChangeText={setConvNome} placeholder={tr('Nome')} autoComplete="name" />
          <Campo value={convContato} onChangeText={setConvContato} placeholder={tr('WhatsApp com DDD (opcional)')} keyboardType="phone-pad" autoComplete="tel" />
          <Funcoes escolhidas={convFuncoes} aoMudar={setConvFuncoes} />
          {convidar.isError && <Texto>{convidar.error.message}</Texto>}
          <Botao titulo={tr('Pôr na escala')} onPress={() => convidar.mutate()} carregando={convidar.isPending}
            desabilitado={convNome.trim().length < 2 || convFuncoes.length === 0} />
          <Botao secundario titulo={tr('Cancelar')} onPress={() => setDeFora(false)} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  chamada: { flexDirection: 'row', gap: espaco.p, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  chipTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  botaoChamada: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave },
  veio: { backgroundColor: cores.certo },
  faltou: { backgroundColor: cores.alerta },
  textoChamada: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.texto },
  grupoFuncoes: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
  outra: { flexDirection: 'row', gap: espaco.p, alignItems: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  linhaFuncao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  textoLinhaFuncao: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  grupo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.6 },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 12 },
  naoPode: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 11 },
  status: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 12 },
  substituir: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  textoSubstituir: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
  opcaoSub: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, padding: 8, borderRadius: raio.campo, backgroundColor: cores.primariaFundo },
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
  chegada: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
});
