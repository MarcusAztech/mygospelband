CREATE TABLE "ministerio_compras" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"item" text NOT NULL,
	"quantidade" integer DEFAULT 1 NOT NULL,
	"valor_centavos" integer,
	"motivo" text,
	"estado" text DEFAULT 'pedido' NOT NULL,
	"pedido_por" uuid,
	"decidido_por" uuid,
	"comprado_em" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ministerio_compras" ADD CONSTRAINT "ministerio_compras_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_compras" ADD CONSTRAINT "ministerio_compras_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_compras" ADD CONSTRAINT "ministerio_compras_pedido_por_usuarios_id_fk" FOREIGN KEY ("pedido_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_compras" ADD CONSTRAINT "ministerio_compras_decidido_por_usuarios_id_fk" FOREIGN KEY ("decidido_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ministerio_compras_igreja_id_idx" ON "ministerio_compras" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "ministerio_compras_ministerio_id_idx" ON "ministerio_compras" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_compras_pedido_por_idx" ON "ministerio_compras" USING btree ("pedido_por");--> statement-breakpoint
CREATE INDEX "ministerio_compras_decidido_por_idx" ON "ministerio_compras" USING btree ("decidido_por");--> statement-breakpoint
-- Escrito à mão: quem é do ministério (ou da liderança) lê e pede em nome próprio; a liderança decide, muda e apaga;
-- quem pediu apaga o próprio pedido enquanto ninguém decidiu.
ALTER TABLE ministerio_compras ADD CONSTRAINT ministerio_compras_valores CHECK (
  quantidade BETWEEN 1 AND 999 AND (valor_centavos IS NULL OR valor_centavos BETWEEN 0 AND 100000000)
  AND estado IN ('pedido', 'aprovado', 'comprado', 'recusado'));
--> statement-breakpoint
ALTER TABLE ministerio_compras ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_compras ON ministerio_compras FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY pedir_compra ON ministerio_compras FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual()
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id))
    AND pedido_por = mgb_usuario_atual() AND (estado = 'pedido' OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY decidir_compra ON ministerio_compras FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY apagar_compra ON ministerio_compras FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND (mgb_lidera_ministerio(ministerio_id)
    OR (pedido_por = mgb_usuario_atual() AND estado = 'pedido')));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_compras TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (item, quantidade, valor_centavos, motivo, estado, decidido_por, comprado_em, alterado_em) ON ministerio_compras TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_compras FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
