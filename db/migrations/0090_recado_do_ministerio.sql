ALTER TABLE "recados" ADD COLUMN "ministerio_id" uuid;--> statement-breakpoint
ALTER TABLE "recados" ADD CONSTRAINT "recados_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recados_ministerio_id_idx" ON "recados" USING btree ("ministerio_id");--> statement-breakpoint
-- Escrito à mão: recado de um ministério só aparece para quem é dele (a liderança vê tudo pela política lideranca_escreve).
DROP POLICY ler_da_igreja ON recados;--> statement-breakpoint
CREATE POLICY ler_da_igreja ON recados FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (publicar_em IS NULL OR publicar_em <= now())
    AND (ministerio_id IS NULL OR mgb_na_conversa(ministerio_id)));
