ALTER TABLE "igrejas" ADD COLUMN "cor" text;--> statement-breakpoint
ALTER TABLE "igrejas" ADD CONSTRAINT "igrejas_cor_hex" CHECK (cor IS NULL OR cor ~ '^#[0-9A-F]{6}$');
