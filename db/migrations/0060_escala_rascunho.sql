ALTER TABLE "escalas" ADD COLUMN "rascunho" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Escrito à mão: escala em rascunho. Só a liderança vê a linha até publicar.
-- Continua valendo a regra de isolamento por igreja; esta soma-se a ela (RESTRICTIVE).
CREATE FUNCTION mgb_na_lideranca() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual()
    AND m.papel IN ('lider', 'admin'))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_na_lideranca() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_na_lideranca() TO mgb_app;
--> statement-breakpoint
CREATE POLICY rascunho_so_lideranca ON escalas AS RESTRICTIVE FOR SELECT USING (NOT rascunho OR mgb_na_lideranca());
--> statement-breakpoint
-- Quem não é da liderança só fica sabendo que o encontro ainda está sendo montado, sem nomes.
CREATE FUNCTION mgb_cultos_em_rascunho(p_cultos uuid[]) RETURNS TABLE (culto_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT DISTINCT e.culto_id FROM escalas e
   WHERE e.rascunho AND e.igreja_id = mgb_igreja_atual() AND e.culto_id = ANY (p_cultos)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_cultos_em_rascunho(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_cultos_em_rascunho(uuid[]) TO mgb_app;
--> statement-breakpoint
-- Avisos e agendas: os mesmos de antes (0042, 0039 e 0059), sem as linhas em rascunho.
CREATE OR REPLACE FUNCTION mgb_avisos_reservar(p_limite integer)
RETURNS TABLE (aviso_id uuid, tipo tipo_aviso, escala_id uuid, usuario_id uuid, email text, nome text,
               igreja text, ministerio text, culto_id uuid, data timestamptz, local text, funcao text, quem text,
               tipo_evento tipo_evento, titulo text, chegada_min smallint, observacao text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_ids uuid[];
BEGIN
  WITH candidatos AS (
    SELECT e.id AS escala, e.igreja_id, 'escalado'::tipo_aviso AS tipo
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE NOT e.rascunho AND e.confirmacao = 'pendente' AND c.data > now() AND u.avisos_email
       AND e.criado_em < now() - interval '2 minutes' AND e.criado_em > now() - interval '2 days'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'escalado')
    UNION ALL
    SELECT e.id, e.igreja_id, 'lembrete'::tipo_aviso
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE NOT e.rascunho AND e.confirmacao <> 'recusado' AND u.avisos_email
       AND c.data > now() AND c.data <= now() + interval '24 hours'
       AND e.criado_em < c.data - interval '24 hours'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'lembrete')
    UNION ALL
    SELECT e.id, e.igreja_id, 'recusou'::tipo_aviso
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id
      JOIN usuarios l ON l.id = mgb_lider_do_culto(c.id)
     WHERE NOT e.rascunho AND e.confirmacao = 'recusado' AND c.data > now() AND l.avisos_email AND l.id <> m.usuario_id
       AND e.alterado_em < now() - interval '2 minutes' AND e.alterado_em > now() - interval '2 days'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'recusou')
    UNION ALL
    -- Escalado há mais de um dia, faltam de 1 a 3 dias e ainda não respondeu: um lembrete só.
    SELECT e.id, e.igreja_id, 'sem_resposta'::tipo_aviso
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE NOT e.rascunho AND e.confirmacao = 'pendente' AND u.avisos_email
       AND c.data > now() + interval '24 hours' AND c.data <= now() + interval '72 hours'
       AND e.criado_em < now() - interval '24 hours'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'sem_resposta')
  ), novos AS (
    INSERT INTO avisos (igreja_id, escala_id, tipo)
    SELECT igreja_id, escala, tipo FROM candidatos LIMIT p_limite
    ON CONFLICT ON CONSTRAINT avisos_escala_tipo DO NOTHING
    RETURNING id
  ), de_novo AS (
    UPDATE avisos a SET estado = 'enviando', tentativas = a.tentativas + 1, erro = NULL
     WHERE a.id IN (
       SELECT id FROM avisos
        WHERE (estado = 'falhou' AND tentativas < 3 AND alterado_em < now() - interval '10 minutes')
           OR (estado = 'enviando' AND alterado_em < now() - interval '15 minutes')
        LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING a.id
  )
  SELECT array_agg(id) INTO v_ids FROM (SELECT id FROM novos UNION ALL SELECT id FROM de_novo) t;

  RETURN QUERY
  SELECT a.id, a.tipo, e.id, d.id, d.email, d.nome, i.nome, mi.nome, c.id, c.data, c.local, e.funcao, u.nome, c.tipo, c.titulo, c.chegada_min, c.observacao
    FROM avisos a
    JOIN escalas e ON e.id = a.escala_id JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = a.igreja_id
    JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
    JOIN usuarios d ON d.id = CASE WHEN a.tipo = 'recusou' THEN mgb_lider_do_culto(c.id) ELSE u.id END
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE a.id = ANY (coalesce(v_ids, '{}'));
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_agenda_do_usuario(p_usuario uuid)
RETURNS TABLE (escala_id uuid, culto_id uuid, data timestamptz, local text, funcao text,
               confirmacao confirmacao_escala, igreja text, ministerio text, equipe text, alterado_em timestamptz,
               tipo_evento tipo_evento, titulo text, chegada_min smallint, observacao text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT e.id, c.id, c.data, c.local, e.funcao, e.confirmacao, i.nome, mi.nome,
         (SELECT string_agg(coalesce(u2.nome, e2.convidado_nome, 'Convidado') || ' (' || e2.funcao || ')', ', ' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND NOT e2.rascunho AND e2.confirmacao <> 'recusado'),
         greatest(e.alterado_em, c.alterado_em), c.tipo, c.titulo, c.chegada_min, c.observacao
    FROM usuarios u
    JOIN membros m ON m.usuario_id = u.id
    JOIN escalas e ON e.membro_id = m.id
    JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = e.igreja_id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE u.id = p_usuario AND u.agenda_versao > 0
     AND NOT e.rascunho AND e.confirmacao <> 'recusado'
     AND c.data > now() - interval '30 days'
   ORDER BY c.data;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_agenda_da_igreja(p_igreja uuid)
RETURNS TABLE (culto_id uuid, data timestamptz, local text, tipo_evento tipo_evento, titulo text, ministerio text,
               equipe text, musicas text, alterado_em timestamptz, chegada_min smallint, observacao text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT c.id, c.data, c.local, c.tipo, c.titulo, mi.nome,
         (SELECT string_agg(e2.funcao || ': ' || coalesce(u2.nome, e2.convidado_nome, 'Convidado'), E'\n' ORDER BY e2.criado_em)
            FROM escalas e2 LEFT JOIN membros m2 ON m2.id = e2.membro_id LEFT JOIN usuarios u2 ON u2.id = m2.usuario_id
           WHERE e2.culto_id = c.id AND NOT e2.rascunho AND e2.confirmacao <> 'recusado'),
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
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_retornos_pedir(p_limite integer)
RETURNS TABLE (culto_id uuid, usuario_id uuid, igreja_id uuid, tipo text, titulo text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH alvo AS (
    SELECT DISTINCT ON (e.culto_id, m.usuario_id) e.culto_id, m.usuario_id, c.igreja_id, c.tipo::text AS tipo, c.titulo
      FROM escalas e
      JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id
     WHERE c.data BETWEEN now() - interval '8 hours' AND now() - interval '2 hours'
       AND NOT e.rascunho AND e.confirmacao <> 'recusado' AND e.retorno_pedido_em IS NULL AND m.usuario_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM inscricoes_push i WHERE i.usuario_id = m.usuario_id)
       AND NOT EXISTS (SELECT 1 FROM culto_retornos r WHERE r.culto_id = e.culto_id AND r.usuario_id = m.usuario_id)
     ORDER BY e.culto_id, m.usuario_id
     LIMIT p_limite
  ), marcar AS (
    UPDATE escalas e SET retorno_pedido_em = now()
      FROM membros m, alvo a
     WHERE m.id = e.membro_id AND e.culto_id = a.culto_id AND m.usuario_id = a.usuario_id AND NOT e.rascunho
    RETURNING e.id
  )
  SELECT a.culto_id, a.usuario_id, a.igreja_id, a.tipo, a.titulo FROM alvo a WHERE EXISTS (SELECT 1 FROM marcar);
$$;
