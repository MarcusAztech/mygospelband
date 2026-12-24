import { tr } from '@/lib/idioma';
import type { Culto, TipoEvento } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { paraIso } from '../datas';
import { mensagemDeCancelamento, partesDaData, TIPOS_EVENTO } from '../evento';
import { linkWhatsappGrupo } from '../mensagem-culto';
import { Pilulas } from '../pilulas';

const CHEGADAS = [
  { valor: '0', rotulo: tr('Sem horário') }, { valor: '30', rotulo: tr('30 min antes') }, { valor: '60', rotulo: tr('1h antes') },
  { valor: '90', rotulo: tr('1h30 antes') }, { valor: '120', rotulo: tr('2h antes') },
];

/**
 * Liderança muda data, hora, local, tipo e nome, ou cancela o culto/ensaio.
 * Cancelar pede confirmação na própria tela e depois oferece avisar o grupo no WhatsApp.
 */
export function EditarCulto({ culto, igrejaId, token, aoCancelar }: {
  culto: Culto; igrejaId: string; token: string; aoCancelar: () => void;
}) {
  const cliente = useQueryClient();
  const [modo, setModo] = useState<'fechado' | 'editar' | 'confirmar'>('fechado');
  const inicial = partesDaData(culto.data);
  const [data, setData] = useState(inicial.data);
  const [hora, setHora] = useState(inicial.hora);
  const [local, setLocal] = useState(culto.local ?? '');
  const [tipo, setTipo] = useState<TipoEvento>(culto.tipo);
  const [titulo, setTitulo] = useState(culto.titulo ?? '');
  const [chegada, setChegada] = useState(String(culto.chegadaMin ?? 0));
  const [recado, setRecado] = useState(culto.observacao ?? '');
  const [cancelado, setCancelado] = useState<string | null>(null);
  const iso = paraIso(data, hora);

  const atualizar = () => Promise.all([
    cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] }),
    cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] }),
  ]);
  const salvar = useMutation({
    mutationFn: () => api.alterarCulto(token, igrejaId, culto.id, {
      ...(iso && iso !== culto.data && { data: iso }),
      local: local.trim() || null, tipo, titulo: titulo.trim() || null,
      chegadaMin: Number(chegada) || null, observacao: recado.trim() || null,
    }),
    onSuccess: async () => { await atualizar(); setModo('fechado'); },
  });
  const cancelar = useMutation({
    mutationFn: () => api.cancelarCulto(token, igrejaId, culto.id),
    onSuccess: () => setCancelado(mensagemDeCancelamento(culto)),
  });

  if (cancelado) {
    const tinhaGente = culto.escala.length > 0;
    return (
      <Cartao titulo={tr('Cancelado')}>
        <Texto>{tinhaGente ? tr('Quem está na escala recebe um e-mail avisando. Se quiser, avise também no grupo:') : tr('Pronto, saiu da agenda.')}</Texto>
        {tinhaGente && <Botao titulo={tr('Avisar no grupo do WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(cancelado))} />}
        <Botao secundario titulo={tr('Voltar')} onPress={() => { void atualizar(); aoCancelar(); }} />
      </Cartao>
    );
  }

  if (modo === 'fechado') {
    return (
      <Cartao titulo={tr('Mudou alguma coisa?')}>
        <Botao secundario titulo={tr('Editar data, local, chegada ou recado')} onPress={() => setModo('editar')} />
        <Botao secundario titulo={tr('Cancelar {0}', culto.tipo === 'ensaio' ? tr('este ensaio') : culto.tipo === 'evento' ? tr('este evento') : tr('este culto'))}
          onPress={() => setModo('confirmar')} />
      </Cartao>
    );
  }

  if (modo === 'confirmar') {
    return (
      <Cartao titulo={tr('Cancelar mesmo?')}>
        <Texto>{culto.escala.length
          ? tr('A escala ({0} {1}) e o repertório também saem. Não dá para desfazer.', culto.escala.length, culto.escala.length === 1 ? tr('pessoa') : tr('pessoas'))
          : tr('O repertório também sai. Não dá para desfazer.')}</Texto>
        {cancelar.isError && <Texto>{cancelar.error.message}</Texto>}
        <Botao variante="ambar" titulo={tr('Sim, cancelar')} onPress={() => cancelar.mutate()} carregando={cancelar.isPending} />
        <Botao secundario titulo={tr('Não, manter')} onPress={() => setModo('fechado')} />
      </Cartao>
    );
  }

  return (
    <Cartao titulo={tr('Editar')}>
      <Pilulas opcoes={TIPOS_EVENTO} valor={tipo} aoEscolher={setTipo} />
      <Texto suave>{tr('Nome (opcional)')}</Texto>
      <Campo value={titulo} onChangeText={setTitulo} maxLength={80} placeholder={tipo === 'ensaio' ? tr('Ensaio geral') : tr('Culto da família')} />
      <Texto suave>{tr('Data (dia/mês/ano)')}</Texto>
      <Campo value={data} onChangeText={setData} keyboardType="numbers-and-punctuation" />
      <Texto suave>{tr('Horário')}</Texto>
      <Campo value={hora} onChangeText={setHora} keyboardType="numbers-and-punctuation" />
      <Texto suave>{tr('Local')}</Texto>
      <Campo value={local} onChangeText={setLocal} placeholder={tr('Templo principal')} />
      <Texto suave>{tr('Equipe chega (passagem de som)')}</Texto>
      <Pilulas opcoes={CHEGADAS.some((c) => c.valor === chegada) ? CHEGADAS : [...CHEGADAS, { valor: chegada, rotulo: tr('{0} min antes', chegada) }]}
        valor={chegada} aoEscolher={setChegada} />
      <Texto suave>{tr('Recado para quem vai (opcional)')}</Texto>
      <Campo value={recado} onChangeText={setRecado} maxLength={500} multiline placeholder={tr('Roupa preta. Quem toca guitarra traz o próprio pedal.')} />
      {!iso && <Texto>{tr('Confira a data e o horário.')}</Texto>}
      {culto.escala.some((e) => !e.rascunho) && <Texto suave>{tr('Se mudar o dia, o horário ou o local, quem está na escala recebe um e-mail.')}</Texto>}
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
      <Botao titulo={tr('Salvar')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!iso} />
      <Botao secundario titulo={tr('Desistir')} onPress={() => setModo('fechado')} />
    </Cartao>
  );
}
