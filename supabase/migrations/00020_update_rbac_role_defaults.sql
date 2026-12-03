CREATE OR REPLACE FUNCTION public.criar_novo_usuario_admin(
  p_username text,
  p_password text,
  p_role text DEFAULT 'caixa',
  p_email text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_role public.user_role;
  v_encrypted_pw text;
  v_telas text[];
  v_tela_inicial text;
BEGIN
  IF p_username IS NULL OR trim(p_username) = '' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nome de usuário não pode ser vazio.');
  END IF;

  IF p_password IS NULL OR length(p_password) < 6 THEN
    RETURN jsonb_build_object('success', false, 'message', 'A senha deve ter pelo menos 6 caracteres.');
  END IF;

  IF p_email IS NULL OR trim(p_email) = '' THEN
    v_email := lower(trim(p_username)) || '@miaoda.com';
  ELSE
    v_email := lower(trim(p_email));
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(trim(p_username))) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Este nome de usuário já está em uso.');
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v_email) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Este e-mail/usuário já está cadastrado.');
  END IF;

  BEGIN
    v_role := p_role::public.user_role;
  EXCEPTION WHEN OTHERS THEN
    v_role := 'caixa'::public.user_role;
  END;

  IF v_role = 'lavajato' THEN
    v_telas := ARRAY['/lavajato', '/convenios-lavajato', '/agendamentos-lavajato', '/servicos'];
    v_tela_inicial := '/lavajato';
  ELSIF v_role = 'lanchonete' THEN
    v_telas := ARRAY['/mesas', '/cozinha', '/delivery', '/reservas', '/produtos'];
    v_tela_inicial := '/mesas';
  ELSIF v_role = 'caixa' THEN
    v_telas := ARRAY['/pdv', '/caixa', '/crediario', '/clientes'];
    v_tela_inicial := '/pdv';
  ELSIF v_role = 'financeiro' THEN
    v_telas := ARRAY['/caixa', '/crediario', '/fluxo-caixa', '/relatorios'];
    v_tela_inicial := '/fluxo-caixa';
  ELSIF v_role = 'cozinha' THEN
    v_telas := ARRAY['/cozinha'];
    v_tela_inicial := '/cozinha';
  ELSIF v_role = 'garcom' THEN
    v_telas := ARRAY['/mesas', '/delivery', '/reservas'];
    v_tela_inicial := '/mesas';
  ELSIF v_role = 'admin' THEN
    v_telas := ARRAY['/dashboard', '/pdv', '/relatorios', '/caixa', '/crediario', '/fluxo-caixa', '/mesas', '/cozinha', '/delivery', '/reservas', '/lavajato', '/convenios-lavajato', '/agendamentos-lavajato', '/produtos', '/servicos', '/clientes', '/funcionarios', '/backup', '/configuracoes', '/admin/usuarios'];
    v_tela_inicial := '/dashboard';
  ELSE
    v_telas := ARRAY['/dashboard'];
    v_tela_inicial := '/dashboard';
  END IF;

  v_user_id := gen_random_uuid();
  v_encrypted_pw := crypt(p_password, gen_salt('bf'));

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    v_encrypted_pw,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', trim(p_username)),
    now(),
    now(),
    '',
    ''
  );

  INSERT INTO public.profiles (id, username, email, phone, role, telas_permitidas, tela_inicial_padrao, created_at)
  VALUES (v_user_id, trim(p_username), v_email, p_phone, v_role, v_telas, v_tela_inicial, now())
  ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    role = EXCLUDED.role,
    telas_permitidas = EXCLUDED.telas_permitidas,
    tela_inicial_padrao = EXCLUDED.tela_inicial_padrao;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user_id,
    'username', trim(p_username),
    'role', v_role,
    'message', 'Usuário cadastrado com sucesso!'
  );
END;
$$;

-- Sincronizar perfis existentes
UPDATE public.profiles
SET telas_permitidas = ARRAY['/lavajato', '/convenios-lavajato', '/agendamentos-lavajato', '/servicos'],
    tela_inicial_padrao = '/lavajato'
WHERE role = 'lavajato';

UPDATE public.profiles
SET telas_permitidas = ARRAY['/mesas', '/cozinha', '/delivery', '/reservas', '/produtos'],
    tela_inicial_padrao = '/mesas'
WHERE role = 'lanchonete';

UPDATE public.profiles
SET telas_permitidas = ARRAY['/pdv', '/caixa', '/crediario', '/clientes'],
    tela_inicial_padrao = '/pdv'
WHERE role = 'caixa';

UPDATE public.profiles
SET telas_permitidas = ARRAY['/caixa', '/crediario', '/fluxo-caixa', '/relatorios'],
    tela_inicial_padrao = '/fluxo-caixa'
WHERE role = 'financeiro';
