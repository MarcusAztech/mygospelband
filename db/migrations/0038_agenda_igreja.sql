ALTER TABLE "igrejas" ADD COLUMN "agenda_versao" integer;--> statement-breakpoint
-- Escrito à mão: agenda da igreja inteira em .ics. O link assinado é a credencial; a liderança liga, troca e desliga.
CREATE FUNCTION mgb_agenda_igreja_versao(p_igreja uuid) RETURNS TABLE (nome text, versao integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT nome, agenda_versao FROM igrejas WHERE id = p_igreja;
$$;
--> statement-breakpoint
-- Encontros da igreja de 30 dias atrás até um ano à frente, com quem toca (sem quem recusou) e o repertório.
-- Só responde se a agenda da igreja estiver ligada. Contato de convidado nunca sai.
CREATE FUNCTION mgb_agenda_da_igreja(p_igreja uuid)
RETURNS TABLE (culto_id uuid, data timestamptz, local text, tipo_evento tipo_evento, titulo text, ministerio text,
               equipe text, musicas text, alterado_em timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT c.id, c.data, c.local, c.tipo, c.titulo, mi.nome,
         (SELECT string_agg(e2.funcao || ': ' || coalesce(u2.nome, e2.convidado_nome, 'Convidado'), E'\n' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND e2.confirmacao <> 'recusado'),
         (SELECT string_agg(mu.titulo, ', ' ORDER BY ri.ordem)
            FROM repertorios r JOIN repertorio_itens ri ON ri.repertorio_id = r.id JOIN musicas mu ON mu.id = ri.musica_id
           WHERE r.culto_id = c.id),
         c.alterado_em
    FROM igrejas i
    JOIN cultos c ON c.igreja_id = i.id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE i.id = p_igreja AND i.agenda_versao > 0
     AND c.data > now() - interval '30 days' AND c.data < now() + interval '365 days'
   ORDER BY c.data;
$$;
