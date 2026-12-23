CREATE TABLE "ministerio_equipamentos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"quantidade" integer DEFAULT 1 NOT NULL,
	"estado" text DEFAULT 'ok' NOT NULL,
	"nota" text,
	"alterado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ministerio_equipamentos" ADD CONSTRAINT "ministerio_equipamentos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_equipamentos" ADD CONSTRAINT "ministerio_equipamentos_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_equipamentos" ADD CONSTRAINT "ministerio_equipamentos_alterado_por_usuarios_id_fk" FOREIGN KEY ("alterado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ministerio_equipamentos_igreja_id_idx" ON "ministerio_equipamentos" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "ministerio_equipamentos_ministerio_id_idx" ON "ministerio_equipamentos" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_equipamentos_alterado_por_idx" ON "ministerio_equipamentos" USING btree ("alterado_por");--> statement-breakpoint
-- Escrito à mão: quem é do ministério (ou da liderança) lê; só a liderança cadastra, muda e apaga.
-- Quem é do ministério avisa defeito pela função abaixo (só muda estado, nota e quem mexeu).
ALTER TABLE ministerio_equipamentos ADD CONSTRAINT ministerio_equipamentos_valores CHECK (
  estado IN ('ok', 'defeito', 'conserto', 'emprestado') AND quantidade BETWEEN 1 AND 999
  AND char_length(nome) BETWEEN 2 AND 80 AND (nota IS NULL OR char_length(nota) <= 200));
--> statement-breakpoint
ALTER TABLE ministerio_equipamentos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_equipamentos ON ministerio_equipamentos FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY cadastrar_equipamento ON ministerio_equipamentos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual()
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY mudar_equipamento ON ministerio_equipamentos FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY apagar_equipamento ON ministerio_equipamentos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_equipamentos TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (nome, quantidade, estado, nota, alterado_por, alterado_em) ON ministerio_equipamentos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_equipamentos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_avisar_defeito(p_equipamento uuid, p_nota text) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_ministerio uuid;
BEGIN
  SELECT ministerio_id INTO v_ministerio FROM ministerio_equipamentos WHERE id = p_equipamento AND igreja_id = mgb_igreja_atual();
  IF v_ministerio IS NULL OR NOT (mgb_na_conversa(v_ministerio) OR mgb_lidera_ministerio(v_ministerio)) THEN RETURN false; END IF;
  UPDATE ministerio_equipamentos SET estado = 'defeito', nota = left(p_nota, 200), alterado_por = mgb_usuario_atual() WHERE id = p_equipamento;
  RETURN true;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_avisar_defeito(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_avisar_defeito(uuid, text) TO mgb_app;
