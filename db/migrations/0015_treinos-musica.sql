CREATE TABLE "treinos_musica" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"musica_id" uuid NOT NULL,
	"instrumento" "instrumento" NOT NULL,
	"inteira" boolean NOT NULL,
	"nota" integer NOT NULL,
	"bpm" integer,
	"partes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "treinos_musica" ADD CONSTRAINT "treinos_musica_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "treinos_musica" ADD CONSTRAINT "treinos_musica_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "treinos_musica" ADD CONSTRAINT "treinos_musica_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "treinos_musica_usuario_musica" ON "treinos_musica" USING btree ("usuario_id","musica_id","criado_em");--> statement-breakpoint
-- Escrito à mão: cada pessoa só enxerga os próprios treinos, e só dentro da igreja do pedido. Nem a liderança vê.
ALTER TABLE treinos_musica ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY proprios_treinos ON treinos_musica
  USING (usuario_id = mgb_usuario_atual() AND igreja_id = mgb_igreja_atual())
  WITH CHECK (usuario_id = mgb_usuario_atual() AND igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON treinos_musica TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON treinos_musica FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
