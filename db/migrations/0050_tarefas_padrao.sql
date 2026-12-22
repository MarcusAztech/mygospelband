ALTER TABLE "ministerios" ADD COLUMN "tarefas" jsonb;--> statement-breakpoint
-- Escrito à mão: no máximo 15 tarefas padrão, todas texto.
ALTER TABLE ministerios ADD CONSTRAINT ministerios_tarefas_lista CHECK (tarefas IS NULL OR (jsonb_typeof(tarefas) = 'array' AND jsonb_array_length(tarefas) <= 15));
