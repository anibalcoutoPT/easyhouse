-- Contas de demonstração (SÓ local e staging — nunca em produção).
-- Password de todas: Demo1234!
-- Aplicado automaticamente por `pnpm db:reset`.

do $$
declare
  u record;
  uid uuid;
begin
  for u in
    select * from (values
      ('ana@demo.easyhouse.pt',    'Ana Costa',     'family',    'client',       false),
      ('carla@demo.easyhouse.pt',  'Carla Mendes',  null,        'client',       false),
      ('helena@demo.easyhouse.pt', 'Helena Duarte', 'mediator',  null,           false),
      ('paulo@demo.easyhouse.pt',  'Paulo Ribeiro', 'builder',   null,           false),
      ('sofia@demo.easyhouse.pt',  'Sofia Matos',   'inspector', null,           false),
      ('miguel@demo.easyhouse.pt', 'Miguel Santos', null,        'professional', false),
      ('joao@demo.easyhouse.pt',   'João Faria',    'admin',     null,           false),
      ('marta@demo.easyhouse.pt',  'Marta Lopes',   null,        'admin',        false),
      ('ines@demo.easyhouse.pt',   'Inês Carvalho', 'admin',     'admin',        true)
    ) as t(email, name, build_role, services_role, superadmin)
  loop
    uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', u.email,
      crypt('Demo1234!', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('name', u.name),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text,
            jsonb_build_object('sub', uid::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());

    -- o trigger handle_new_user já criou o perfil
    update public.profiles set is_superadmin = u.superadmin where id = uid;

    if u.build_role is not null then
      insert into public.user_area_roles (user_id, area, role) values (uid, 'build', u.build_role);
    end if;
    if u.services_role is not null then
      insert into public.user_area_roles (user_id, area, role) values (uid, 'services', u.services_role);
    end if;
  end loop;
end $$;
