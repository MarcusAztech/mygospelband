ALTER TABLE "praticas" ADD COLUMN "avaliacoes" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
-- Escrito à mão: soma das notas contestadas nos últimos 90 dias, sem dizer de quem são. Nulo para quem não é revisor.
CREATE FUNCTION mgb_qualidade_notas() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH notas AS (
    SELECT a->>'tipo' AS tipo, a->>'entrada' AS entrada, a->>'confianca' AS confianca, a->>'contestada' AS motivo
      FROM praticas p CROSS JOIN LATERAL jsonb_array_elements(p.avaliacoes) a
     WHERE p.criado_em > now() - interval '90 days'
  ), por_motivo AS (
    SELECT tipo, entrada, confianca, motivo, count(*) AS n FROM notas GROUP BY 1, 2, 3, 4
  ), grupos AS (
    SELECT tipo, entrada, confianca, sum(n)::int AS total,
           COALESCE(sum(n) FILTER (WHERE motivo IS NOT NULL), 0)::int AS contestadas,
           COALESCE(jsonb_object_agg(motivo, n) FILTER (WHERE motivo IS NOT NULL), '{}'::jsonb) AS motivos
      FROM por_motivo GROUP BY 1, 2, 3
  )
  SELECT CASE WHEN mgb_sou_revisor() THEN
    COALESCE((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.contestadas DESC, g.total DESC, g.tipo, g.entrada, g.confianca) FROM grupos g), '[]'::jsonb) END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_qualidade_notas() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_qualidade_notas() TO mgb_app;
