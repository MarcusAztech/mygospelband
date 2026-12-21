CREATE TYPE "public"."estado_preparo" AS ENUM('treinando', 'pronta');--> statement-breakpoint
CREATE TABLE "preparos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"musica_id" uuid NOT NULL,
	"estado" "estado_preparo" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "preparos" ADD CONSTRAINT "preparos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparos" ADD CONSTRAINT "preparos_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparos" ADD CONSTRAINT "preparos_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "preparos_membro_musica" ON "preparos" USING btree ("membro_id","musica_id");--> statement-breakpoint
CREATE INDEX "preparos_musica_id_idx" ON "preparos" USING btree ("musica_id");--> statement-breakpoint
-- Escrito à mão: isolamento por igreja. Quem vê o preparo de quem é decidido em servicos/prontidao.ts.
ALTER TABLE preparos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY igreja_isolada ON preparos USING (igreja_id = mgb_igreja_atual()) WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON preparos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON preparos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
