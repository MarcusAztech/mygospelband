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
  { valor: '0', rotulo: 'Sem horário' }, { valor: '30', rotulo: '30 min antes' }, { valor: '60', rotulo: '1h antes' },
  { valor: '90', rotulo: '1h30 antes' }, { valor: '120', rotulo: '2h antes' },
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
      <Cartao titulo="Cancelado">
        <Texto>{tinhaGente ? 'Quem está na escala recebe um e-mail avisando. Se quiser, avise também no grupo:' : 'Pronto, saiu da agenda.'}</Texto>
        {tinhaGente && <Botao titulo="Avisar no grupo do WhatsApp" onPress={() => void Linking.openURL(linkWhatsappGrupo(cancelado))} />}
        <Botao secundario titulo="Voltar" onPress={() => { void atualizar(); aoCancelar(); }} />
      </Cartao>
    );
  }

  if (modo === 'fechado') {
    return (
      <Cartao titulo="Mudou alguma coisa?">
        <Botao secundario titulo="Editar data, local, chegada ou recado" onPress={() => setModo('editar')} />
        <Botao secundario titulo={`Cancelar ${culto.tipo === 'ensaio' ? 'este ensaio' : culto.tipo === 'evento' ? 'este evento' : 'este culto'}`}
          onPress={() => setModo('confirmar')} />
      </Cartao>
    );
  }

  if (modo === 'confirmar') {
    return (
      <Cartao titulo="Cancelar mesmo?">
        <Texto>{culto.escala.length
          ? `A escala (${culto.escala.length} ${culto.escala.length === 1 ? 'pessoa' : 'pessoas'}) e o repertório também saem. Não dá para desfazer.`
          : 'O repertório também sai. Não dá para desfazer.'}</Texto>
        {cancelar.isError && <Texto>{cancelar.error.message}</Texto>}
        <Botao variante="ambar" titulo="Sim, cancelar" onPress={() => cancelar.mutate()} carregando={cancelar.isPending} />
        <Botao secundario titulo="Não, manter" onPress={() => setModo('fechado')} />
      </Cartao>
    );
  }

  return (
    <Cartao titulo="Editar">
      <Pilulas opcoes={TIPOS_EVENTO} valor={tipo} aoEscolher={setTipo} />
      <Texto suave>Nome (opcional)</Texto>
      <Campo value={titulo} onChangeText={setTitulo} maxLength={80} placeholder={tipo === 'ensaio' ? 'Ensaio geral' : 'Culto da família'} />
      <Texto suave>Data (dia/mês/ano)</Texto>
      <Campo value={data} onChangeText={setData} keyboardType="numbers-and-punctuation" />
      <Texto suave>Horário</Texto>
      <Campo value={hora} onChangeText={setHora} keyboardType="numbers-and-punctuation" />
      <Texto suave>Local</Texto>
      <Campo value={local} onChangeText={setLocal} placeholder="Templo principal" />
      <Texto suave>Equipe chega (passagem de som)</Texto>
      <Pilulas opcoes={CHEGADAS.some((c) => c.valor === chegada) ? CHEGADAS : [...CHEGADAS, { valor: chegada, rotulo: `${chegada} min antes` }]}
        valor={chegada} aoEscolher={setChegada} />
      <Texto suave>Recado para quem vai (opcional)</Texto>
      <Campo value={recado} onChangeText={setRecado} maxLength={500} multiline placeholder="Roupa preta. Quem toca guitarra traz o próprio pedal." />
      {!iso && <Texto>Confira a data e o horário.</Texto>}
      {culto.escala.some((e) => !e.rascunho) && <Texto suave>Se mudar o dia, o horário ou o local, quem está na escala recebe um e-mail.</Texto>}
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
      <Botao titulo="Salvar" onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!iso} />
      <Botao secundario titulo="Desistir" onPress={() => setModo('fechado')} />
    </Cartao>
  );
}
