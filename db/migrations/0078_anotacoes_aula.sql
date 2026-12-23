CREATE TABLE "anotacoes_aula" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"aula_id" text NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "anotacoes_aula" ADD CONSTRAINT "anotacoes_aula_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "anotacoes_aula_pessoa_aula" ON "anotacoes_aula" USING btree ("usuario_id","aula_id");--> statement-breakpoint
-- Escrito à mão: a anotação é pessoal. Só quem escreveu enxerga; nem a liderança vê.
ALTER TABLE anotacoes_aula ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprias_anotacoes ON anotacoes_aula
  USING (usuario_id = mgb_usuario_atual())
  WITH CHECK (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON anotacoes_aula TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON anotacoes_aula FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
