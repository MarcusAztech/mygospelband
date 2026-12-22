ALTER TABLE "usuarios" ADD COLUMN "voz_grave" smallint;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "voz_aguda" smallint;--> statement-breakpoint
ALTER TABLE "musica_versoes" ADD COLUMN "melodia" jsonb;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_voz" CHECK (("usuarios"."voz_grave" is null) = ("usuarios"."voz_aguda" is null) and "usuarios"."voz_grave" < "usuarios"."voz_aguda");