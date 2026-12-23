ALTER TABLE "ministerios" ADD COLUMN "boas_vindas" text;--> statement-breakpoint
ALTER TABLE ministerios ADD CONSTRAINT ministerios_boas_vindas_tamanho CHECK (boas_vindas IS NULL OR char_length(boas_vindas) <= 500);
