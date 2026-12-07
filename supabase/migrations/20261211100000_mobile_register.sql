-- Registo de contas a partir da app (Etapa 7).
--
-- Na web, o registo corre num server action com a service role. A app não pode ter essa chave
-- (CLAUDE.md, regra 4); por isso a app envia os dados do registo nos metadados do signUp
-- (options.data.registration) e este trigger cria, NA MESMA TRANSAÇÃO em que o Supabase Auth cria
-- o utilizador:
--   * os dados do perfil (nome, telemóvel, distrito, consentimento RGPD);
--   * o pedido de conta (account_requests), aprovado na hora só para Cliente e Família;
--   * o papel na área, só para Cliente e Família (os outros esperam pela validação da equipa).
-- Se algo for inválido, o signUp falha por inteiro e não fica nenhuma conta a meio.
-- Os documentos são enviados depois, com a sessão do próprio (políticas já existentes do bucket).
--
-- Contas criadas sem `registration` nos metadados (web, seed, convites) continuam como antes:
-- só o perfil; o resto é feito por quem as cria.
--
-- Segurança: os metadados são escritos pelo utilizador, por isso nada deles é confiado sem validar.
-- O tipo de conta decide área e papel (mesma tabela de ACCOUNT_TYPE_INFO em packages/shared);
-- os campos extra só entram se forem os do tipo (EXTRA_FIELDS). O trigger prevent_self_role_change
-- não bloqueia porque, durante o signUp, auth.uid() é nulo (como no servidor com service role).
-- A criação do pedido e do papel fica em audit_log pelos triggers já existentes.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reg jsonb := new.raw_user_meta_data -> 'registration';
  v_type text;
  v_area text;
  v_role text;
  v_auto boolean;
  v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'name', ''));
  v_phone text;
  v_district text;
  v_allowed text[];
  v_extra jsonb := '{}'::jsonb;
  k text;
  v text;
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, v_name);

  if reg is null or jsonb_typeof(reg) <> 'object' then
    return new;
  end if;

  v_type := reg ->> 'type';
  case v_type
    when 'client'       then v_area := 'services'; v_role := 'client';       v_auto := true;
                             v_allowed := array['municipality'];
    when 'family'       then v_area := 'build';    v_role := 'family';       v_auto := true;
                             v_allowed := array['municipality', 'land'];
    when 'professional' then v_area := 'services'; v_role := 'professional'; v_auto := false;
                             v_allowed := array['profession', 'nif', 'years', 'activity'];
    when 'builder'      then v_area := 'build';    v_role := 'builder';      v_auto := false;
                             v_allowed := array['company', 'nif', 'licence', 'licenceClass'];
    when 'inspector'    then v_area := 'build';    v_role := 'inspector';    v_auto := false;
                             v_allowed := array['order', 'nif'];
    else raise exception 'reg.err.type';
  end case;

  v_phone := btrim(coalesce(reg ->> 'phone', ''));
  v_district := btrim(coalesce(reg ->> 'district', ''));
  -- Mesmas regras de validateRegistration (packages/shared/registration.ts).
  if v_name = '' then raise exception 'reg.err.name'; end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) < 9 then raise exception 'reg.err.phone'; end if;
  if v_district not in ('Aveiro', 'Beja', 'Braga', 'Bragança', 'Castelo Branco', 'Coimbra', 'Évora', 'Faro',
      'Guarda', 'Leiria', 'Lisboa', 'Portalegre', 'Porto', 'Santarém', 'Setúbal', 'Viana do Castelo',
      'Vila Real', 'Viseu', 'Açores', 'Madeira') then
    raise exception 'reg.err.district';
  end if;
  if coalesce((reg ->> 'terms')::boolean, false) is not true then raise exception 'reg.err.terms'; end if;

  if jsonb_typeof(reg -> 'extra') = 'object' then
    foreach k in array v_allowed loop
      v := left(btrim(coalesce(reg -> 'extra' ->> k, '')), 200);
      if v <> '' then v_extra := v_extra || jsonb_build_object(k, v); end if;
    end loop;
  end if;
  if v_type = 'builder' and coalesce(v_extra ->> 'licence', '') = '' then raise exception 'reg.err.licence'; end if;

  update public.profiles
  set phone = left(v_phone, 40), district = v_district, gdpr_consent_at = now()
  where id = new.id;

  insert into public.account_requests (user_id, requested_type, area, requested_role, data, status, decided_at)
  values (new.id, v_type, v_area, v_role, v_extra,
          case when v_auto then 'approved' else 'pending' end,
          case when v_auto then now() end);

  if v_auto then
    insert into public.user_area_roles (user_id, area, role) values (new.id, v_area, v_role);
  end if;

  return new;
end $$;
