-- Escrito à mão: a prova tocada do nivelamento também entra na soma das notas contestadas. O resto da função é o da 0028.
CREATE OR REPLACE FUNCTION mgb_qualidade_notas() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH avaliacoes AS (
    SELECT a FROM praticas p CROSS JOIN LATERAL jsonb_array_elements(p.avaliacoes) a
     WHERE p.criado_em > now() - interval '90 days'
    UNION ALL
    SELECT d->'avaliacao' FROM nivelamentos n
     CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(n.respostas->'prova') = 'array' THEN n.respostas->'prova' ELSE '[]'::jsonb END) d
     WHERE n.criado_em > now() - interval '90 days' AND jsonb_typeof(d->'avaliacao') = 'object'
  ), notas AS (
    SELECT a->>'tipo' AS tipo, a->>'entrada' AS entrada, a->>'confianca' AS confianca, a->>'contestada' AS motivo FROM avaliacoes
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
