ALTER TABLE "praticas" ADD COLUMN "envio_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "praticas_envio" ON "praticas" USING btree ("usuario_id","envio_id");