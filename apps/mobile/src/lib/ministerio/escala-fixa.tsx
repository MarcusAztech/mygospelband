import { tr } from '@/lib/idioma';
import { type Instrumento, type MembroDoMinisterio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { DIAS, FUNCAO_DO_INSTRUMENTO } from './cores';
import { fraseFixoFora, QUAIS, regraDaEscolha, type Qual } from './escala-fixa-regra';

/**
 * Escala fixa do ministério: "Ana no teclado todo 1º domingo". Todos veem; a liderança acrescenta e tira.
 * Some para quem não lidera quando não há nenhum lugar fixo.
 */
export function EscalaFixaDoMinisterio({ ministerioId, igrejaId, token, lider, membros }: {
  ministerioId: string; igrejaId: string; token: string; lider: boolean; membros: MembroDoMinisterio[];
}) {
  const chave = ['escalas-fixas', igrejaId, ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.escalasFixas(token, igrejaId, ministerioId) });
  const cliente = useQueryClient();
  const [abrir, setAbrir] = useState(false);
  const [membroId, setMembroId] = useState<string | null>(null);
  const [instrumento, setInstrumento] = useState<Instrumento | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [qual, setQual] = useState<Qual>('toda');
  const atualizar = () => cliente.invalidateQueries({ queryKey: chave });
  const criar = useMutation({
    mutationFn: () => api.criarEscalaFixa(token, igrejaId, ministerioId, {
      membroId: membroId!, instrumento: instrumento!, recorrencia: regraDaEscolha(Number(dia), qual),
    }),
    onSuccess: () => { setAbrir(false); setMembroId(null); setInstrumento(null); setDia(null); setQual('toda'); return atualizar(); },
  });
  const fora = useQuery({ queryKey: ['lugares-fixos-fora', igrejaId, ministerioId], enabled: lider,
    queryFn: () => api.lugaresFixosFora(token, igrejaId, ministerioId) });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarEscalaFixa(token, igrejaId, id), onSuccess: atualizar });
  const itens = q.data?.itens ?? [];
  if (!lider && itens.length === 0) return null;
  const pessoa = membros.find((p) => p.membroId === membroId);

  return (
    <Cartao titulo={tr('Escala fixa')}>
      <Texto suave>{tr('Quem tem lugar certo em certos dias. A sugestão da escala e o "Montar o mês" põem essas pessoas primeiro, se estiverem livres.')}</Texto>
      {q.isError && <Texto>{tr('Não consegui carregar a escala fixa.')}</Texto>}
      {lider && q.data && itens.length === 0 && <Texto suave>{tr('Ninguém com lugar fixo ainda.')}</Texto>}
      {itens.map((f) => (
        <View key={f.id} style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Texto forte>{`${f.nome} · ${tr(FUNCAO_DO_INSTRUMENTO[f.instrumento])}`}</Texto>
            <Texto suave>{f.descricao}</Texto>
          </View>
          {lider && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Tirar o lugar fixo de {0}', f.nome)} onPress={() => apagar.mutate(f.id)}>
              <Text style={estilos.link}>{tr('Tirar')}</Text>
            </Pressable>
          )}
        </View>
      ))}
      {lider && (fora.data?.itens.length ?? 0) > 0 && (
        <View style={{ gap: 2 }}>
          <Texto forte>{tr('Fora do lugar fixo nos próximos encontros')}</Texto>
          {fora.data!.itens.map((f) => (
            <Texto key={`${f.cultoId}-${f.nome}-${f.funcao}`} suave>{fraseFixoFora(f)}</Texto>
          ))}
        </View>
      )}
      {lider && !abrir && <Botao secundario titulo={tr('Dar um lugar fixo')} onPress={() => setAbrir(true)} />}
      {lider && abrir && (
        <View style={{ gap: espaco.p }}>
          <Texto forte>{tr('Quem')}</Texto>
          <Pilulas opcoes={membros.map((p) => ({ valor: p.membroId, rotulo: p.nome }))} valor={membroId}
            aoEscolher={(v) => { setMembroId(v); setInstrumento(null); }} />
          {pessoa && (
            <>
              <Texto forte>{tr('Em quê')}</Texto>
              {pessoa.instrumentos.length === 0 && <Texto suave>{tr('Essa pessoa ainda não tem instrumento marcado neste ministério.')}</Texto>}
              <Pilulas opcoes={pessoa.instrumentos.map((i) => ({ valor: i, rotulo: tr(FUNCAO_DO_INSTRUMENTO[i]) }))} valor={instrumento} aoEscolher={setInstrumento} />
            </>
          )}
          <Texto forte>{tr('Que dia')}</Texto>
          <Pilulas opcoes={DIAS.map((d, i) => ({ valor: String(i), rotulo: d }))} valor={dia} aoEscolher={setDia} />
          <Pilulas opcoes={QUAIS} valor={qual} aoEscolher={setQual} />
          {criar.isError && <Texto>{tr('Não deu para salvar. Pode ser que essa pessoa já tenha esse lugar fixo.')}</Texto>}
          <Botao titulo={tr('Salvar lugar fixo')} carregando={criar.isPending} desabilitado={!membroId || !instrumento || dia === null}
            onPress={() => criar.mutate()} />
          <Botao secundario titulo={tr('Cancelar')} onPress={() => setAbrir(false)} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  link: { color: cores.primariaTexto, fontFamily: fontes.textoForte, fontSize: 14 },
});
