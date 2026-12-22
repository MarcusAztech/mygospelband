ALTER TABLE "membros" ADD COLUMN "max_por_mes" integer;--> statement-breakpoint
ALTER TABLE "membros" ADD CONSTRAINT "membros_max_por_mes_faixa" CHECK ("max_por_mes" IS NULL OR "max_por_mes" BETWEEN 1 AND 31);
