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
      ('ines@demo.easyhouse.pt',   'Inês Carvalho', 'admin',     'admin',        true),
      -- contas em validação (sem papel até a administração decidir)
      ('rui@demo.easyhouse.pt',    'Rui Almeida',   null,        null,           false),
      ('tania@demo.easyhouse.pt',  'Tânia Rocha',   null,        null,           false),
      ('pedro@demo.easyhouse.pt',  'Pedro Lima',    null,        null,           false)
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

-- Pedidos de conta (Novas contas no backoffice; ecrã de estado para quem está em validação).
-- Os documentos ficam por enviar: a pessoa envia-os no ecrã de estado.
insert into public.account_requests
  (user_id, requested_type, area, requested_role, data, status, admin_message, decided_by, decided_at, created_at)
select p.id, v.t, v.a, v.t, v.d::jsonb, v.s, v.m,
       (select id from public.profiles where email = v.by),
       case when v.by is not null or v.s = 'approved' then now() - v.ago::interval + interval '1 hour' end,
       now() - v.ago::interval
from (values
  ('rui@demo.easyhouse.pt',    'professional', 'services', '{"profession":"electrician","nif":"231456789","years":"12","activity":"yes"}', 'pending',  null, null, '1 day'),
  ('tania@demo.easyhouse.pt',  'builder',      'build',    '{"company":"Casa Viva Construções, Lda.","nif":"514876543","licence":"71234-PUB","licenceClass":"5"}', 'pending', null, null, '3 hours'),
  ('pedro@demo.easyhouse.pt',  'inspector',    'build',    '{"order":"OE 58211","nif":"226789012"}', 'info',
     'Falta o seguro de responsabilidade civil profissional. Envie a apólice em vigor.', 'joao@demo.easyhouse.pt', '11 days'),
  ('miguel@demo.easyhouse.pt', 'professional', 'services', '{"profession":"plumber"}', 'approved', null, 'marta@demo.easyhouse.pt', '34 days'),
  ('carla@demo.easyhouse.pt',  'client',       'services', '{}', 'approved', null, null, '32 days')
) as v(email, t, a, d, s, m, by, ago)
join public.profiles p on p.email = v.email;

update public.profiles set district = v.district, phone = v.phone
from (values
  ('rui@demo.easyhouse.pt',   'Porto',  '916 222 333'),
  ('tania@demo.easyhouse.pt', 'Braga',  '253 987 654'),
  ('pedro@demo.easyhouse.pt', 'Leiria', '917 111 222')
) as v(email, district, phone)
where profiles.email = v.email;
