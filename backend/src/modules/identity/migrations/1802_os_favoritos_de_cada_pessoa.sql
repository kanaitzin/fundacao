-- ============================================================
-- OS FAVORITOS DE CADA PESSOA (fase 390, escolhido pelo dono em 18/12)
-- ============================================================
-- Cada pessoa escolhe até cinco telas, e elas viram a barra de baixo do celular e o
-- alto da coluna do computador. Ficam com a pessoa, e não com o aparelho: o tablet é
-- da casa, e a educadora que troca dele para o celular vê os mesmos cinco.
--
--  * só a própria pessoa lê e grava os dela, pelas duas funções abaixo;
--  * cada gravação é uma linha nova, vale a mais nova, e nada se apaga;
--  * telas NULL é voltar ao padrão do cargo.
-- O que cada cargo abre é conferido pelo servidor (`favoritos.regra.ts`), que lê o
-- mesmo mapa do menu; aqui fica a forma da lista.
-- ============================================================

CREATE TABLE IF NOT EXISTS user_favorite_screens (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL REFERENCES app_user(id),
  telas     text[] CHECK (telas IS NULL OR cardinality(telas) BETWEEN 1 AND 5),
  saved_at  timestamptz NOT NULL DEFAULT clock_timestamp()
);
COMMENT ON TABLE user_favorite_screens IS
  'Os favoritos de cada pessoa (fase 390): até cinco telas que viram a barra de baixo do celular e o alto da coluna do computador; cada gravação é uma linha, vale a mais nova, nada se apaga; telas nulas é o padrão do cargo.';
CREATE INDEX IF NOT EXISTS ix_user_favorite_screens_pessoa ON user_favorite_screens (user_id, saved_at DESC);

ALTER TABLE user_favorite_screens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON user_favorite_screens FROM PUBLIC;
REVOKE ALL ON user_favorite_screens FROM rede_app;

-- Cada escolha fica como nasceu.
CREATE OR REPLACE FUNCTION app_favoritos_nao_mudam() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'favoritos_nao_mudam' USING ERRCODE = 'insufficient_privilege';
END $$;
DROP TRIGGER IF EXISTS trg_favoritos_nao_mudam ON user_favorite_screens;
CREATE TRIGGER trg_favoritos_nao_mudam BEFORE UPDATE OR DELETE ON user_favorite_screens
  FOR EACH ROW EXECUTE FUNCTION app_favoritos_nao_mudam();

-- Os favoritos de quem pergunta; NULL quando a pessoa nunca escolheu ou voltou ao padrão.
CREATE OR REPLACE FUNCTION app_meus_favoritos() RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v text[];
BEGIN
  IF NOT app_quem_chama_esta_ativo() THEN
    RAISE EXCEPTION 'sem_identidade' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT f.telas INTO v FROM user_favorite_screens f
   WHERE f.user_id = app_current_user()
   ORDER BY f.saved_at DESC, f.id DESC LIMIT 1;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION app_meus_favoritos() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_meus_favoritos() TO rede_app;

CREATE OR REPLACE FUNCTION app_gravar_favoritos(p_telas text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE t text;
BEGIN
  IF NOT app_quem_chama_esta_ativo() THEN
    RAISE EXCEPTION 'sem_identidade' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_telas IS NOT NULL THEN
    IF cardinality(p_telas) NOT BETWEEN 1 AND 5 THEN
      RAISE EXCEPTION 'favoritos_invalidos';
    END IF;
    FOREACH t IN ARRAY p_telas LOOP
      IF t IS NULL OR t !~ '^[a-z_]{1,40}$' THEN
        RAISE EXCEPTION 'favoritos_invalidos';
      END IF;
    END LOOP;
    IF (SELECT count(DISTINCT x) FROM unnest(p_telas) x) <> cardinality(p_telas) THEN
      RAISE EXCEPTION 'favoritos_invalidos';
    END IF;
  END IF;
  INSERT INTO user_favorite_screens (user_id, telas) VALUES (app_current_user(), p_telas);
END $$;
REVOKE ALL ON FUNCTION app_gravar_favoritos(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_gravar_favoritos(text[]) TO rede_app;
