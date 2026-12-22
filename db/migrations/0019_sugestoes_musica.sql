CREATE TABLE "sugestoes_musica" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"musica_id" uuid NOT NULL,
	"recado" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sugestoes_musica" ADD CONSTRAINT "sugestoes_musica_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sugestoes_musica" ADD CONSTRAINT "sugestoes_musica_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sugestoes_musica" ADD CONSTRAINT "sugestoes_musica_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sugestoes_musica_membro_musica" ON "sugestoes_musica" USING btree ("membro_id","musica_id");--> statement-breakpoint
CREATE INDEX "sugestoes_musica_musica_id_idx" ON "sugestoes_musica" USING btree ("musica_id");--> statement-breakpoint
CREATE INDEX "sugestoes_musica_igreja_id_idx" ON "sugestoes_musica" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: a igreja inteira vê as sugestões, e cada pessoa só cria e altera a própria.
-- Quem pode dispensar a dos outros (liderança) é decidido na rota.
ALTER TABLE sugestoes_musica ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON sugestoes_musica FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY criar_a_minha ON sugestoes_musica FOR INSERT WITH CHECK (igreja_id = mgb_igreja_atual()
  AND EXISTS (SELECT 1 FROM membros m WHERE m.id = membro_id AND m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
CREATE POLICY alterar_a_minha ON sugestoes_musica FOR UPDATE USING (igreja_id = mgb_igreja_atual()
  AND EXISTS (SELECT 1 FROM membros m WHERE m.id = membro_id AND m.usuario_id = mgb_usuario_atual()))
  WITH CHECK (igreja_id = mgb_igreja_atual()
  AND EXISTS (SELECT 1 FROM membros m WHERE m.id = membro_id AND m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
CREATE POLICY apagar_da_igreja ON sugestoes_musica FOR DELETE USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON sugestoes_musica TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON sugestoes_musica FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
