import { tr, LOCALE } from '@/lib/idioma';
import { type EnqueteDaMensagem, type MensagemConversa, resultadoDaEnquete, votoAoTocar } from '@mgb/contratos';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '@/lib/acessivel';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { cores, espaco, fontes, raio } from '@/lib/tema';

/** Enquete embaixo da mensagem: cada opção com a barra de votos e quem votou. */
export function EnqueteNaConversa({ mensagem, token, igrejaId, aoVotar, aoContarResultado, aoRepetir }: {
  mensagem: MensagemConversa; token: string; igrejaId: string; aoVotar: (e: EnqueteDaMensagem) => void;
  /** Põe o resultado na caixa de escrever, respondendo à enquete. */
  aoContarResultado?: (texto: string) => void;
  /** Abre uma enquete nova com a mesma pergunta e as mesmas opções (ex.: "quem vem no ensaio?" toda semana). */
  aoRepetir?: (pergunta: string, opcoes: string[], multipla: boolean) => void;
}) {
  const e = mensagem.enquete!;
  const votar = useMutation({
    mutationFn: (opcoes: number[]) => api.votarEnquete(token, igrejaId, mensagem.id, opcoes),
    onSuccess: aoVotar,
  });
  const encerrar = useMutation({
    mutationFn: (encerrada: boolean) => api.encerrarEnquete(token, igrejaId, mensagem.id, encerrada),
    onSuccess: aoVotar,
  });
  // Mudar o prazo: 0 = sem prazo (o servidor recebe null).
  const mudarPrazo = useMutation({
    mutationFn: (h: number) => api.encerrarEnquete(token, igrejaId, mensagem.id, false, h || null),
    onSuccess: (r) => { setVendoPrazo(false); aoVotar(r); },
  });
  const [vendoPrazo, setVendoPrazo] = useState(false);
  const [vendoFaltam, setVendoFaltam] = useState(false);
  const faltam = useQuery({
    queryKey: ['enquete-faltam', mensagem.id, e.votantes], queryFn: () => api.faltamVotar(token, igrejaId, mensagem.id), enabled: vendoFaltam,
  });
  const lembrar = useMutation({ mutationFn: () => api.lembrarEnquete(token, igrejaId, mensagem.id), onSuccess: () => void faltam.refetch() });
  const fechada = e.encerrada;
  const maior = Math.max(1, ...e.opcoes.map((o) => o.total));
  return (
    <View style={[estilos.enquete, mensagem.minha && { alignSelf: 'flex-end' }]} accessibilityLabel={tr('Enquete: {0}', mensagem.texto ?? '')}>
      <Text style={estilos.dica}>{`📊 ${fechada ? tr('Encerrada') : e.multipla ? tr('Pode marcar mais de uma') : tr('Uma resposta')} · ${e.votantes} ${e.votantes === 1 ? tr('pessoa votou') : tr('pessoas votaram')}`
        + (e.encerraEm && !fechada ? ` · fecha ${new Date(e.encerraEm).toLocaleString(LOCALE, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : '')}</Text>
      {e.opcoes.map((o, i) => (
        <Pressable key={i} accessibilityRole={e.multipla ? 'checkbox' : 'radio'} {...pressionado(o.eu)} aria-checked={o.eu}
          accessibilityLabel={`${o.texto}: ${o.total} ${o.total === 1 ? tr('voto') : tr('votos')}`} disabled={votar.isPending || fechada}
          onPress={() => votar.mutate(votoAoTocar(e, i))} style={[estilos.opcao, o.eu && estilos.opcaoMinha, fechada && o.total === maior && o.total > 0 && estilos.opcaoVencedora]}>
          <View style={[estilos.barra, { width: `${Math.round((o.total / maior) * 100)}%` }]} />
          <Text style={estilos.texto}>{`${o.eu ? '✓ ' : ''}${o.texto}`}</Text>
          <Text style={estilos.total}>{o.total}</Text>
        </Pressable>
      ))}
      {e.opcoes.some((o) => o.nomes.length > 0 || o.eu) && (
        <Text style={estilos.dica}>{e.opcoes.filter((o) => o.total > 0).map((o) => `${o.texto}: ${[...(o.eu ? [tr('você')] : []), ...o.nomes.map((n) => n.split(' ')[0])].join(', ')}`).join(' · ')}</Text>
      )}
      {e.podeEncerrar && (
        <View style={estilos.acoes}>
          <Pressable accessibilityRole="button" disabled={encerrar.isPending} onPress={() => encerrar.mutate(!fechada)} style={estilos.encerrar}>
            <Text style={estilos.encerrarTexto}>{fechada ? tr('↺ Reabrir a votação') : tr('🔒 Encerrar a votação')}</Text>
          </Pressable>
          {!fechada && (
            <Pressable accessibilityRole="button" aria-expanded={vendoPrazo} onPress={() => setVendoPrazo(!vendoPrazo)} style={estilos.encerrar}>
              <Text style={estilos.encerrarTexto}>{vendoPrazo ? tr('Deixar o prazo como está') : e.encerraEm ? tr('⏳ Mudar o prazo') : tr('⏳ Pôr um prazo')}</Text>
            </Pressable>
          )}
          {fechada && aoContarResultado && (
            <Pressable accessibilityRole="button" onPress={() => aoContarResultado(resultadoDaEnquete(e))} style={estilos.encerrar}>
              <Text style={estilos.encerrarTexto}>{tr('📣 Contar o resultado na conversa')}</Text>
            </Pressable>
          )}
          {!fechada && !lembrar.isSuccess && (
            <Pressable accessibilityRole="button" disabled={lembrar.isPending} onPress={() => lembrar.mutate()} style={estilos.encerrar}>
              <Text style={estilos.encerrarTexto}>{tr('🔔 Lembrar quem não votou')}</Text>
            </Pressable>
          )}
          {aoRepetir && (
            <Pressable accessibilityRole="button" onPress={() => aoRepetir(mensagem.texto ?? '', e.opcoes.map((o) => o.texto), e.multipla)} style={estilos.encerrar}>
              <Text style={estilos.encerrarTexto}>{tr('🔁 Fazer de novo')}</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" aria-expanded={vendoFaltam} onPress={() => setVendoFaltam(!vendoFaltam)} style={estilos.encerrar}>
            <Text style={estilos.encerrarTexto}>{vendoFaltam ? tr('Esconder quem falta') : tr('👀 Quem falta votar')}</Text>
          </Pressable>
        </View>
      )}
      {vendoFaltam && faltam.isSuccess && (
        <Text style={estilos.dica}>
          {faltam.data.faltam.length === 0 ? tr('Todo mundo do ministério já votou.')
            : tr(faltam.data.faltam.length > 1 ? tr('Faltam: {0}.') : tr('Falta: {0}.'), faltam.data.faltam.map((f) => f.nome.split(' ')[0]).join(', '))}
          {faltam.data.lembradoEm ? tr(' Último lembrete: {0}.', new Date(faltam.data.lembradoEm).toLocaleString(LOCALE, { weekday: 'short', hour: '2-digit', minute: '2-digit' })) : ''}
        </Text>
      )}
      {vendoFaltam && faltam.isError && <Texto>{faltam.error.message}</Texto>}
      {lembrar.isSuccess && (
        <Text style={estilos.dica}>{lembrar.data.avisados === 0 ? tr('Todo mundo do ministério já votou.')
          : tr('Lembramos {0} no celular.', lembrar.data.avisados === 1 ? tr('1 pessoa') : tr('{0} pessoas', lembrar.data.avisados))}</Text>
      )}
      {lembrar.isError && <Texto>{lembrar.error.message}</Texto>}
      {votar.isError && <Texto>{votar.error.message}</Texto>}
      {vendoPrazo && !fechada && (
        <View style={estilos.linha} accessibilityRole="radiogroup" accessibilityLabel={tr('Novo prazo da votação')}>
          <Text style={estilos.dica}>{tr('Fecha sozinha em (a contar de agora):')}</Text>
          {PRAZOS.map(([h, rotulo]) => (
            <Pressable key={h} accessibilityRole="button" disabled={mudarPrazo.isPending} onPress={() => mudarPrazo.mutate(h)} style={estilos.marcar}>
              <Text style={estilos.texto}>{rotulo}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {mudarPrazo.isError && <Texto>{mudarPrazo.error.message}</Texto>}
      {encerrar.isError && <Texto>{encerrar.error.message}</Texto>}
    </View>
  );
}

/** Opções da enquete que a pessoa vai mandar (a pergunta é o texto da mensagem). */
/** Prazos para a enquete fechar sozinha (em horas; 0 = sem prazo). */
const PRAZOS = [[0, tr('Sem prazo')], [24, tr('1 dia')], [72, tr('3 dias')], [168, tr('1 semana')]] as const;

export function MontarEnquete({ opcoes, setOpcoes, multipla, setMultipla, prazo = 0, setPrazo }: {
  opcoes: string[]; setOpcoes: (o: string[]) => void; multipla: boolean; setMultipla: (m: boolean) => void;
  prazo?: number; setPrazo?: (h: number) => void;
}) {
  return (
    <View style={estilos.montar}>
      <Texto forte>{tr('Enquete: escreva a pergunta na mensagem e as opções aqui')}</Texto>
      {opcoes.map((o, i) => (
        <Campo key={i} value={o} maxLength={80} accessibilityLabel={tr('Opção {0}', i + 1)} placeholder={tr('Opção {0}', i + 1)}
          onChangeText={(t) => { const n = [...opcoes]; n[i] = t; setOpcoes(n); }} />
      ))}
      <View style={estilos.linha}>
        {opcoes.length < 6 && <Botao secundario titulo={tr('+ Opção')} onPress={() => setOpcoes([...opcoes, ''])} />}
        {opcoes.length > 2 && <Botao secundario titulo={tr('− Opção')} onPress={() => setOpcoes(opcoes.slice(0, -1))} />}
        <Pressable accessibilityRole="checkbox" aria-checked={multipla} onPress={() => setMultipla(!multipla)} style={estilos.marcar}>
          <Text style={estilos.texto}>{tr('{0} Pode marcar mais de uma', multipla ? '☑' : '☐')}</Text>
        </Pressable>
      </View>
      {setPrazo && (
        <View style={estilos.linha} accessibilityRole="radiogroup" accessibilityLabel={tr('Fechar a votação sozinha')}>
          <Text style={estilos.dica}>{tr('Fecha sozinha em:')}</Text>
          {PRAZOS.map(([h, rotulo]) => (
            <Pressable key={h} accessibilityRole="radio" aria-checked={prazo === h} onPress={() => setPrazo(h)} style={estilos.marcar}>
              <Text style={estilos.texto}>{`${prazo === h ? '◉' : '○'} ${rotulo}`}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {setPrazo && prazo > 0 && <Text style={estilos.dica}>{tr('Quem ainda não votou recebe um lembrete no celular umas horas antes de fechar.')}</Text>}
    </View>
  );
}

const estilos = StyleSheet.create({
  enquete: { gap: 6, marginLeft: 38, marginTop: 4, padding: 10, borderRadius: raio.cartao, backgroundColor: cores.cartao, maxWidth: 420, width: '85%' },
  dica: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  opcao: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderRadius: raio.campo, borderWidth: 1, borderColor: cores.campoBorda, paddingHorizontal: 12, overflow: 'hidden' },
  opcaoMinha: { borderColor: cores.primaria, borderWidth: 2 },
  opcaoVencedora: { backgroundColor: cores.primariaClara },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', columnGap: espaco.m },
  encerrar: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 4 },
  encerrarTexto: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  barra: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: cores.primariaClara },
  texto: { flex: 1, fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  total: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  montar: { gap: espaco.p, paddingHorizontal: espaco.m, paddingTop: espaco.p, backgroundColor: cores.cartao, maxWidth: 720, width: '100%', alignSelf: 'center' },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center' },
  marcar: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
});
