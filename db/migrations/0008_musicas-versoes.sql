CREATE TABLE "musica_versoes" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"musica_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"interprete" text,
	"tom" text,
	"bpm" integer,
	"compasso" text,
	"duracao_segundos" integer,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"mapa" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"observacoes" text,
	"principal" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "musicas" ADD COLUMN "temas" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "repertorio_itens" ADD COLUMN "versao_id" uuid;--> statement-breakpoint
ALTER TABLE "musica_versoes" ADD CONSTRAINT "musica_versoes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "musica_versoes" ADD CONSTRAINT "musica_versoes_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "musica_versoes_principal" ON "musica_versoes" USING btree ("igreja_id","musica_id") WHERE "musica_versoes"."principal";--> statement-breakpoint
ALTER TABLE "repertorio_itens" ADD CONSTRAINT "repertorio_itens_versao_id_musica_versoes_id_fk" FOREIGN KEY ("versao_id") REFERENCES "public"."musica_versoes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Escrito à mão: a versão é sempre da igreja, mesmo quando a música é do catálogo público.
ALTER TABLE musica_versoes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY igreja_isolada ON musica_versoes USING (igreja_id = mgb_igreja_atual()) WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON musica_versoes TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON musica_versoes FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE INDEX musica_versoes_musica_id_idx ON musica_versoes (musica_id);
--> statement-breakpoint
CREATE INDEX repertorio_itens_versao_id_idx ON repertorio_itens (versao_id);
