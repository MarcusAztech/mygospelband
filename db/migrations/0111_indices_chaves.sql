-- Revisão do projeto (23/12): índices nas chaves estrangeiras que as telas, a segurança por linha e o apagar em cascata mais procuram.
-- Sem eles, cada escala, repertório e "quem é membro" percorre a tabela inteira; com uma igreja não se nota, com muitas sim.
CREATE INDEX IF NOT EXISTS escalas_culto_id_idx ON escalas (culto_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS escalas_membro_id_idx ON escalas (membro_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS repertorio_itens_repertorio_id_idx ON repertorio_itens (repertorio_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS repertorio_itens_musica_id_idx ON repertorio_itens (musica_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS repertorios_culto_id_idx ON repertorios (culto_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS membros_usuario_id_idx ON membros (usuario_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS ministerio_membros_membro_id_idx ON ministerio_membros (membro_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS indisponibilidades_membro_id_idx ON indisponibilidades (membro_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS respostas_disponibilidade_membro_id_idx ON respostas_disponibilidade (membro_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sessoes_usuario_id_idx ON sessoes (usuario_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tokens_api_dono_id_idx ON tokens_api (dono_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sessoes_pratica_usuario_id_idx ON sessoes_pratica (usuario_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS tentativas_usuario_id_idx ON tentativas (usuario_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS nivelamentos_usuario_id_idx ON nivelamentos (usuario_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS professor_usos_usuario_id_idx ON professor_usos (usuario_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS conversa_mensagens_autor_id_idx ON conversa_mensagens (autor_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS recados_autor_id_idx ON recados (autor_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS auditoria_usuario_id_idx ON auditoria (usuario_id);
