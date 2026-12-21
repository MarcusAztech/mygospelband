CREATE TABLE "versao_partituras" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"versao_id" uuid NOT NULL,
	"igreja_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"tipo" text NOT NULL,
	"tamanho" integer NOT NULL,
	"conteudo" "bytea",
	"origem" text NOT NULL,
	"detalhe_origem" text NOT NULL,
	"enviada_por" uuid,
	"retirada_em" timestamp with time zone,
	"retirada_motivo" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "versao_partituras" ADD CONSTRAINT "versao_partituras_versao_id_musica_versoes_id_fk" FOREIGN KEY ("versao_id") REFERENCES "public"."musica_versoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_partituras" ADD CONSTRAINT "versao_partituras_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_partituras" ADD CONSTRAINT "versao_partituras_enviada_por_usuarios_id_fk" FOREIGN KEY ("enviada_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "versao_partituras_versao_id_idx" ON "versao_partituras" USING btree ("versao_id");--> statement-breakpoint
CREATE INDEX "versao_partituras_igreja_id_idx" ON "versao_partituras" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: a partitura é só da igreja, e a que foi retirada não volta pelo app.
ALTER TABLE versao_partituras ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON versao_partituras FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY criar_da_igreja ON versao_partituras FOR INSERT WITH CHECK (igreja_id = mgb_igreja_atual() AND retirada_em IS NULL
  AND EXISTS (SELECT 1 FROM musica_versoes v WHERE v.id = versao_id AND v.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY apagar_da_igreja ON versao_partituras FOR DELETE USING (igreja_id = mgb_igreja_atual() AND retirada_em IS NULL);
--> statement-breakpoint
REVOKE ALL ON versao_partituras FROM mgb_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON versao_partituras TO mgb_app;
--> statement-breakpoint
-- PDF, PNG e JPG já são comprimidos: guardar sem tentar de novo poupa processamento.
ALTER TABLE versao_partituras ALTER COLUMN conteudo SET STORAGE EXTERNAL;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON versao_partituras FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- A busca de quem revisa passa a achar a versão que tem letra, partitura ou as duas. O conteúdo não sai daqui.
CREATE OR REPLACE FUNCTION mgb_procurar_letras(p_titulo text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(x.j), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('versaoId', v.id, 'titulo', m.titulo, 'autores', m.autores, 'versao', v.nome, 'interprete', v.interprete,
             'igreja', i.nome, 'letra', l.versao_id IS NOT NULL, 'partituras', p.quantas,
             'detalheOrigem', concat_ws('; ', l.detalhe_origem, p.detalhes)) AS j
      FROM musica_versoes v JOIN musicas m ON m.id = v.musica_id JOIN igrejas i ON i.id = v.igreja_id
      LEFT JOIN versao_letras l ON l.versao_id = v.id AND l.retirada_em IS NULL
      CROSS JOIN LATERAL (SELECT count(*)::int AS quantas, string_agg(DISTINCT s.detalhe_origem, '; ') AS detalhes
                            FROM versao_partituras s WHERE s.versao_id = v.id AND s.retirada_em IS NULL) p
     WHERE (l.versao_id IS NOT NULL OR p.quantas > 0) AND mgb_sou_revisor() AND length(trim(p_titulo)) >= 2
       AND position(mgb_sem_acento(trim(p_titulo)) IN mgb_sem_acento(m.titulo)) > 0
     ORDER BY m.titulo, i.nome LIMIT 200) x;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_decidir_retirada(p_id uuid, p_versoes uuid[], p_motivo text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT mgb_sou_revisor() THEN RETURN false; END IF;
  UPDATE pedidos_retirada SET decidido_em = now(), decidido_por = mgb_usuario_atual(), decisao = p_motivo
   WHERE id = p_id AND decidido_em IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  WITH tiradas AS (
    UPDATE versao_letras SET conteudo = NULL, retirada_em = now(), retirada_motivo = p_motivo
     WHERE versao_id = ANY (p_versoes) AND retirada_em IS NULL RETURNING versao_id, igreja_id)
  INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
  SELECT igreja_id, mgb_usuario_atual(), 'retirar', 'versao_letras', versao_id, jsonb_build_object('motivo', p_motivo), 'api' FROM tiradas;
  WITH tiradas AS (
    UPDATE versao_partituras SET conteudo = NULL, retirada_em = now(), retirada_motivo = p_motivo
     WHERE versao_id = ANY (p_versoes) AND retirada_em IS NULL RETURNING id, igreja_id)
  INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
  SELECT igreja_id, mgb_usuario_atual(), 'retirar', 'versao_partituras', id, jsonb_build_object('motivo', p_motivo), 'api' FROM tiradas;
  RETURN true;
END;
$$;
