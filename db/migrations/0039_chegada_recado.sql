ALTER TABLE "cultos" ADD COLUMN "chegada_min" smallint;--> statement-breakpoint
ALTER TABLE "cultos" ADD COLUMN "observacao" text;--> statement-breakpoint
-- Escrito à mão: limites e agenda (.ics) com o horário de chegada e o recado.
ALTER TABLE "cultos" ADD CONSTRAINT "cultos_chegada_min_faixa" CHECK ("chegada_min" IS NULL OR "chegada_min" BETWEEN 1 AND 240);
--> statement-breakpoint
ALTER TABLE "cultos" ADD CONSTRAINT "cultos_observacao_tamanho" CHECK ("observacao" IS NULL OR char_length("observacao") <= 500);
--> statement-breakpoint
DROP FUNCTION mgb_agenda_do_usuario(uuid);
--> statement-breakpoint
CREATE FUNCTION mgb_agenda_do_usuario(p_usuario uuid)
RETURNS TABLE (escala_id uuid, culto_id uuid, data timestamptz, local text, funcao text,
               confirmacao confirmacao_escala, igreja text, ministerio text, equipe text, alterado_em timestamptz,
               tipo_evento tipo_evento, titulo text, chegada_min smallint, observacao text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT e.id, c.id, c.data, c.local, e.funcao, e.confirmacao, i.nome, mi.nome,
         (SELECT string_agg(coalesce(u2.nome, e2.convidado_nome, 'Convidado') || ' (' || e2.funcao || ')', ', ' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND e2.confirmacao <> 'recusado'),
         greatest(e.alterado_em, c.alterado_em), c.tipo, c.titulo, c.chegada_min, c.observacao
    FROM usuarios u
    JOIN membros m ON m.usuario_id = u.id
    JOIN escalas e ON e.membro_id = m.id
    JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = e.igreja_id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE u.id = p_usuario AND u.agenda_versao > 0
     AND e.confirmacao <> 'recusado'
     AND c.data > now() - interval '30 days'
   ORDER BY c.data;
$$;
--> statement-breakpoint
DROP FUNCTION mgb_agenda_da_igreja(uuid);
--> statement-breakpoint
CREATE FUNCTION mgb_agenda_da_igreja(p_igreja uuid)
RETURNS TABLE (culto_id uuid, data timestamptz, local text, tipo_evento tipo_evento, titulo text, ministerio text,
               equipe text, musicas text, alterado_em timestamptz, chegada_min smallint, observacao text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT c.id, c.data, c.local, c.tipo, c.titulo, mi.nome,
         (SELECT string_agg(e2.funcao || ': ' || coalesce(u2.nome, e2.convidado_nome, 'Convidado'), E'\n' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND e2.confirmacao <> 'recusado'),
         (SELECT string_agg(mu.titulo, ', ' ORDER BY ri.ordem)
            FROM repertorios r JOIN repertorio_itens ri ON ri.repertorio_id = r.id JOIN musicas mu ON mu.id = ri.musica_id
           WHERE r.culto_id = c.id),
         c.alterado_em, c.chegada_min, c.observacao
    FROM igrejas i
    JOIN cultos c ON c.igreja_id = i.id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE i.id = p_igreja AND i.agenda_versao > 0
     AND c.data > now() - interval '30 days' AND c.data < now() + interval '365 days'
   ORDER BY c.data;
$$;
