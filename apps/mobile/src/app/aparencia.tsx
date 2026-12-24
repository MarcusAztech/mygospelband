import { guardarIdioma, IDIOMA, IDIOMAS, type Idioma, tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { reloadAppAsync } from 'expo';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { escolherLogoECores } from '@/lib/cores-da-logo';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, DESTAQUES, espaco, fontes, variacoesDestaque } from '@/lib/tema';
import { type Destaque, type ModoEscolhido, useTema } from '@/lib/tema-contexto';
import { TicoDiz } from '@/lib/tico';
import { pressionado } from '@/lib/acessivel';

/** Os textos são lidos na abertura, então trocar de idioma recarrega o app. */
function trocarIdioma(idioma: Idioma) {
  if (idioma === IDIOMA) return;
  guardarIdioma(idioma);
  if (Platform.OS === 'web') globalThis.location?.reload();
  else void reloadAppAsync('idioma').catch(() => {});
}

/** Aparência: claro/escuro/automático, cor de destaque e, para a liderança, a cor da igreja pela logo. */
export default function TelaAparencia() {
  const tema = useTema();
  const { token } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const lideradas = (eu.data?.igrejas ?? []).filter((i) => i.papel === 'lider' || i.papel === 'admin');

  const opcoes: { id: Destaque; nome: string; cor: string }[] = [
    ...(tema.corIgreja ? [{ id: 'igreja' as const, nome: tr('Da igreja'), cor: tema.corIgreja }] : []),
    ...DESTAQUES,
  ];
  const destaqueAtual = tema.destaque === 'igreja' && !tema.corIgreja ? 'indigo' : tema.destaque;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Aparência e idioma') }} />
      <TicoDiz humor="animado">{tr('Escolhe aí. Eu fico bonito de qualquer cor (mas no escuro fico mais misterioso).')}</TicoDiz>

      {/* Sem traduzir o título: quem não lê o idioma atual precisa achar esta escolha. */}
      <Cartao titulo="Idioma · Language">
        <Pilulas<Idioma> valor={IDIOMA} aoEscolher={trocarIdioma} opcoes={IDIOMAS} />
        {IDIOMA !== 'pt' && <Texto suave>{tr('A tradução está em andamento: algumas telas ainda aparecem em português.')}</Texto>}
      </Cartao>

      <Cartao titulo={tr('Tema')}>
        <Pilulas<ModoEscolhido> valor={tema.modo} aoEscolher={(modo) => tema.definir({ modo })} opcoes={[
          { valor: 'auto', rotulo: tr('Automático') }, { valor: 'claro', rotulo: tr('Claro') }, { valor: 'escuro', rotulo: tr('Escuro') },
        ]} />
        <Texto suave>{tr('No automático, o app segue o modo claro ou escuro do seu aparelho.')}</Texto>
        {Platform.OS !== 'web' && <Texto suave>{tr('No celular, o app recarrega num instante para trocar as cores.')}</Texto>}
      </Cartao>

      <Cartao titulo={tr('Cor de destaque')}>
        <View style={estilos.grade}>
          {opcoes.map((o) => {
            const ativa = o.id === destaqueAtual;
            return (
              <Pressable key={o.id} accessibilityRole="button" {...pressionado(ativa)} accessibilityLabel={o.nome}
                onPress={() => tema.definir({ destaque: o.id })} style={estilos.opcao}>
                <View style={[estilos.bola, { backgroundColor: variacoesDestaque(o.cor, 'claro').primaria }, ativa && estilos.bolaAtiva]}>
                  {ativa && <Text style={estilos.check}>✓</Text>}
                </View>
                <Text style={estilos.nomeCor}>{o.nome}</Text>
              </Pressable>
            );
          })}
        </View>
        {!tema.corIgreja && <Texto suave>{tr('Quando a liderança enviar a logo da igreja, a cor dela aparece aqui.')}</Texto>}
      </Cartao>

      {lideradas.map((i) => <CorDaIgreja key={i.id} token={token!} igrejaId={i.id} nome={i.nome} corAtual={i.cor} />)}
    </Tela>
  );
}

