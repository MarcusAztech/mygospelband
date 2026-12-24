import { tr } from '@/lib/idioma';
import type { FuncaoCoberta } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { espaco } from '../tema';

const primeiro = (n: string) => n.trim().split(/\s+/)[0] ?? n;

/** "Ana (4), Bia (2)": quem cobre, com as vezes nos últimos 90 dias. */
export function quemCobre(f: FuncaoCoberta): string {
  if (f.pessoas.length === 0) return tr('Ninguém');
  return f.pessoas.map((p) => `${primeiro(p.nome)} (${p.vezes})`).join(', ');
}

const ETIQUETA = { sem_ninguem: [tr('Sem ninguém'), 'alerta'], curta: [tr('Sem reserva'), 'ambar'], ok: [tr('Com reserva'), 'neutro'] } as const;

/** Para a liderança, na página do ministério: quem cobre cada função e onde falta reserva. Some se não há função. */
export function CoberturaDoMinisterio({ ministerioId, igrejaId, token }: { ministerioId: string; igrejaId: string; token: string }) {
  const q = useQuery({ queryKey: ['cobertura', igrejaId, ministerioId], queryFn: () => api.coberturaMinisterio(token, igrejaId, ministerioId) });
  const funcoes = q.data?.funcoes ?? [];
  const cliente = useQueryClient();
  const marcar = useMutation({
    mutationFn: (p: { membroId: string; instrumento: FuncaoCoberta['instrumento'] }) =>
      api.acrescentarInstrumento(token, igrejaId, ministerioId, p.membroId, p.instrumento),
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['cobertura', igrejaId, ministerioId] }),
      cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] }),
    ]),
  });
  if (funcoes.length === 0) return null;
  return (
    <Cartao titulo={tr('Quem cobre cada função')}>
      <Texto suave>{tr('Entre parênteses, quantas vezes cada um tocou nos últimos 90 dias.')}</Texto>
      {funcoes.map((f) => {
        const [rotulo, tom] = ETIQUETA[f.risco];
        return (
          <View key={f.instrumento} style={estilos.linha}>
            <View style={estilos.topo}>
              <Texto forte>{tr(f.funcao)}{f.quantidade > 1 ? tr(' ({0} vagas)', f.quantidade) : ''}</Texto>
              <Etiqueta tom={tom}>{rotulo}</Etiqueta>
            </View>
            <Texto suave>{quemCobre(f)}</Texto>
            {f.aprendizes.length > 0 && <Texto suave>{tr('Aprendendo: {0}', f.aprendizes.map((a) => primeiro(a.nome)).join(', '))}</Texto>}
            {f.frase && <Texto>{f.frase}</Texto>}
            {f.naIgreja.map((p) => (
              <Botao key={`igreja-${p.membroId}`} secundario titulo={tr('Trazer {0} para o ministério ({1})', primeiro(p.nome), tr(f.funcao).toLowerCase())}
                carregando={marcar.isPending && marcar.variables?.membroId === p.membroId}
                onPress={() => marcar.mutate({ membroId: p.membroId, instrumento: f.instrumento })} />
            ))}
            {f.aprendizes.map((a) => (
              <Botao key={a.membroId} secundario titulo={tr('Marcar {0} para {1}', tr(f.funcao).toLowerCase(), primeiro(a.nome))}
                carregando={marcar.isPending && marcar.variables?.membroId === a.membroId}
                onPress={() => marcar.mutate({ membroId: a.membroId, instrumento: f.instrumento })} />
            ))}
          </View>
        );
      })}
      {marcar.isError && <Texto>{marcar.error.message}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { gap: 2, paddingVertical: espaco.p / 2 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p },
});
