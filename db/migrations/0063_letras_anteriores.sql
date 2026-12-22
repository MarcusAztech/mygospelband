CREATE TABLE "versao_letras_anteriores" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"versao_id" uuid NOT NULL,
	"igreja_id" uuid NOT NULL,
	"conteudo" text NOT NULL,
	"tom" text,
	"enviada_por" uuid,
	"salva_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "versao_letras_anteriores" ADD CONSTRAINT "versao_letras_anteriores_versao_id_versao_letras_versao_id_fk" FOREIGN KEY ("versao_id") REFERENCES "public"."versao_letras"("versao_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_letras_anteriores" ADD CONSTRAINT "versao_letras_anteriores_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versao_letras_anteriores" ADD CONSTRAINT "versao_letras_anteriores_enviada_por_usuarios_id_fk" FOREIGN KEY ("enviada_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "versao_letras_anteriores_versao_id_idx" ON "versao_letras_anteriores" USING btree ("versao_id");--> statement-breakpoint
CREATE INDEX "versao_letras_anteriores_igreja_id_idx" ON "versao_letras_anteriores" USING btree ("igreja_id");
--> statement-breakpoint
-- Escrito à mão: a igreja só lê; quem escreve é o gatilho.
ALTER TABLE versao_letras_anteriores ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON versao_letras_anteriores FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
REVOKE ALL ON versao_letras_anteriores FROM mgb_app;
--> statement-breakpoint
GRANT SELECT ON versao_letras_anteriores TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON versao_letras_anteriores FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Guarda o texto que saiu. Na retirada por direito autoral, nenhuma cópia fica.
CREATE FUNCTION mgb_guardar_letra_anterior() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.retirada_em IS NOT NULL OR NEW.conteudo IS NULL THEN
    DELETE FROM versao_letras_anteriores WHERE versao_id = NEW.versao_id;
  ELSIF OLD.conteudo IS NOT NULL AND (OLD.conteudo, OLD.tom) IS DISTINCT FROM (NEW.conteudo, NEW.tom) THEN
    INSERT INTO versao_letras_anteriores (versao_id, igreja_id, conteudo, tom, enviada_por, salva_em)
    VALUES (OLD.versao_id, OLD.igreja_id, OLD.conteudo, OLD.tom, OLD.enviada_por, OLD.alterado_em);
    DELETE FROM versao_letras_anteriores WHERE versao_id = NEW.versao_id AND id NOT IN (
      SELECT id FROM versao_letras_anteriores WHERE versao_id = NEW.versao_id ORDER BY criado_em DESC, id DESC LIMIT 10);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_guardar_letra_anterior() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER guardar_anterior AFTER UPDATE ON versao_letras FOR EACH ROW EXECUTE FUNCTION mgb_guardar_letra_anterior();