function CorDaIgreja({ token, igrejaId, nome, corAtual }: { token: string; igrejaId: string; nome: string; corAtual: string | null }) {
  const cliente = useQueryClient();
  const tema = useTema();
  const [logo, setLogo] = useState<{ cores: string[]; previa: string } | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const salvar = useMutation({
    mutationFn: (cor: string | null) => api.definirIdentidade(token, igrejaId, cor),
    onSuccess: async () => { await cliente.invalidateQueries({ queryKey: ['eu'] }); tema.definir({ destaque: 'igreja' }); },
  });

  return (
    <Cartao titulo={tr('Cor da igreja: {0}', nome)}>
      <Texto suave>{tr('Envie a logo e eu tiro as cores dela. Os membros passam a ver o app com a cor que você escolher. A imagem fica só no seu aparelho.')}</Texto>
      {corAtual && (
        <View style={estilos.atual}>
          <View style={[estilos.bolaPequena, { backgroundColor: corAtual }]} />
          <Texto>{tr('Cor atual: {0}', corAtual)}</Texto>
        </View>
      )}
      {Platform.OS === 'web'
        ? <Botao secundario titulo={logo ? tr('Escolher outra logo') : tr('Enviar a logo')} onPress={async () => {
            const r = await escolherLogoECores();
            if (r) { setLogo(r); setEscolhida(r.cores[0] ?? null); }
          }} />
        : <Texto suave>{tr('Envie a logo pelo painel no navegador.')}</Texto>}
      {logo && (
        <>
          <View style={estilos.atual}>
            <Image source={{ uri: logo.previa }} style={estilos.logo} resizeMode="contain" accessibilityLabel={tr('Logo enviada')} />
            {logo.cores.length === 0 && <Texto suave>{tr('Não achei cor forte nessa imagem. Tente outra versão da logo.')}</Texto>}
          </View>
          <View style={estilos.grade}>
            {logo.cores.map((c) => (
              <Pressable key={c} accessibilityRole="button" accessibilityLabel={tr('Usar {0}', c)} {...pressionado(c === escolhida)}
                onPress={() => setEscolhida(c)} style={estilos.opcao}>
                <View style={[estilos.bola, { backgroundColor: c }, c === escolhida && estilos.bolaAtiva]} />
                <Text style={estilos.nomeCor}>{c}</Text>
              </Pressable>
            ))}
          </View>
          {escolhida && variacoesDestaque(escolhida, 'claro').primaria !== escolhida.toUpperCase() && (
            <Texto suave>{tr('Escureci um pouco essa cor no app para o texto branco ficar legível em cima dela.')}</Texto>
          )}
        </>
      )}
      {salvar.isError && <Text style={estilos.erro}>{salvar.error.message}</Text>}
      {escolhida && <Botao titulo={tr('Usar esta cor na igreja')} carregando={salvar.isPending} onPress={() => salvar.mutate(escolhida)} />}
      {corAtual && !logo && <Botao secundario titulo={tr('Voltar à cor padrão')} carregando={salvar.isPending} onPress={() => salvar.mutate(null)} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m },
  opcao: { alignItems: 'center', gap: 4, width: 72 },
  bola: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  bolaAtiva: { borderWidth: 4, borderColor: cores.cartao, outlineWidth: 3, outlineStyle: 'solid', outlineColor: cores.texto } as object,
  check: { color: '#FFFFFF', fontFamily: fontes.textoForte, fontSize: 18 },
  nomeCor: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave, textAlign: 'center' },
  atual: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  bolaPequena: { width: 24, height: 24, borderRadius: 12 },
  logo: { width: 96, height: 96, borderRadius: 16, backgroundColor: cores.neutroSuave },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
});
