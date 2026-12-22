CREATE TABLE "professor_usos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"tokens_entrada" integer DEFAULT 0 NOT NULL,
	"tokens_saida" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "professor_usos" ADD CONSTRAINT "professor_usos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "professor_usos_dia_usuario" ON "professor_usos" USING btree ("dia","usuario_id");--> statement-breakpoint
-- Escrito à mão: cada um só vê e mexe no próprio uso. O total do mês sai de uma função que não diz de quem é.
ALTER TABLE professor_usos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprios_usos ON professor_usos USING (usuario_id = mgb_usuario_atual()) WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON professor_usos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON professor_usos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE FUNCTION mgb_professor_uso(hoje date) RETURNS TABLE (minhas_hoje int, todas_no_mes int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT (count(*) FILTER (WHERE dia = hoje AND usuario_id = mgb_usuario_atual()))::int, count(*)::int
    FROM professor_usos
   WHERE dia >= date_trunc('month', hoje)::date AND dia < (date_trunc('month', hoje) + interval '1 month')::date
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_professor_uso(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_professor_uso(date) TO mgb_app;
