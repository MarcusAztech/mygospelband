ALTER TABLE "ministerio_equipamentos" ADD COLUMN "revisar_cada_meses" smallint;--> statement-breakpoint
ALTER TABLE "ministerio_equipamentos" ADD COLUMN "revisado_em" date;--> statement-breakpoint
ALTER TABLE "ministerio_equipamentos" ADD COLUMN "revisao_lembrada_em" date;--> statement-breakpoint
-- Escrito à mão. Revisão periódica dos equipamentos (trocar cordas, pilhas, conferir cabos): de 1 a 24 meses.
ALTER TABLE ministerio_equipamentos ADD CONSTRAINT ministerio_equipamentos_revisar_cada_meses_check
  CHECK (revisar_cada_meses IS NULL OR revisar_cada_meses BETWEEN 1 AND 24);
--> statement-breakpoint
GRANT UPDATE (revisar_cada_meses, revisado_em, revisao_lembrada_em) ON ministerio_equipamentos TO mgb_app;
--> statement-breakpoint
-- Os lembretes do Ministério ganham a revisão vencida (para a liderança; de novo só depois de marcar como revisado ou mudar o intervalo).
DROP FUNCTION mgb_lembretes_ministerio_reservar(date, timestamptz, integer);
--> statement-breakpoint
CREATE FUNCTION mgb_lembretes_ministerio_reservar(p_dia date, p_agora timestamptz, p_limite integer)
RETURNS TABLE (tipo text, ref_id uuid, igreja_id uuid, ministerio_id uuid, ministerio text, titulo text, para uuid[])
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH eq AS (
    UPDATE ministerio_equipamentos e SET lembrado_em = p_dia
     WHERE e.id IN (SELECT x.id FROM ministerio_equipamentos x
       WHERE x.estado = 'emprestado' AND x.devolver_ate < p_dia AND x.lembrado_em IS NULL
       ORDER BY x.devolver_ate, x.id LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING 'equipamento'::text AS tipo, e.id, e.igreja_id, e.ministerio_id, e.nome AS titulo
  ), rv AS (
    UPDATE ministerio_equipamentos e SET revisao_lembrada_em = p_dia
     WHERE e.id IN (SELECT x.id FROM ministerio_equipamentos x
       WHERE x.revisar_cada_meses IS NOT NULL AND x.revisao_lembrada_em IS NULL
         AND (x.revisado_em + make_interval(months => x.revisar_cada_meses))::date <= p_dia
         AND NOT (x.estado = 'emprestado' AND x.devolver_ate < p_dia AND x.lembrado_em IS NULL)
       ORDER BY x.revisado_em, x.id LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING 'revisao'::text AS tipo, e.id, e.igreja_id, e.ministerio_id, e.nome AS titulo
  ), mt AS (
    UPDATE ministerio_metas m SET lembrada_em = p_dia
     WHERE m.id IN (SELECT x.id FROM ministerio_metas x
       WHERE x.concluida_em IS NULL AND x.prazo BETWEEN p_dia AND p_dia + 3 AND (x.lembrada_em IS NULL OR x.lembrada_em < x.prazo - 3)
       ORDER BY x.prazo, x.id LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING 'meta'::text AS tipo, m.id, m.igreja_id, m.ministerio_id, m.titulo
  ), ps AS (
    UPDATE ministerio_membros mm SET passos_lembrado_em = p_agora
     WHERE mm.id IN (SELECT x.id FROM ministerio_membros x JOIN membros mb ON mb.id = x.membro_id
       WHERE x.passos_lembrado_em IS NULL AND x.criado_em <= p_agora - interval '7 days'
         AND EXISTS (SELECT 1 FROM inscricoes_push i WHERE i.usuario_id = mb.usuario_id)
         AND (SELECT count(*) FROM ministerio_passos p WHERE p.ministerio_id = x.ministerio_id)
           > (SELECT count(*) FROM ministerio_passos_feitos f WHERE f.ministerio_id = x.ministerio_id AND f.usuario_id = mb.usuario_id)
       ORDER BY x.criado_em, x.id LIMIT p_limite FOR UPDATE OF x SKIP LOCKED)
    RETURNING 'passos'::text AS tipo, mm.id, mm.igreja_id, mm.ministerio_id, NULL::text AS titulo, mm.membro_id
  ), lideranca AS (
    SELECT mi.id AS ministerio_id, array_remove(array_agg(DISTINCT u), NULL) AS ids FROM ministerios mi
      CROSS JOIN LATERAL (SELECT mi.lider_id AS u UNION SELECT mb.usuario_id FROM membros mb
        WHERE mb.igreja_id = mi.igreja_id AND mb.papel IN ('lider', 'admin')) l
     GROUP BY mi.id
  )
  SELECT r.tipo, r.id, r.igreja_id, r.ministerio_id, mi.nome, r.titulo, l.ids
    FROM (SELECT * FROM eq UNION ALL SELECT * FROM rv UNION ALL SELECT * FROM mt) r
    JOIN ministerios mi ON mi.id = r.ministerio_id JOIN lideranca l ON l.ministerio_id = r.ministerio_id
  UNION ALL
  SELECT ps.tipo, ps.id, ps.igreja_id, ps.ministerio_id, mi.nome, NULL, ARRAY[mb.usuario_id]
    FROM ps JOIN ministerios mi ON mi.id = ps.ministerio_id JOIN membros mb ON mb.id = ps.membro_id;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_lembretes_ministerio_reservar(date, timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_lembretes_ministerio_reservar(date, timestamptz, integer) TO mgb_app;
