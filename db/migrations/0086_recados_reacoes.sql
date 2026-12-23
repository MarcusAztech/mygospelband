CREATE TABLE "recados_reacoes" (
	"igreja_id" uuid NOT NULL,
	"recado_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"emoji" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recados_reacoes_recado_id_usuario_id_emoji_pk" PRIMARY KEY("recado_id","usuario_id","emoji")
);
--> statement-breakpoint
ALTER TABLE "recados_reacoes" ADD CONSTRAINT "recados_reacoes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recados_reacoes" ADD CONSTRAINT "recados_reacoes_recado_id_recados_id_fk" FOREIGN KEY ("recado_id") REFERENCES "public"."recados"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recados_reacoes" ADD CONSTRAINT "recados_reacoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recados_reacoes_igreja_id_idx" ON "recados_reacoes" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "recados_reacoes_usuario_id_idx" ON "recados_reacoes" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE "recados_reacoes" ADD CONSTRAINT "recados_reacoes_emoji_ck" CHECK (emoji IN ('🙏', '❤️', '👍', '🔥', '🙌', '😂'));--> statement-breakpoint
ALTER TABLE recados_reacoes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Escrito à mão: vê as reações quem vê o recado (toda a igreja).
CREATE POLICY ler_reacoes_recado ON recados_reacoes FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM recados r WHERE r.id = recados_reacoes.recado_id));--> statement-breakpoint
-- Reage só em nome próprio, num recado da igreja atual.
CREATE POLICY reagir_recado ON recados_reacoes FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM recados r WHERE r.id = recados_reacoes.recado_id AND r.igreja_id = recados_reacoes.igreja_id));--> statement-breakpoint
-- Tira só a própria reação.
CREATE POLICY tirar_reacao_recado ON recados_reacoes FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON recados_reacoes TO mgb_app;
