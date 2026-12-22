ALTER TABLE "usuarios" ADD COLUMN "aniversario" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_aniversario_mmdd" CHECK ("aniversario" IS NULL OR "aniversario" ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
