-- Adicionar colunas de telas_permitidas e tela_inicial_padrao na tabela profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS telas_permitidas text[] DEFAULT NULL,
ADD COLUMN IF NOT EXISTS tela_inicial_padrao text DEFAULT NULL;

-- Criar ou atualizar função SECURITY DEFINER para atualizar permissões e tela inicial de um operador
CREATE OR REPLACE FUNCTION public.salvar_permissoes_usuario(
  p_usuario_id uuid,
  p_telas text[],
  p_tela_inicial text DEFAULT NULL,
  p_role text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_target_role user_role;
BEGIN
  -- Verificar se o chamador é administrador
  SELECT role::text INTO v_caller_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL OR v_caller_role <> 'admin' THEN
    RAISE EXCEPTION 'Acesso negado: Somente administradores podem definir as permissões de usuários.';
  END IF;

  -- Se p_role foi informado e válido, atualizar a role também
  IF p_role IS NOT NULL THEN
    BEGIN
      v_target_role := p_role::user_role;
      UPDATE public.profiles
      SET 
        role = v_target_role,
        telas_permitidas = p_telas,
        tela_inicial_padrao = p_tela_inicial
      WHERE id = p_usuario_id;
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.profiles
      SET 
        telas_permitidas = p_telas,
        tela_inicial_padrao = p_tela_inicial
      WHERE id = p_usuario_id;
    END;
  ELSE
    UPDATE public.profiles
    SET 
      telas_permitidas = p_telas,
      tela_inicial_padrao = p_tela_inicial
    WHERE id = p_usuario_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'usuario_id', p_usuario_id,
    'telas_permitidas', p_telas,
    'tela_inicial_padrao', p_tela_inicial
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.salvar_permissoes_usuario(uuid, text[], text, text) TO authenticated;
