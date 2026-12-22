CREATE TABLE "conversa_mensagens" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"autor_id" uuid,
	"texto" text NOT NULL,
	"apagada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversa_mensagens" ADD CONSTRAINT "conversa_mensagens_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_mensagens" ADD CONSTRAINT "conversa_mensagens_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_mensagens" ADD CONSTRAINT "conversa_mensagens_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversa_mensagens_ministerio_idx" ON "conversa_mensagens" USING btree ("ministerio_id","criado_em");--> statement-breakpoint
CREATE INDEX "conversa_mensagens_igreja_id_idx" ON "conversa_mensagens" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: quem participa do ministério ou é da liderança da igreja.
CREATE OR REPLACE FUNCTION mgb_na_conversa(p_ministerio uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = mgb_igreja_atual() AND m.usuario_id = mgb_usuario_atual()
    AND (m.papel IN ('lider', 'admin') OR EXISTS (SELECT 1 FROM ministerio_membros mm WHERE mm.ministerio_id = p_ministerio AND mm.membro_id = m.id)))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_na_conversa(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_na_conversa(uuid) TO mgb_app;
--> statement-breakpoint
ALTER TABLE conversa_mensagens ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_na_conversa ON conversa_mensagens FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND mgb_na_conversa(ministerio_id));
--> statement-breakpoint
CREATE POLICY escrever_na_conversa ON conversa_mensagens FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND autor_id = mgb_usuario_atual() AND mgb_na_conversa(ministerio_id)
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
-- Apagar (esconder): quem escreveu ou a liderança.
CREATE POLICY apagar_na_conversa ON conversa_mensagens FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND mgb_na_conversa(ministerio_id) AND (autor_id = mgb_usuario_atual()
    OR EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = conversa_mensagens.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))))
  WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON conversa_mensagens TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON conversa_mensagens FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
