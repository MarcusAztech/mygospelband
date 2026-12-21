CREATE TYPE "public"."tipo_evento" AS ENUM('culto', 'ensaio', 'evento');--> statement-breakpoint
ALTER TABLE "cultos" ADD COLUMN "tipo" "tipo_evento" DEFAULT 'culto' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultos" ADD COLUMN "titulo" text;