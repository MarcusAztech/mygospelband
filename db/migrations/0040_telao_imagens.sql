CREATE TABLE "telao_imagens" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"tipo" text NOT NULL,
	"tamanho" integer NOT NULL,
	"conteudo" "bytea" NOT NULL,
	"miniatura" text NOT NULL,
	"enviada_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "telao_imagens" ADD CONSTRAINT "telao_imagens_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "telao_imagens" ADD CONSTRAINT "telao_imagens_enviada_por_usuarios_id_fk" FOREIGN KEY ("enviada_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "telao_imagens_igreja_id_idx" ON "telao_imagens" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: a imagem é só da igreja, e o arquivo de um id nunca muda.
ALTER TABLE telao_imagens ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON telao_imagens FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY criar_da_igreja ON telao_imagens FOR INSERT WITH CHECK (igreja_id = mgb_igreja_atual() AND enviada_por = mgb_usuario_atual());
--> statement-breakpoint
CREATE POLICY apagar_da_igreja ON telao_imagens FOR DELETE USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
REVOKE ALL ON telao_imagens FROM mgb_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON telao_imagens TO mgb_app;
--> statement-breakpoint
-- PNG e JPG já são comprimidos.
ALTER TABLE telao_imagens ALTER COLUMN conteudo SET STORAGE EXTERNAL;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON telao_imagens FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
