ALTER TABLE "ministerios" ADD COLUMN "links" jsonb;--> statement-breakpoint
-- Escrito à mão: os links seguem as regras do ministério (RLS de ministerios já cobre: a igreja lê, a liderança escreve).
COMMENT ON COLUMN ministerios.links IS 'Links úteis do ministério ([{titulo, url}], só https).';
