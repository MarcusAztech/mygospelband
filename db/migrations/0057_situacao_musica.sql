ALTER TABLE "musicas_igreja" ADD COLUMN "situacao" text;--> statement-breakpoint
CREATE UNIQUE INDEX "musicas_igreja_uma_por_musica" ON "musicas_igreja" USING btree ("igreja_id","musica_origem_id");--> statement-breakpoint
ALTER TABLE "musicas_igreja" ADD CONSTRAINT "musicas_igreja_situacao" CHECK ("musicas_igreja"."situacao" in ('aprendendo', 'guardada'));