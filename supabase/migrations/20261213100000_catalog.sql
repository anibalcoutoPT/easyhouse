-- Listas da plataforma (Parte 1): um sistema único de listas geridas no backoffice (ecrã "Listas").
--
--  * catalog_lists: as listas (área, tipo, quem gere, campos extra, onde são usadas).
--  * catalog_items: os itens. key estável (nunca muda), nome em pt-PT obrigatório, outras línguas opcionais,
--    ordem e ativo/inativo. Um item em uso nunca se apaga, só se desativa.
--  * Três tipos: editable (editável), rules (com regras: pede motivo, só vale para registos novos porque os registos
--    guardam uma cópia dos valores) e imported (distritos e concelhos: só leitura, atualizam-se por importação).
--  * As tabelas antigas de catálogo (service_categories, service_catalog, room_problems, urgency_types, build_solutions,
--    quote_chapters) ficam como espelho dos itens (sincronizadas por trigger) para manter as FK e as funções existentes.
--  * Distritos e concelhos: lista oficial da CAOP2025 (DGT), ver supabase/seed/concelhos.csv.

-- ---------------------------------------------------------------------------
-- Distritos e concelhos (lista importada)
-- ---------------------------------------------------------------------------
create table public.districts (
  code text primary key check (code ~ '^[0-9]{2}$'),
  name text not null unique check (length(btrim(name)) between 1 and 80),
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.municipalities (
  code text primary key check (code ~ '^[0-9]{4}$'),
  district_code text not null references public.districts (code),
  name text not null check (length(btrim(name)) between 1 and 80),
  island text,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (district_code, name)
);
create index municipalities_district on public.municipalities (district_code, name);

-- ---------------------------------------------------------------------------
-- Listas e itens
-- ---------------------------------------------------------------------------
create table public.catalog_lists (
  key text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  area text not null check (area in ('comuns', 'construir', 'servicos', 'gestao_obra', 'trabalho')),
  name_pt text not null,
  description_pt text not null default '',
  kind text not null check (kind in ('editable', 'rules', 'imported')),
  owner_role text not null check (owner_role in ('superadmin', 'build_admin', 'services_admin')),
  -- [{"key":"percent","type":"integer","label":"% do pagamento","required":true,"min":0,"max":100}]
  -- tipos: number, integer, cents, text, text_i18n, boolean, enum (options), enum_multi (options), ref (list)
  extra_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(extra_fields) = 'array'),
  allow_synonyms boolean not null default false,
  allow_suggestions boolean not null default false,
  parent_list_key text references public.catalog_lists (key),
  -- 'tabela.coluna' que guardam a key do item (texto, text[] ou chaves de um objeto jsonb), para contar o uso
  used_by text[] not null default '{}',
  -- Soma obrigatória de um campo extra nos itens ativos, ex.: {"field":"percent","total":100}
  sum_rule jsonb check (sum_rule is null or (sum_rule ? 'field' and sum_rule ? 'total')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger catalog_lists_updated_at before update on public.catalog_lists
  for each row execute function public.set_updated_at();

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  list_key text not null references public.catalog_lists (key),
  key text not null check (key ~ '^[A-Za-z0-9][A-Za-z0-9_.-]*$' and length(key) <= 80),
  labels jsonb not null check (
    jsonb_typeof(labels) = 'object' and labels ? 'pt-PT' and length(btrim(labels ->> 'pt-PT')) between 1 and 200),
  extra jsonb not null default '{}'::jsonb check (jsonb_typeof(extra) = 'object'),
  synonyms text[] not null default '{}',
  parent_id uuid references public.catalog_items (id) on delete restrict,
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (list_key, key),
  unique (list_key, id)   -- para as FK compostas (list_key, item_id) das tabelas novas
);
create index catalog_items_list on public.catalog_items (list_key, sort_order);
create index catalog_items_parent on public.catalog_items (parent_id);

-- Sugestões dos utilizadores (ex.: um ofício que não está na lista). Texto normalizado; repetido soma.
create table public.catalog_suggestions (
  id uuid primary key default gen_random_uuid(),
  list_key text not null references public.catalog_lists (key),
  text text not null check (length(btrim(text)) between 1 and 80),
  normalized text not null,
  lang text not null default 'pt-PT',
  times_requested integer not null default 1 check (times_requested >= 1),
  status text not null default 'open' check (status in ('open', 'created', 'merged', 'rejected')),
  merged_into uuid references public.catalog_items (id) on delete set null,
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  last_requested_at timestamptz not null default now(),
  unique (list_key, normalized)
);
create index catalog_suggestions_open on public.catalog_suggestions (list_key, status, times_requested desc);

-- ---------------------------------------------------------------------------
-- Utilitários
-- ---------------------------------------------------------------------------
-- Texto para comparar: minúsculas, sem acentos, espaços simples.
create or replace function public.catalog_normalize(p_text text)
returns text language sql immutable as $$
  select regexp_replace(
    translate(lower(btrim(coalesce(p_text, ''))),
      'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '\s+', ' ', 'g');
$$;

-- Chave estável a partir do nome: "Carpinteiro de limpos" → carpinteiro_de_limpos
create or replace function public.catalog_slug(p_text text)
returns text language sql immutable as $$
  select coalesce(nullif(left(btrim(regexp_replace(public.catalog_normalize(p_text), '[^a-z0-9]+', '_', 'g'), '_'), 60), ''), 'item');
$$;

-- Quem gere a lista: a Direção (superadmin) gere todas; o admin de Construir as suas; o de Serviços as suas.
create or replace function public.can_manage_list(p_list_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_superadmin() or exists (
    select 1 from public.catalog_lists l
    where l.key = p_list_key and l.kind <> 'imported'
      and ((l.owner_role = 'build_admin' and public.has_role('build', array['admin']))
        or (l.owner_role = 'services_admin' and public.has_role('services', array['admin']))));
$$;

-- Valida os campos extra de um item contra a definição da lista. Devolve null se estiver tudo certo.
create or replace function public.catalog_extra_error(p_fields jsonb, p_extra jsonb)
returns text language plpgsql stable set search_path = public as $$
declare f jsonb; v jsonb; t text; n numeric;
begin
  if p_extra is null or jsonb_typeof(p_extra) <> 'object' then return 'catalog.err.extra'; end if;
  if exists (select 1 from jsonb_object_keys(p_extra) k
             where not exists (select 1 from jsonb_array_elements(p_fields) x where x ->> 'key' = k)) then
    return 'catalog.err.extra';
  end if;
  for f in select * from jsonb_array_elements(p_fields) loop
    v := p_extra -> (f ->> 'key');
    t := f ->> 'type';
    if v is null or v = 'null'::jsonb then
      if coalesce((f ->> 'required')::boolean, false) then return 'catalog.err.extraRequired'; end if;
      continue;
    end if;
    if t in ('number', 'integer', 'cents') then
      if jsonb_typeof(v) <> 'number' then return 'catalog.err.extra'; end if;
      n := (v #>> '{}')::numeric;
      if t in ('integer', 'cents') and n <> trunc(n) then return 'catalog.err.extra'; end if;
      if f ? 'min' and n < (f ->> 'min')::numeric then return 'catalog.err.extra'; end if;
      if f ? 'max' and n > (f ->> 'max')::numeric then return 'catalog.err.extra'; end if;
    elsif t = 'text' then
      if jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 500 then return 'catalog.err.extra'; end if;
      if coalesce((f ->> 'required')::boolean, false) and btrim(v #>> '{}') = '' then return 'catalog.err.extraRequired'; end if;
    elsif t = 'text_i18n' then
      if jsonb_typeof(v) <> 'object' or not (v ? 'pt-PT')
         or exists (select 1 from jsonb_each(v) e where jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 500) then
        return 'catalog.err.extra';
      end if;
    elsif t = 'boolean' then
      if jsonb_typeof(v) <> 'boolean' then return 'catalog.err.extra'; end if;
    elsif t = 'enum' then
      if jsonb_typeof(v) <> 'string' or not ((f -> 'options') ? (v #>> '{}')) then return 'catalog.err.extra'; end if;
    elsif t = 'enum_multi' then
      if jsonb_typeof(v) <> 'array' or exists (
        select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string' or not ((f -> 'options') ? (e #>> '{}'))) then
        return 'catalog.err.extra';
      end if;
    elsif t = 'ref' then
      if jsonb_typeof(v) <> 'string' or not exists (
        select 1 from public.catalog_items i where i.list_key = f ->> 'list' and i.key = v #>> '{}') then
        return 'catalog.err.extra';
      end if;
    else
      return 'catalog.err.extra';
    end if;
  end loop;
  return null;
end $$;

-- N.º de usos de cada item de uma lista (key → usos): colunas em used_by, itens filhos e campos extra "ref".
create or replace function public.catalog_count_uses(p_list_key text)
returns table (key text, uses bigint) language plpgsql stable security definer set search_path = public as $$
declare v_ref text; v_tab text; v_col text; v_type text; v_sql text := '';
begin
  foreach v_ref in array coalesce((select used_by from public.catalog_lists where catalog_lists.key = p_list_key), '{}') loop
    v_tab := split_part(v_ref, '.', 1);
    v_col := split_part(v_ref, '.', 2);
    select c.data_type into v_type from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = v_tab and c.column_name = v_col;
    if v_type is null then raise exception 'catalog.err.usedBy' using detail = v_ref; end if;
    v_sql := v_sql || case when v_sql = '' then '' else ' union all ' end || case
      when v_type = 'ARRAY' then format('select unnest(%I)::text as k, count(*) as n from public.%I group by 1', v_col, v_tab)
      when v_type = 'jsonb' then format('select jsonb_object_keys(%I) as k, count(*) as n from public.%I where jsonb_typeof(%I) = ''object'' group by 1', v_col, v_tab, v_col)
      else format('select %I::text as k, count(*) as n from public.%I where %I is not null group by 1', v_col, v_tab, v_col)
    end;
  end loop;
  v_sql := v_sql || case when v_sql = '' then '' else ' union all ' end
    || format('select p.key, count(*) from public.catalog_items c join public.catalog_items p on p.id = c.parent_id where p.list_key = %L group by 1', p_list_key)
    || format(' union all select c.extra ->> (f ->> ''key''), count(*) from public.catalog_items c join public.catalog_lists l on l.key = c.list_key'
              || ' cross join lateral jsonb_array_elements(l.extra_fields) f where f ->> ''type'' = ''ref'' and f ->> ''list'' = %L'
              || ' and c.extra ? (f ->> ''key'') group by 1', p_list_key);
  return query execute 'select k::text, sum(n)::bigint from (' || v_sql || ') x(k, n) where k is not null group by 1';
end $$;
revoke execute on function public.catalog_count_uses(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Regras dos itens
-- ---------------------------------------------------------------------------
create or replace function public.catalog_items_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_list public.catalog_lists;
  v_item public.catalog_items := coalesce(new, old);
  v_err text;
  v_parent_list text;
begin
  select * into v_list from public.catalog_lists where key = v_item.list_key;
  if v_list.kind = 'imported' then raise exception 'catalog.err.imported'; end if;
  -- Listas com regras: cada alteração feita por uma pessoa leva motivo (vai para audit_log).
  if v_list.kind = 'rules' and auth.uid() is not null
     and coalesce(btrim(current_setting('catalog.reason', true)), '') = '' then
    raise exception 'catalog.err.reasonRequired';
  end if;

  if tg_op = 'DELETE' then
    if exists (select 1 from public.catalog_count_uses(old.list_key) u where u.key = old.key and u.uses > 0) then
      raise exception 'catalog.err.inUse';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and (new.key <> old.key or new.list_key <> old.list_key) then
    raise exception 'catalog.err.keyImmutable';
  end if;

  -- Nomes: tira espaços e línguas vazias; o pt-PT é obrigatório.
  new.labels := coalesce((select jsonb_object_agg(e.key, btrim(e.value)) from jsonb_each_text(new.labels) e
                          where btrim(e.value) <> ''), '{}'::jsonb);
  if not (new.labels ? 'pt-PT') then raise exception 'catalog.err.ptRequired'; end if;

  if v_list.parent_list_key is not null then
    select list_key into v_parent_list from public.catalog_items where id = new.parent_id;
    if v_parent_list is distinct from v_list.parent_list_key then raise exception 'catalog.err.parent'; end if;
  elsif new.parent_id is not null then
    raise exception 'catalog.err.parent';
  end if;

  v_err := public.catalog_extra_error(v_list.extra_fields, new.extra);
  if v_err is not null then raise exception '%', v_err; end if;

  if not v_list.allow_synonyms and cardinality(new.synonyms) > 0 then raise exception 'catalog.err.synonyms'; end if;
  new.synonyms := coalesce((select array_agg(distinct btrim(s)) from unnest(new.synonyms) s where btrim(s) <> ''), '{}');

  if new.list_key = 'ui_languages' and new.key = 'pt-PT' and not new.active then
    raise exception 'catalog.err.ptLocked';
  end if;

  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  new.updated_at := now();
  return new;
end $$;
create trigger catalog_items_guard before insert or update or delete on public.catalog_items
  for each row execute function public.catalog_items_guard();

-- Soma obrigatória (ex.: % das etapas da Casa Garantida = 100). Verificada no fim da transação.
create or replace function public.catalog_check_sum()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_list text := coalesce(new.list_key, old.list_key); v_rule jsonb; v_sum numeric;
begin
  select sum_rule into v_rule from public.catalog_lists where key = v_list;
  if v_rule is null then return null; end if;
  select coalesce(sum((extra ->> (v_rule ->> 'field'))::numeric), 0) into v_sum
  from public.catalog_items where list_key = v_list and active;
  if v_sum <> (v_rule ->> 'total')::numeric then
    raise exception 'catalog.err.sum' using detail = v_sum::text;
  end if;
  return null;
end $$;

insert into public.districts (code, name, sort_order) values
  ('01', 'Aveiro', 1),
  ('02', 'Beja', 2),
  ('03', 'Braga', 3),
  ('04', 'Bragança', 4),
  ('05', 'Castelo Branco', 5),
  ('06', 'Coimbra', 6),
  ('07', 'Évora', 7),
  ('08', 'Faro', 8),
  ('09', 'Guarda', 9),
  ('10', 'Leiria', 10),
  ('11', 'Lisboa', 11),
  ('12', 'Portalegre', 12),
  ('13', 'Porto', 13),
  ('14', 'Santarém', 14),
  ('15', 'Setúbal', 15),
  ('16', 'Viana do Castelo', 16),
  ('17', 'Vila Real', 17),
  ('18', 'Viseu', 18),
  ('20', 'Açores', 19),
  ('30', 'Madeira', 20);

insert into public.municipalities (code, district_code, name, island) values
  ('0101', '01', 'Águeda', null),
  ('0102', '01', 'Albergaria-a-Velha', null),
  ('0103', '01', 'Anadia', null),
  ('0104', '01', 'Arouca', null),
  ('0105', '01', 'Aveiro', null),
  ('0106', '01', 'Castelo de Paiva', null),
  ('0107', '01', 'Espinho', null),
  ('0108', '01', 'Estarreja', null),
  ('0109', '01', 'Santa Maria da Feira', null),
  ('0110', '01', 'Ílhavo', null),
  ('0111', '01', 'Mealhada', null),
  ('0112', '01', 'Murtosa', null),
  ('0113', '01', 'Oliveira de Azeméis', null),
  ('0114', '01', 'Oliveira do Bairro', null),
  ('0115', '01', 'Ovar', null),
  ('0116', '01', 'São João da Madeira', null),
  ('0117', '01', 'Sever do Vouga', null),
  ('0118', '01', 'Vagos', null),
  ('0119', '01', 'Vale de Cambra', null),
  ('0201', '02', 'Aljustrel', null),
  ('0202', '02', 'Almodôvar', null),
  ('0203', '02', 'Alvito', null),
  ('0204', '02', 'Barrancos', null),
  ('0205', '02', 'Beja', null),
  ('0206', '02', 'Castro Verde', null),
  ('0207', '02', 'Cuba', null),
  ('0208', '02', 'Ferreira do Alentejo', null),
  ('0209', '02', 'Mértola', null),
  ('0210', '02', 'Moura', null),
  ('0211', '02', 'Odemira', null),
  ('0212', '02', 'Ourique', null),
  ('0213', '02', 'Serpa', null),
  ('0214', '02', 'Vidigueira', null),
  ('0301', '03', 'Amares', null),
  ('0302', '03', 'Barcelos', null),
  ('0303', '03', 'Braga', null),
  ('0304', '03', 'Cabeceiras de Basto', null),
  ('0305', '03', 'Celorico de Basto', null),
  ('0306', '03', 'Esposende', null),
  ('0307', '03', 'Fafe', null),
  ('0308', '03', 'Guimarães', null),
  ('0309', '03', 'Póvoa de Lanhoso', null),
  ('0310', '03', 'Terras de Bouro', null),
  ('0311', '03', 'Vieira do Minho', null),
  ('0312', '03', 'Vila Nova de Famalicão', null),
  ('0313', '03', 'Vila Verde', null),
  ('0314', '03', 'Vizela', null),
  ('0401', '04', 'Alfândega da Fé', null),
  ('0402', '04', 'Bragança', null),
  ('0403', '04', 'Carrazeda de Ansiães', null),
  ('0404', '04', 'Freixo de Espada à Cinta', null),
  ('0405', '04', 'Macedo de Cavaleiros', null),
  ('0406', '04', 'Miranda do Douro', null),
  ('0407', '04', 'Mirandela', null),
  ('0408', '04', 'Mogadouro', null),
  ('0409', '04', 'Torre de Moncorvo', null),
  ('0410', '04', 'Vila Flor', null),
  ('0411', '04', 'Vimioso', null),
  ('0412', '04', 'Vinhais', null),
  ('0501', '05', 'Belmonte', null),
  ('0502', '05', 'Castelo Branco', null),
  ('0503', '05', 'Covilhã', null),
  ('0504', '05', 'Fundão', null),
  ('0505', '05', 'Idanha-a-Nova', null),
  ('0506', '05', 'Oleiros', null),
  ('0507', '05', 'Penamacor', null),
  ('0508', '05', 'Proença-a-Nova', null),
  ('0509', '05', 'Sertã', null),
  ('0510', '05', 'Vila de Rei', null),
  ('0511', '05', 'Vila Velha de Ródão', null),
  ('0601', '06', 'Arganil', null),
  ('0602', '06', 'Cantanhede', null),
  ('0603', '06', 'Coimbra', null),
  ('0604', '06', 'Condeixa-a-Nova', null),
  ('0605', '06', 'Figueira da Foz', null),
  ('0606', '06', 'Góis', null),
  ('0607', '06', 'Lousã', null),
  ('0608', '06', 'Mira', null),
  ('0609', '06', 'Miranda do Corvo', null),
  ('0610', '06', 'Montemor-o-Velho', null),
  ('0611', '06', 'Oliveira do Hospital', null),
  ('0612', '06', 'Pampilhosa da Serra', null),
  ('0613', '06', 'Penacova', null),
  ('0614', '06', 'Penela', null),
  ('0615', '06', 'Soure', null),
  ('0616', '06', 'Tábua', null),
  ('0617', '06', 'Vila Nova de Poiares', null),
  ('0701', '07', 'Alandroal', null),
  ('0702', '07', 'Arraiolos', null),
  ('0703', '07', 'Borba', null),
  ('0704', '07', 'Estremoz', null),
  ('0705', '07', 'Évora', null),
  ('0706', '07', 'Montemor-o-Novo', null),
  ('0707', '07', 'Mora', null),
  ('0708', '07', 'Mourão', null),
  ('0709', '07', 'Portel', null),
  ('0710', '07', 'Redondo', null),
  ('0711', '07', 'Reguengos de Monsaraz', null),
  ('0712', '07', 'Vendas Novas', null),
  ('0713', '07', 'Viana do Alentejo', null),
  ('0714', '07', 'Vila Viçosa', null),
  ('0801', '08', 'Albufeira', null),
  ('0802', '08', 'Alcoutim', null),
  ('0803', '08', 'Aljezur', null),
  ('0804', '08', 'Castro Marim', null),
  ('0805', '08', 'Faro', null),
  ('0806', '08', 'Lagoa', null),
  ('0807', '08', 'Lagos', null),
  ('0808', '08', 'Loulé', null),
  ('0809', '08', 'Monchique', null),
  ('0810', '08', 'Olhão', null),
  ('0811', '08', 'Portimão', null),
  ('0812', '08', 'São Brás de Alportel', null),
  ('0813', '08', 'Silves', null),
  ('0814', '08', 'Tavira', null),
  ('0815', '08', 'Vila do Bispo', null),
  ('0816', '08', 'Vila Real de Santo António', null),
  ('0901', '09', 'Aguiar da Beira', null),
  ('0902', '09', 'Almeida', null),
  ('0903', '09', 'Celorico da Beira', null),
  ('0904', '09', 'Figueira de Castelo Rodrigo', null),
  ('0905', '09', 'Fornos de Algodres', null),
  ('0906', '09', 'Gouveia', null),
  ('0907', '09', 'Guarda', null),
  ('0908', '09', 'Manteigas', null),
  ('0909', '09', 'Mêda', null),
  ('0910', '09', 'Pinhel', null),
  ('0911', '09', 'Sabugal', null),
  ('0912', '09', 'Seia', null),
  ('0913', '09', 'Trancoso', null),
  ('0914', '09', 'Vila Nova de Foz Côa', null),
  ('1001', '10', 'Alcobaça', null),
  ('1002', '10', 'Alvaiázere', null),
  ('1003', '10', 'Ansião', null),
  ('1004', '10', 'Batalha', null),
  ('1005', '10', 'Bombarral', null),
  ('1006', '10', 'Caldas da Rainha', null),
  ('1007', '10', 'Castanheira de Pêra', null),
  ('1008', '10', 'Figueiró dos Vinhos', null),
  ('1009', '10', 'Leiria', null),
  ('1010', '10', 'Marinha Grande', null),
  ('1011', '10', 'Nazaré', null),
  ('1012', '10', 'Óbidos', null),
  ('1013', '10', 'Pedrógão Grande', null),
  ('1014', '10', 'Peniche', null),
  ('1015', '10', 'Pombal', null),
  ('1016', '10', 'Porto de Mós', null),
  ('1101', '11', 'Alenquer', null),
  ('1102', '11', 'Arruda dos Vinhos', null),
  ('1103', '11', 'Azambuja', null),
  ('1104', '11', 'Cadaval', null),
  ('1105', '11', 'Cascais', null),
  ('1106', '11', 'Lisboa', null),
  ('1107', '11', 'Loures', null),
  ('1108', '11', 'Lourinhã', null),
  ('1109', '11', 'Mafra', null),
  ('1110', '11', 'Oeiras', null),
  ('1111', '11', 'Sintra', null),
  ('1112', '11', 'Sobral de Monte Agraço', null),
  ('1113', '11', 'Torres Vedras', null),
  ('1114', '11', 'Vila Franca de Xira', null),
  ('1115', '11', 'Amadora', null),
  ('1116', '11', 'Odivelas', null),
  ('1201', '12', 'Alter do Chão', null),
  ('1202', '12', 'Arronches', null),
  ('1203', '12', 'Avis', null),
  ('1204', '12', 'Campo Maior', null),
  ('1205', '12', 'Castelo de Vide', null),
  ('1206', '12', 'Crato', null),
  ('1207', '12', 'Elvas', null),
  ('1208', '12', 'Fronteira', null),
  ('1209', '12', 'Gavião', null),
  ('1210', '12', 'Marvão', null),
  ('1211', '12', 'Monforte', null),
  ('1212', '12', 'Nisa', null),
  ('1213', '12', 'Ponte de Sor', null),
  ('1214', '12', 'Portalegre', null),
  ('1215', '12', 'Sousel', null),
  ('1301', '13', 'Amarante', null),
  ('1302', '13', 'Baião', null),
  ('1303', '13', 'Felgueiras', null),
  ('1304', '13', 'Gondomar', null),
  ('1305', '13', 'Lousada', null),
  ('1306', '13', 'Maia', null),
  ('1307', '13', 'Marco de Canaveses', null),
  ('1308', '13', 'Matosinhos', null),
  ('1309', '13', 'Paços de Ferreira', null),
  ('1310', '13', 'Paredes', null),
  ('1311', '13', 'Penafiel', null),
  ('1312', '13', 'Porto', null),
  ('1313', '13', 'Póvoa de Varzim', null),
  ('1314', '13', 'Santo Tirso', null),
  ('1315', '13', 'Valongo', null),
  ('1316', '13', 'Vila do Conde', null),
  ('1317', '13', 'Vila Nova de Gaia', null),
  ('1318', '13', 'Trofa', null),
  ('1401', '14', 'Abrantes', null),
  ('1402', '14', 'Alcanena', null),
  ('1403', '14', 'Almeirim', null),
  ('1404', '14', 'Alpiarça', null),
  ('1405', '14', 'Benavente', null),
  ('1406', '14', 'Cartaxo', null),
  ('1407', '14', 'Chamusca', null),
  ('1408', '14', 'Constância', null),
  ('1409', '14', 'Coruche', null),
  ('1410', '14', 'Entroncamento', null),
  ('1411', '14', 'Ferreira do Zêzere', null),
  ('1412', '14', 'Golegã', null),
  ('1413', '14', 'Mação', null),
  ('1414', '14', 'Rio Maior', null),
  ('1415', '14', 'Salvaterra de Magos', null),
  ('1416', '14', 'Santarém', null),
  ('1417', '14', 'Sardoal', null),
  ('1418', '14', 'Tomar', null),
  ('1419', '14', 'Torres Novas', null),
  ('1420', '14', 'Vila Nova da Barquinha', null),
  ('1421', '14', 'Ourém', null),
  ('1501', '15', 'Alcácer do Sal', null),
  ('1502', '15', 'Alcochete', null),
  ('1503', '15', 'Almada', null),
  ('1504', '15', 'Barreiro', null),
  ('1505', '15', 'Grândola', null),
  ('1506', '15', 'Moita', null),
  ('1507', '15', 'Montijo', null),
  ('1508', '15', 'Palmela', null),
  ('1509', '15', 'Santiago do Cacém', null),
  ('1510', '15', 'Seixal', null),
  ('1511', '15', 'Sesimbra', null),
  ('1512', '15', 'Setúbal', null),
  ('1513', '15', 'Sines', null),
  ('1601', '16', 'Arcos de Valdevez', null),
  ('1602', '16', 'Caminha', null),
  ('1603', '16', 'Melgaço', null),
  ('1604', '16', 'Monção', null),
  ('1605', '16', 'Paredes de Coura', null),
  ('1606', '16', 'Ponte da Barca', null),
  ('1607', '16', 'Ponte de Lima', null),
  ('1608', '16', 'Valença', null),
  ('1609', '16', 'Viana do Castelo', null),
  ('1610', '16', 'Vila Nova de Cerveira', null),
  ('1701', '17', 'Alijó', null),
  ('1702', '17', 'Boticas', null),
  ('1703', '17', 'Chaves', null),
  ('1704', '17', 'Mesão Frio', null),
  ('1705', '17', 'Mondim de Basto', null),
  ('1706', '17', 'Montalegre', null),
  ('1707', '17', 'Murça', null),
  ('1708', '17', 'Peso da Régua', null),
  ('1709', '17', 'Ribeira de Pena', null),
  ('1710', '17', 'Sabrosa', null),
  ('1711', '17', 'Santa Marta de Penaguião', null),
  ('1712', '17', 'Valpaços', null),
  ('1713', '17', 'Vila Pouca de Aguiar', null),
  ('1714', '17', 'Vila Real', null),
  ('1801', '18', 'Armamar', null),
  ('1802', '18', 'Carregal do Sal', null),
  ('1803', '18', 'Castro Daire', null),
  ('1804', '18', 'Cinfães', null),
  ('1805', '18', 'Lamego', null),
  ('1806', '18', 'Mangualde', null),
  ('1807', '18', 'Moimenta da Beira', null),
  ('1808', '18', 'Mortágua', null),
  ('1809', '18', 'Nelas', null),
  ('1810', '18', 'Oliveira de Frades', null),
  ('1811', '18', 'Penalva do Castelo', null),
  ('1812', '18', 'Penedono', null),
  ('1813', '18', 'Resende', null),
  ('1814', '18', 'Santa Comba Dão', null),
  ('1815', '18', 'São João da Pesqueira', null),
  ('1816', '18', 'São Pedro do Sul', null),
  ('1817', '18', 'Sátão', null),
  ('1818', '18', 'Sernancelhe', null),
  ('1819', '18', 'Tabuaço', null),
  ('1820', '18', 'Tarouca', null),
  ('1821', '18', 'Tondela', null),
  ('1822', '18', 'Vila Nova de Paiva', null),
  ('1823', '18', 'Viseu', null),
  ('1824', '18', 'Vouzela', null),
  ('3101', '30', 'Calheta', 'Ilha da Madeira'),
  ('3102', '30', 'Câmara de Lobos', 'Ilha da Madeira'),
  ('3103', '30', 'Funchal', 'Ilha da Madeira'),
  ('3104', '30', 'Machico', 'Ilha da Madeira'),
  ('3105', '30', 'Ponta do Sol', 'Ilha da Madeira'),
  ('3106', '30', 'Porto Moniz', 'Ilha da Madeira'),
  ('3107', '30', 'Ribeira Brava', 'Ilha da Madeira'),
  ('3108', '30', 'Santa Cruz', 'Ilha da Madeira'),
  ('3109', '30', 'Santana', 'Ilha da Madeira'),
  ('3110', '30', 'São Vicente', 'Ilha da Madeira'),
  ('3201', '30', 'Porto Santo', 'Ilha de Porto Santo'),
  ('4101', '20', 'Vila do Porto', 'Ilha de Santa Maria'),
  ('4201', '20', 'Lagoa', 'Ilha de São Miguel'),
  ('4202', '20', 'Nordeste', 'Ilha de São Miguel'),
  ('4203', '20', 'Ponta Delgada', 'Ilha de São Miguel'),
  ('4204', '20', 'Povoação', 'Ilha de São Miguel'),
  ('4205', '20', 'Ribeira Grande', 'Ilha de São Miguel'),
  ('4206', '20', 'Vila Franca do Campo', 'Ilha de São Miguel'),
  ('4301', '20', 'Angra do Heroísmo', 'Ilha Terceira'),
  ('4302', '20', 'Praia da Vitória', 'Ilha Terceira'),
  ('4401', '20', 'Santa Cruz da Graciosa', 'Ilha da Graciosa'),
  ('4501', '20', 'Calheta de São Jorge', 'Ilha de São Jorge'),
  ('4502', '20', 'Velas', 'Ilha de São Jorge'),
  ('4601', '20', 'Lajes do Pico', 'Ilha do Pico'),
  ('4602', '20', 'Madalena', 'Ilha do Pico'),
  ('4603', '20', 'São Roque do Pico', 'Ilha do Pico'),
  ('4701', '20', 'Horta', 'Ilha do Faial'),
  ('4801', '20', 'Lajes das Flores', 'Ilha das Flores'),
  ('4802', '20', 'Santa Cruz das Flores', 'Ilha das Flores'),
  ('4901', '20', 'Corvo', 'Ilha do Corvo');
-- ---------------------------------------------------------------------------
-- As listas
-- ---------------------------------------------------------------------------
insert into public.catalog_lists (key, area, name_pt, description_pt, kind, owner_role, extra_fields, allow_synonyms, allow_suggestions, parent_list_key, used_by, sum_rule, sort_order) values
  -- Comuns
  ('districts', 'comuns', 'Distritos', 'Os 18 distritos e as 2 regiões autónomas (CAOP, DGT).', 'imported', 'superadmin', '[]', false, false, null,
   array['profiles.district', 'professionals.district', 'builders.district', 'families.district', 'projects.district', 'quote_requests.district'], null, 1),
  ('municipalities', 'comuns', 'Concelhos', 'Os 308 concelhos (CAOP, DGT), agrupados por distrito.', 'imported', 'superadmin', '[]', false, false, 'districts',
   array['professionals.municipality', 'builders.municipality', 'families.municipality', 'projects.municipality', 'portfolio_works.municipality', 'external_projects.municipality'], null, 2),
  ('ui_languages', 'comuns', 'Línguas da interface', 'Línguas em que a interface pode aparecer. O português de Portugal não se desativa.', 'editable', 'superadmin',
   '[{"key":"native_name","type":"text","label":"Nome na própria língua","required":true}]', false, false, null, array['profiles.locale'], null, 3),
  ('document_types', 'comuns', 'Tipos de documento', 'Documentos enviados no registo e na verificação de contas.', 'editable', 'superadmin',
   '[{"key":"account_types","type":"enum_multi","label":"Pedido no registo de","options":["client","family","professional","builder","inspector"]}]', false, false, null,
   array['account_documents.doc_type', 'professional_documents.type', 'builder_documents.type'], null, 4),
  ('account_reject_reasons', 'comuns', 'Motivos de rejeição de conta', 'Motivos para recusar um pedido de conta (Novas contas).', 'editable', 'superadmin', '[]', false, false, null,
   array['account_requests.reject_reason_key'], null, 5),
  ('report_reasons', 'comuns', 'Motivos de denúncia', 'Motivos do botão "Denunciar" em ofertas e perfis.', 'editable', 'superadmin', '[]', false, false, null, '{}', null, 6),
  ('banned_terms', 'comuns', 'Palavras proibidas', 'Termos que mandam uma oferta para revisão (pedidos de dinheiro ou documentos, discriminação). Um nome por língua; variantes nos sinónimos.', 'editable', 'superadmin', '[]', true, false, null, '{}', null, 7),
  -- Construir
  ('typologies', 'construir', 'Tipologias', 'Tipologias da casa no pedido de orçamento.', 'editable', 'build_admin', '[]', false, false, null, array['quote_requests.typology'], null, 10),
  ('build_solutions', 'construir', 'Gamas de construção', 'Soluções construtivas com preço de referência por m², prazo e desempenho energético (simulador e filtros).', 'rules', 'build_admin',
   '[{"key":"price_m2_cents","type":"cents","label":"Preço de referência por m²","required":true,"min":1},{"key":"months","type":"integer","label":"Prazo (meses)","required":true,"min":1},{"key":"energy_class","type":"text","label":"Classe energética","required":true},{"key":"kwh_m2_year","type":"integer","label":"Consumo (kWh/m²·ano)","required":true,"min":0}]',
   false, false, null, array['portfolio_works.solution', 'eco_offers.solution', 'quote_requests.solution', 'builders.solutions'], null, 11),
  ('finishes', 'construir', 'Acabamentos', 'Nível de acabamentos do simulador e o multiplicador do preço.', 'rules', 'build_admin',
   '[{"key":"factor","type":"number","label":"Multiplicador","required":true,"min":0.1,"max":5}]', false, false, null, '{}', null, 12),
  ('budget_ranges', 'construir', 'Escalões de orçamento', 'Escalões do orçamento total no pedido de orçamento (o pedido guarda os valores).', 'rules', 'build_admin',
   '[{"key":"min_cents","type":"cents","label":"Mínimo","required":true,"min":1},{"key":"max_cents","type":"cents","label":"Máximo","required":true,"min":1}]', false, false, null, '{}', null, 13),
  ('quote_chapters', 'construir', 'Capítulos do caderno de encargos', 'Capítulos do orçamento normalizado e do plano de custos da obra.', 'editable', 'build_admin',
   '[{"key":"share","type":"number","label":"Peso típico (0 a 1)","required":true,"min":0,"max":1}]', false, false, null,
   array['quote_lines.chapter_key', 'cost_plan_lines.chapter_key', 'expenses.chapter_key', 'time_entries.chapter_key', 'change_orders.chapter_key', 'site_works.labour_chapter_key'], null, 14),
  ('cg_stages', 'construir', 'Etapas da Casa Garantida', 'Etapas de pagamento da Casa Garantida. A soma das % das etapas ativas tem de dar 100 %. Cada obra guarda as % do seu contrato.', 'rules', 'build_admin',
   '[{"key":"percent","type":"integer","label":"% do pagamento","required":true,"min":0,"max":100}]', false, false, null, array['project_stages.name_key'], '{"field":"percent","total":100}', 15),
  ('cg_inspection_points', 'construir', 'Pontos da vistoria', 'Pontos que a fiscal confirma em cada etapa. Cada vistoria guarda os pontos do momento em que foi pedida.', 'rules', 'build_admin',
   '[]', false, false, 'cg_stages', array['inspections.checklist_keys'], null, 16),
  ('builder_review_criteria', 'construir', 'Critérios de avaliação do construtor', 'Critérios (1 a 5 estrelas) da avaliação da família. Cada avaliação guarda os critérios usados.', 'rules', 'build_admin',
   '[]', false, false, null, array['builder_reviews.scores'], null, 17),
  -- Serviços
  ('service_categories', 'servicos', 'Categorias de serviço', 'Profissões da área Serviços.', 'editable', 'services_admin',
   '[{"key":"icon","type":"enum","label":"Ícone","required":true,"options":["plumber","electrician","carpenter","painter","mason","locksmith","hvac","glazier","drains","cleaning","gardening","handyman"]}]',
   false, false, null, array['professionals.category_key', 'service_quote_requests.category_key', 'maintenance_items.category_key'], null, 20),
  ('service_catalog', 'servicos', 'Serviços (subcategorias)', 'Serviços de cada categoria com preço de referência. As reservas guardam o preço do momento.', 'rules', 'services_admin',
   '[{"key":"ref_price_cents","type":"cents","label":"Preço de referência","required":true,"min":1}]', false, false, 'service_categories',
   array['service_offers.service_key', 'bookings.service_key'], null, 21),
  ('room_problems', 'servicos', 'Problemas por divisão', 'Problemas que o cliente escolhe ao tocar numa divisão da casa.', 'editable', 'services_admin',
   '[{"key":"room","type":"enum","label":"Divisão","required":true,"options":["roof","bedroom","bathroom","living","entrance","kitchen","garden"]},{"key":"category","type":"ref","list":"service_categories","label":"Categoria","required":true}]',
   false, false, null, '{}', null, 22),
  ('urgency_types', 'servicos', 'Tipos de urgência', 'Urgências (SOS) com a categoria que responde e três dicas para o cliente.', 'editable', 'services_admin',
   '[{"key":"category","type":"ref","list":"service_categories","label":"Categoria","required":true},{"key":"tip1","type":"text_i18n","label":"Dica 1","required":true},{"key":"tip2","type":"text_i18n","label":"Dica 2","required":true},{"key":"tip3","type":"text_i18n","label":"Dica 3","required":true}]',
   false, false, null, array['bookings.urgency_key'], null, 23),
  ('service_review_criteria', 'servicos', 'Critérios de avaliação', 'Critérios (1 a 5 estrelas) da avaliação do cliente. Cada avaliação guarda os critérios usados.', 'rules', 'services_admin',
   '[]', false, false, null, array['service_reviews.scores'], null, 24),
  -- Gestão de obra
  ('cost_categories', 'gestao_obra', 'Categorias de custo', 'Tipo de cada despesa da obra.', 'editable', 'build_admin', '[]', false, false, null, array['expenses.kind'], null, 30),
  ('units', 'gestao_obra', 'Unidades de medida', 'Unidades para quantidades de materiais e trabalhos.', 'editable', 'build_admin',
   '[{"key":"symbol","type":"text","label":"Símbolo","required":true}]', false, false, null, '{}', null, 31),
  ('diary_entry_types', 'gestao_obra', 'Tipos de registo do diário', 'Tipos de registo do diário de obra.', 'editable', 'build_admin', '[]', false, false, null, '{}', null, 32),
  -- Trabalho
  ('trades', 'trabalho', 'Ofícios', 'Ofícios da construção (perfis e ofertas). Os sinónimos ajudam a procurar; os utilizadores podem sugerir ofícios novos.', 'editable', 'build_admin', '[]', true, true, null, '{}', null, 40),
  ('job_includes', 'trabalho', 'O que a oferta inclui', 'Benefícios que uma oferta de emprego pode incluir.', 'editable', 'build_admin', '[]', false, false, null, '{}', null, 41),
  ('job_requirements', 'trabalho', 'Requisitos', 'Requisitos que uma oferta pode pedir (nunca discriminatórios).', 'editable', 'build_admin', '[]', false, false, null, '{}', null, 42);

-- ---------------------------------------------------------------------------
-- Os itens, com os valores atuais (mesmas chaves; textos que estavam em packages/i18n)
-- ---------------------------------------------------------------------------
insert into public.catalog_items (list_key, key, labels, extra, sort_order, synonyms) values
  ('ui_languages', 'pt-PT', '{"pt-PT":"Português (Portugal)","en":"Portuguese (Portugal)"}'::jsonb, '{"native_name":"Português"}'::jsonb, 1, '{}'),
  ('ui_languages', 'en', '{"pt-PT":"Inglês","en":"English"}'::jsonb, '{"native_name":"English"}'::jsonb, 2, '{}'),
  ('ui_languages', 'es', '{"pt-PT":"Espanhol","en":"Spanish"}'::jsonb, '{"native_name":"Español"}'::jsonb, 3, '{}'),
  ('ui_languages', 'fr', '{"pt-PT":"Francês","en":"French"}'::jsonb, '{"native_name":"Français"}'::jsonb, 4, '{}'),
  ('ui_languages', 'ro', '{"pt-PT":"Romeno","en":"Romanian"}'::jsonb, '{"native_name":"Română"}'::jsonb, 5, '{}'),
  ('ui_languages', 'uk', '{"pt-PT":"Ucraniano","en":"Ukrainian"}'::jsonb, '{"native_name":"Українська"}'::jsonb, 6, '{}'),
  ('ui_languages', 'hi', '{"pt-PT":"Hindi","en":"Hindi"}'::jsonb, '{"native_name":"हिन्दी"}'::jsonb, 7, '{}'),
  ('ui_languages', 'ne', '{"pt-PT":"Nepalês","en":"Nepali"}'::jsonb, '{"native_name":"नेपाली"}'::jsonb, 8, '{}'),
  ('ui_languages', 'bn', '{"pt-PT":"Bengali","en":"Bengali"}'::jsonb, '{"native_name":"বাংলা"}'::jsonb, 9, '{}'),
  ('ui_languages', 'pt-BR', '{"pt-PT":"Português (Brasil)","en":"Portuguese (Brazil)"}'::jsonb, '{"native_name":"Português (Brasil)"}'::jsonb, 10, '{}'),
  ('document_types', 'impic_licence', '{"pt-PT":"Certidão do alvará IMPIC","en":"IMPIC licence certificate"}'::jsonb, '{"account_types":["builder"]}'::jsonb, 1, '{}'),
  ('document_types', 'id_document', '{"pt-PT":"Documento de identificação","en":"Identity document"}'::jsonb, '{"account_types":["professional"]}'::jsonb, 2, '{}'),
  ('document_types', 'liability_insurance', '{"pt-PT":"Seguro de responsabilidade civil","en":"Liability insurance"}'::jsonb, '{"account_types":["professional","builder"]}'::jsonb, 3, '{}'),
  ('document_types', 'professional_card', '{"pt-PT":"Cédula profissional","en":"Professional licence card"}'::jsonb, '{"account_types":["inspector"]}'::jsonb, 4, '{}'),
  ('document_types', 'professional_liability_insurance', '{"pt-PT":"Seguro de responsabilidade civil profissional","en":"Professional liability insurance"}'::jsonb, '{"account_types":["inspector"]}'::jsonb, 5, '{}'),
  ('document_types', 'tax_activity', '{"pt-PT":"Declaração de início de atividade","en":"Proof of self-employment registration"}'::jsonb, '{"account_types":[]}'::jsonb, 6, '{}'),
  ('document_types', 'certification', '{"pt-PT":"Certificação profissional","en":"Professional certification"}'::jsonb, '{"account_types":[]}'::jsonb, 7, '{}'),
  ('document_types', 'other', '{"pt-PT":"Outro documento","en":"Other document"}'::jsonb, '{"account_types":[]}'::jsonb, 8, '{}'),
  ('account_reject_reasons', 'invalid_documents', '{"pt-PT":"Documentos inválidos ou ilegíveis","en":"Invalid or unreadable documents"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('account_reject_reasons', 'licence_invalid', '{"pt-PT":"Alvará inexistente ou caducado","en":"Licence missing or expired"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('account_reject_reasons', 'no_tax_activity', '{"pt-PT":"Sem atividade aberta nas Finanças","en":"No registered self-employed activity"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('account_reject_reasons', 'no_insurance', '{"pt-PT":"Sem seguro de responsabilidade civil","en":"No liability insurance"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('account_reject_reasons', 'builder_link', '{"pt-PT":"Ligação a um construtor da plataforma","en":"Linked to a builder on the platform"}'::jsonb, '{}'::jsonb, 5, '{}'),
  ('report_reasons', 'asks_money', '{"pt-PT":"Pede dinheiro","en":"Asks for money"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('report_reasons', 'asks_documents', '{"pt-PT":"Pede documentos pessoais","en":"Asks for personal documents"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('report_reasons', 'salary_mismatch', '{"pt-PT":"Salário diferente do anunciado","en":"Salary different from the advertised one"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('report_reasons', 'no_contract', '{"pt-PT":"Sem contrato","en":"No contract"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('report_reasons', 'other', '{"pt-PT":"Outro","en":"Other"}'::jsonb, '{}'::jsonb, 5, '{}'),
  ('banned_terms', 'registration_fee', '{"pt-PT":"taxa de inscrição","en":"registration fee"}'::jsonb, '{}'::jsonb, 1, array['taxa de candidatura', 'pagar para trabalhar', 'pagamento adiantado', 'caução']),
  ('banned_terms', 'passport', '{"pt-PT":"passaporte","en":"passport"}'::jsonb, '{}'::jsonb, 2, array['entregar o passaporte']),
  ('banned_terms', 'residence_card', '{"pt-PT":"cartão de residência","en":"residence card"}'::jsonb, '{}'::jsonb, 3, array['título de residência', 'autorização de residência']),
  ('banned_terms', 'nationality', '{"pt-PT":"nacionalidade","en":"nationality"}'::jsonb, '{}'::jsonb, 4, array['só portugueses', 'apenas portugueses']),
  ('banned_terms', 'age_limit', '{"pt-PT":"idade máxima","en":"maximum age"}'::jsonb, '{}'::jsonb, 5, array['idade mínima', 'até 35 anos']),
  ('banned_terms', 'gender', '{"pt-PT":"só homens","en":"men only"}'::jsonb, '{}'::jsonb, 6, array['apenas homens', 'só mulheres', 'apenas mulheres']),
  ('banned_terms', 'marital_status', '{"pt-PT":"estado civil","en":"marital status"}'::jsonb, '{}'::jsonb, 7, '{}'),
  ('banned_terms', 'religion', '{"pt-PT":"religião","en":"religion"}'::jsonb, '{}'::jsonb, 8, '{}'),
  ('banned_terms', 'photo', '{"pt-PT":"fotografia","en":"photo"}'::jsonb, '{}'::jsonb, 9, array['foto de rosto']),
  ('typologies', 'annex_t0', '{"pt-PT":"Anexo T0","en":"Studio annex"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('typologies', 't1', '{"pt-PT":"T1","en":"1-bedroom"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('typologies', 't2', '{"pt-PT":"T2","en":"2-bedroom"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('typologies', 't3', '{"pt-PT":"T3","en":"3-bedroom"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('typologies', 't4', '{"pt-PT":"T4","en":"4-bedroom"}'::jsonb, '{}'::jsonb, 5, '{}'),
  ('build_solutions', 'wood', '{"pt-PT":"Madeira","en":"Timber"}'::jsonb, '{"price_m2_cents":82000,"months":4,"energy_class":"A+","kwh_m2_year":25}'::jsonb, 1, '{}'),
  ('build_solutions', 'lsf', '{"pt-PT":"LSF","en":"LSF"}'::jsonb, '{"price_m2_cents":100000,"months":5,"energy_class":"A+","kwh_m2_year":25}'::jsonb, 2, '{}'),
  ('build_solutions', 'modular', '{"pt-PT":"Modular betão","en":"Modular concrete"}'::jsonb, '{"price_m2_cents":122000,"months":5,"energy_class":"A","kwh_m2_year":40}'::jsonb, 3, '{}'),
  ('build_solutions', 'traditional', '{"pt-PT":"Tradicional","en":"Traditional"}'::jsonb, '{"price_m2_cents":115000,"months":12,"energy_class":"A","kwh_m2_year":40}'::jsonb, 4, '{}'),
  ('build_solutions', 'passive', '{"pt-PT":"Passiva","en":"Passive house"}'::jsonb, '{"price_m2_cents":138000,"months":9,"energy_class":"A+","kwh_m2_year":15}'::jsonb, 5, '{}'),
  ('finishes', 'basic', '{"pt-PT":"Básico","en":"Basic"}'::jsonb, '{"factor":0.9}'::jsonb, 1, '{}'),
  ('finishes', 'medium', '{"pt-PT":"Médio","en":"Standard"}'::jsonb, '{"factor":1}'::jsonb, 2, '{}'),
  ('finishes', 'superior', '{"pt-PT":"Superior","en":"Premium"}'::jsonb, '{"factor":1.2}'::jsonb, 3, '{}'),
  ('budget_ranges', 'b40_80', '{"pt-PT":"40 000 a 80 000 €","en":"€40,000 to €80,000"}'::jsonb, '{"min_cents":4000000,"max_cents":8000000}'::jsonb, 1, '{}'),
  ('budget_ranges', 'b100_130', '{"pt-PT":"100 000 a 130 000 €","en":"€100,000 to €130,000"}'::jsonb, '{"min_cents":10000000,"max_cents":13000000}'::jsonb, 2, '{}'),
  ('budget_ranges', 'b130_170', '{"pt-PT":"130 000 a 170 000 €","en":"€130,000 to €170,000"}'::jsonb, '{"min_cents":13000000,"max_cents":17000000}'::jsonb, 3, '{}'),
  ('quote_chapters', 'design', '{"pt-PT":"Projetos e especialidades","en":"Architecture and engineering design"}'::jsonb, '{"share":0.05}'::jsonb, 1, '{}'),
  ('quote_chapters', 'licensing', '{"pt-PT":"Licenciamento e taxas","en":"Permits and fees"}'::jsonb, '{"share":0.02}'::jsonb, 2, '{}'),
  ('quote_chapters', 'site_safety', '{"pt-PT":"Estaleiro e segurança","en":"Site setup and safety"}'::jsonb, '{"share":0.02}'::jsonb, 3, '{}'),
  ('quote_chapters', 'earthworks', '{"pt-PT":"Movimento de terras","en":"Earthworks"}'::jsonb, '{"share":0.03}'::jsonb, 4, '{}'),
  ('quote_chapters', 'foundations', '{"pt-PT":"Fundações","en":"Foundations"}'::jsonb, '{"share":0.08}'::jsonb, 5, '{}'),
  ('quote_chapters', 'structure', '{"pt-PT":"Estrutura","en":"Structure"}'::jsonb, '{"share":0.17}'::jsonb, 6, '{}'),
  ('quote_chapters', 'roof', '{"pt-PT":"Cobertura","en":"Roof"}'::jsonb, '{"share":0.07}'::jsonb, 7, '{}'),
  ('quote_chapters', 'exterior_walls', '{"pt-PT":"Paredes exteriores e isolamento","en":"External walls and insulation"}'::jsonb, '{"share":0.09}'::jsonb, 8, '{}'),
  ('quote_chapters', 'interior_walls', '{"pt-PT":"Paredes interiores","en":"Internal walls"}'::jsonb, '{"share":0.04}'::jsonb, 9, '{}'),
  ('quote_chapters', 'transport', '{"pt-PT":"Transporte e montagem","en":"Transport and assembly"}'::jsonb, '{"share":0.03}'::jsonb, 10, '{}'),
  ('quote_chapters', 'windows', '{"pt-PT":"Caixilharia e vidros","en":"Windows and glazing"}'::jsonb, '{"share":0.07}'::jsonb, 11, '{}'),
  ('quote_chapters', 'electrical', '{"pt-PT":"Instalações elétricas","en":"Electrical installation"}'::jsonb, '{"share":0.05}'::jsonb, 12, '{}'),
  ('quote_chapters', 'plumbing_gas', '{"pt-PT":"Águas, esgotos e gás","en":"Water, drainage and gas"}'::jsonb, '{"share":0.04}'::jsonb, 13, '{}'),
  ('quote_chapters', 'heating_heat_pump', '{"pt-PT":"Climatização e bomba de calor","en":"Heating, cooling and heat pump"}'::jsonb, '{"share":0.05}'::jsonb, 14, '{}'),
  ('quote_chapters', 'renewables', '{"pt-PT":"Renováveis","en":"Renewables"}'::jsonb, '{"share":0.03}'::jsonb, 15, '{}'),
  ('quote_chapters', 'finishes', '{"pt-PT":"Revestimentos e pinturas","en":"Finishes and painting"}'::jsonb, '{"share":0.06}'::jsonb, 16, '{}'),
  ('quote_chapters', 'kitchen_bathrooms', '{"pt-PT":"Cozinha e casas de banho","en":"Kitchen and bathrooms"}'::jsonb, '{"share":0.05}'::jsonb, 17, '{}'),
  ('quote_chapters', 'landscaping', '{"pt-PT":"Arranjos exteriores","en":"Landscaping"}'::jsonb, '{"share":0.02}'::jsonb, 18, '{}'),
  ('quote_chapters', 'utility_connections', '{"pt-PT":"Ligações às redes","en":"Utility connections"}'::jsonb, '{"share":0.01}'::jsonb, 19, '{}'),
  ('quote_chapters', 'certification', '{"pt-PT":"Certificação e licença de utilização","en":"Certification and occupancy permit"}'::jsonb, '{"share":0.02}'::jsonb, 20, '{}'),
  ('cg_stages', 'award_site', '{"pt-PT":"Adjudicação e estaleiro","en":"Contract and site setup"}'::jsonb, '{"percent":10}'::jsonb, 1, '{}'),
  ('cg_stages', 'foundations', '{"pt-PT":"Fundações","en":"Foundations"}'::jsonb, '{"percent":15}'::jsonb, 2, '{}'),
  ('cg_stages', 'structure', '{"pt-PT":"Estrutura","en":"Structure"}'::jsonb, '{"percent":20}'::jsonb, 3, '{}'),
  ('cg_stages', 'roof_envelope', '{"pt-PT":"Cobertura e envolvente","en":"Roof and envelope"}'::jsonb, '{"percent":15}'::jsonb, 4, '{}'),
  ('cg_stages', 'installations', '{"pt-PT":"Instalações","en":"Installations"}'::jsonb, '{"percent":15}'::jsonb, 5, '{}'),
  ('cg_stages', 'finishes', '{"pt-PT":"Acabamentos","en":"Finishes"}'::jsonb, '{"percent":15}'::jsonb, 6, '{}'),
  ('cg_stages', 'completion', '{"pt-PT":"Conclusão","en":"Completion"}'::jsonb, '{"percent":10}'::jsonb, 7, '{}'),
  ('builder_review_criteria', 'quality', '{"pt-PT":"Qualidade","en":"Quality"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('builder_review_criteria', 'schedule', '{"pt-PT":"Prazo","en":"Timeliness"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('builder_review_criteria', 'price', '{"pt-PT":"Preço","en":"Price"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('builder_review_criteria', 'communication', '{"pt-PT":"Comunicação","en":"Communication"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('service_categories', 'plumber', '{"pt-PT":"Canalizador (picheleiro)","en":"Plumber"}'::jsonb, '{"icon":"plumber"}'::jsonb, 1, '{}'),
  ('service_categories', 'electrician', '{"pt-PT":"Eletricista","en":"Electrician"}'::jsonb, '{"icon":"electrician"}'::jsonb, 2, '{}'),
  ('service_categories', 'carpenter', '{"pt-PT":"Carpinteiro","en":"Carpenter"}'::jsonb, '{"icon":"carpenter"}'::jsonb, 3, '{}'),
  ('service_categories', 'painter', '{"pt-PT":"Pintor","en":"Painter"}'::jsonb, '{"icon":"painter"}'::jsonb, 4, '{}'),
  ('service_categories', 'mason', '{"pt-PT":"Pedreiro e obras","en":"Builder and repairs"}'::jsonb, '{"icon":"mason"}'::jsonb, 5, '{}'),
  ('service_categories', 'locksmith', '{"pt-PT":"Serralheiro","en":"Locksmith"}'::jsonb, '{"icon":"locksmith"}'::jsonb, 6, '{}'),
  ('service_categories', 'hvac', '{"pt-PT":"Clima e caldeiras","en":"Heating and cooling"}'::jsonb, '{"icon":"hvac"}'::jsonb, 7, '{}'),
  ('service_categories', 'glazier', '{"pt-PT":"Vidros e estores","en":"Glass and shutters"}'::jsonb, '{"icon":"glazier"}'::jsonb, 8, '{}'),
  ('service_categories', 'drains', '{"pt-PT":"Desentupimentos","en":"Drain unblocking"}'::jsonb, '{"icon":"drains"}'::jsonb, 9, '{}'),
  ('service_categories', 'cleaning', '{"pt-PT":"Limpezas","en":"Cleaning"}'::jsonb, '{"icon":"cleaning"}'::jsonb, 10, '{}'),
  ('service_categories', 'gardening', '{"pt-PT":"Jardinagem","en":"Gardening"}'::jsonb, '{"icon":"gardening"}'::jsonb, 11, '{}'),
  ('service_categories', 'handyman', '{"pt-PT":"Faz-tudo e montagens","en":"Handyman and assembly"}'::jsonb, '{"icon":"handyman"}'::jsonb, 12, '{}'),
  ('room_problems', 'kitchen.dripping_tap', '{"pt-PT":"Torneira a pingar","en":"Dripping tap"}'::jsonb, '{"room":"kitchen","category":"plumber"}'::jsonb, 1, '{}'),
  ('room_problems', 'bedroom.assemble_wardrobe', '{"pt-PT":"Montar roupeiro","en":"Assemble a wardrobe"}'::jsonb, '{"room":"bedroom","category":"carpenter"}'::jsonb, 1, '{}'),
  ('room_problems', 'roof.gutters_clogged', '{"pt-PT":"Caleiras entupidas","en":"Blocked gutters"}'::jsonb, '{"room":"roof","category":"handyman"}'::jsonb, 1, '{}'),
  ('room_problems', 'living.blind_broken', '{"pt-PT":"Estore avariado","en":"Broken blind"}'::jsonb, '{"room":"living","category":"glazier"}'::jsonb, 1, '{}'),
  ('room_problems', 'bathroom.cistern_running', '{"pt-PT":"Autoclismo sempre a correr","en":"Cistern keeps running"}'::jsonb, '{"room":"bathroom","category":"plumber"}'::jsonb, 1, '{}'),
  ('room_problems', 'garden.mow_lawn', '{"pt-PT":"Cortar a relva","en":"Mow the lawn"}'::jsonb, '{"room":"garden","category":"gardening"}'::jsonb, 1, '{}'),
  ('room_problems', 'entrance.door_locked', '{"pt-PT":"Porta trancada","en":"Locked out"}'::jsonb, '{"room":"entrance","category":"locksmith"}'::jsonb, 1, '{}'),
  ('room_problems', 'garden.gate_broken', '{"pt-PT":"Portão avariado","en":"Broken gate"}'::jsonb, '{"room":"garden","category":"locksmith"}'::jsonb, 2, '{}'),
  ('room_problems', 'entrance.change_lock', '{"pt-PT":"Trocar fechadura","en":"Change the lock"}'::jsonb, '{"room":"entrance","category":"locksmith"}'::jsonb, 2, '{}'),
  ('room_problems', 'roof.roof_leak', '{"pt-PT":"Infiltrações no telhado","en":"Roof leaks"}'::jsonb, '{"room":"roof","category":"mason"}'::jsonb, 2, '{}'),
  ('room_problems', 'kitchen.water_heater_wont_light', '{"pt-PT":"Esquentador não acende","en":"Water heater won''t light"}'::jsonb, '{"room":"kitchen","category":"plumber"}'::jsonb, 2, '{}'),
  ('room_problems', 'bathroom.drain_clogged', '{"pt-PT":"Ralo entupido","en":"Blocked drain"}'::jsonb, '{"room":"bathroom","category":"drains"}'::jsonb, 2, '{}'),
  ('room_problems', 'living.assemble_furniture', '{"pt-PT":"Montar móvel","en":"Assemble furniture"}'::jsonb, '{"room":"living","category":"handyman"}'::jsonb, 2, '{}'),
  ('room_problems', 'bedroom.door_wont_close', '{"pt-PT":"Porta não fecha","en":"Door won''t close"}'::jsonb, '{"room":"bedroom","category":"carpenter"}'::jsonb, 2, '{}'),
  ('room_problems', 'garden.install_irrigation', '{"pt-PT":"Instalar rega","en":"Install irrigation"}'::jsonb, '{"room":"garden","category":"gardening"}'::jsonb, 3, '{}'),
  ('room_problems', 'roof.clean_solar_panels', '{"pt-PT":"Limpar painéis solares","en":"Clean solar panels"}'::jsonb, '{"room":"roof","category":"cleaning"}'::jsonb, 3, '{}'),
  ('room_problems', 'bedroom.lamp_not_working', '{"pt-PT":"Candeeiro não acende","en":"Light won''t turn on"}'::jsonb, '{"room":"bedroom","category":"electrician"}'::jsonb, 3, '{}'),
  ('room_problems', 'bathroom.loose_tiles', '{"pt-PT":"Azulejos soltos","en":"Loose tiles"}'::jsonb, '{"room":"bathroom","category":"mason"}'::jsonb, 3, '{}'),
  ('room_problems', 'living.paint_walls', '{"pt-PT":"Pintar paredes","en":"Paint walls"}'::jsonb, '{"room":"living","category":"painter"}'::jsonb, 3, '{}'),
  ('room_problems', 'entrance.doorbell_broken', '{"pt-PT":"Campainha avariada","en":"Broken doorbell"}'::jsonb, '{"room":"entrance","category":"electrician"}'::jsonb, 3, '{}'),
  ('room_problems', 'kitchen.socket_no_power', '{"pt-PT":"Tomada sem corrente","en":"Socket with no power"}'::jsonb, '{"room":"kitchen","category":"electrician"}'::jsonb, 3, '{}'),
  ('room_problems', 'kitchen.sink_clogged', '{"pt-PT":"Lava-loiça entupido","en":"Blocked sink"}'::jsonb, '{"room":"kitchen","category":"drains"}'::jsonb, 4, '{}'),
  ('room_problems', 'living.ac_not_cooling', '{"pt-PT":"Ar condicionado não arrefece","en":"Air conditioning not cooling"}'::jsonb, '{"room":"living","category":"hvac"}'::jsonb, 4, '{}'),
  ('room_problems', 'bathroom.ceiling_damp', '{"pt-PT":"Humidade no teto","en":"Damp on the ceiling"}'::jsonb, '{"room":"bathroom","category":"painter"}'::jsonb, 4, '{}'),
  ('urgency_types', 'water_leak', '{"pt-PT":"Fuga de água","en":"Water leak"}'::jsonb, '{"category":"plumber","tip1":{"pt-PT":"Feche a torneira de segurança, normalmente junto ao contador.","en":"Turn off the main stopcock, usually next to the meter."},"tip2":{"pt-PT":"Desligue o quadro elétrico se a água chegar a tomadas.","en":"Switch off the fuse box if water reaches sockets."},"tip3":{"pt-PT":"Tire fotos para o profissional e para o seguro.","en":"Take photos for the professional and the insurer."}}'::jsonb, 1, '{}'),
  ('urgency_types', 'no_power', '{"pt-PT":"Sem eletricidade","en":"No electricity"}'::jsonb, '{"category":"electrician","tip1":{"pt-PT":"Verifique se o diferencial disparou no quadro.","en":"Check whether the RCD has tripped in the fuse box."},"tip2":{"pt-PT":"Desligue aparelhos e volte a ligar o diferencial.","en":"Unplug appliances and switch the RCD back on."},"tip3":{"pt-PT":"Se cheirar a queimado, não volte a ligar e saia da divisão.","en":"If you smell burning, don''t switch it back on and leave the room."}}'::jsonb, 2, '{}'),
  ('urgency_types', 'blocked_pipe', '{"pt-PT":"Cano entupido","en":"Blocked pipe"}'::jsonb, '{"category":"drains","tip1":{"pt-PT":"Não use mais água nesse ponto.","en":"Stop using water at that point."},"tip2":{"pt-PT":"Evite produtos químicos fortes.","en":"Avoid harsh chemicals."},"tip3":{"pt-PT":"Retire a água acumulada se houver risco de transbordar.","en":"Remove standing water if it might overflow."}}'::jsonb, 3, '{}'),
  ('urgency_types', 'locked_out', '{"pt-PT":"Porta trancada","en":"Locked out"}'::jsonb, '{"category":"locksmith","tip1":{"pt-PT":"Confirme se há outra pessoa com chave.","en":"Check whether someone else has a key."},"tip2":{"pt-PT":"Tenha um documento com a morada à mão.","en":"Have an ID with your address to hand."},"tip3":{"pt-PT":"Não force a fechadura.","en":"Don''t force the lock."}}'::jsonb, 4, '{}'),
  ('urgency_types', 'broken_glass', '{"pt-PT":"Vidro partido","en":"Broken glass"}'::jsonb, '{"category":"glazier","tip1":{"pt-PT":"Afaste crianças e animais.","en":"Keep children and pets away."},"tip2":{"pt-PT":"Use luvas para retirar os vidros soltos.","en":"Wear gloves to remove loose glass."},"tip3":{"pt-PT":"Tape a abertura com cartão e fita.","en":"Cover the opening with cardboard and tape."}}'::jsonb, 5, '{}'),
  ('service_review_criteria', 'punctuality', '{"pt-PT":"Pontualidade","en":"Punctuality"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('service_review_criteria', 'quality', '{"pt-PT":"Qualidade do trabalho","en":"Quality of work"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('service_review_criteria', 'fair_price', '{"pt-PT":"Preço justo","en":"Fair price"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('service_review_criteria', 'cleanliness', '{"pt-PT":"Limpeza","en":"Cleanliness"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('cost_categories', 'material', '{"pt-PT":"Material","en":"Materials"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('cost_categories', 'labour', '{"pt-PT":"Mão de obra","en":"Labour"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('cost_categories', 'subcontract', '{"pt-PT":"Subempreitada","en":"Subcontract"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('cost_categories', 'equipment', '{"pt-PT":"Equipamento","en":"Equipment"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('cost_categories', 'other', '{"pt-PT":"Outro","en":"Other"}'::jsonb, '{}'::jsonb, 5, '{}'),
  ('units', 'un', '{"pt-PT":"Unidade","en":"Unit"}'::jsonb, '{"symbol":"un"}'::jsonb, 1, '{}'),
  ('units', 'm', '{"pt-PT":"Metro","en":"Metre"}'::jsonb, '{"symbol":"m"}'::jsonb, 2, '{}'),
  ('units', 'm2', '{"pt-PT":"Metro quadrado","en":"Square metre"}'::jsonb, '{"symbol":"m²"}'::jsonb, 3, '{}'),
  ('units', 'm3', '{"pt-PT":"Metro cúbico","en":"Cubic metre"}'::jsonb, '{"symbol":"m³"}'::jsonb, 4, '{}'),
  ('units', 'kg', '{"pt-PT":"Quilograma","en":"Kilogram"}'::jsonb, '{"symbol":"kg"}'::jsonb, 5, '{}'),
  ('units', 't', '{"pt-PT":"Tonelada","en":"Tonne"}'::jsonb, '{"symbol":"t"}'::jsonb, 6, '{}'),
  ('units', 'l', '{"pt-PT":"Litro","en":"Litre"}'::jsonb, '{"symbol":"l"}'::jsonb, 7, '{}'),
  ('units', 'h', '{"pt-PT":"Hora","en":"Hour"}'::jsonb, '{"symbol":"h"}'::jsonb, 8, '{}'),
  ('units', 'day', '{"pt-PT":"Dia","en":"Day"}'::jsonb, '{"symbol":"dia"}'::jsonb, 9, '{}'),
  ('units', 'lump_sum', '{"pt-PT":"Valor global","en":"Lump sum"}'::jsonb, '{"symbol":"vg"}'::jsonb, 10, '{}'),
  ('diary_entry_types', 'work_done', '{"pt-PT":"Trabalho realizado","en":"Work done"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('diary_entry_types', 'delivery', '{"pt-PT":"Entrega de material","en":"Material delivery"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('diary_entry_types', 'visit', '{"pt-PT":"Visita à obra","en":"Site visit"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('diary_entry_types', 'problem', '{"pt-PT":"Problema","en":"Problem"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('diary_entry_types', 'weather', '{"pt-PT":"Condições meteorológicas","en":"Weather conditions"}'::jsonb, '{}'::jsonb, 5, '{}'),
  ('diary_entry_types', 'stoppage', '{"pt-PT":"Paragem dos trabalhos","en":"Work stoppage"}'::jsonb, '{}'::jsonb, 6, '{}'),
  ('trades', 'mason', '{"pt-PT":"Pedreiro","en":"Mason"}'::jsonb, '{}'::jsonb, 1, array['trolha']),
  ('trades', 'labourer', '{"pt-PT":"Servente","en":"Labourer"}'::jsonb, '{}'::jsonb, 2, array['ajudante']),
  ('trades', 'formwork_carpenter', '{"pt-PT":"Carpinteiro de cofragem","en":"Formwork carpenter"}'::jsonb, '{}'::jsonb, 3, array['cofrador']),
  ('trades', 'finish_carpenter', '{"pt-PT":"Carpinteiro de limpos","en":"Finish carpenter"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('trades', 'electrician', '{"pt-PT":"Eletricista","en":"Electrician"}'::jsonb, '{}'::jsonb, 5, '{}'),
  ('trades', 'plumber', '{"pt-PT":"Canalizador","en":"Plumber"}'::jsonb, '{}'::jsonb, 6, '{}'),
  ('trades', 'painter', '{"pt-PT":"Pintor","en":"Painter"}'::jsonb, '{}'::jsonb, 7, '{}'),
  ('trades', 'tiler', '{"pt-PT":"Ladrilhador","en":"Tiler"}'::jsonb, '{}'::jsonb, 8, array['azulejador']),
  ('trades', 'plasterer', '{"pt-PT":"Estucador","en":"Plasterer"}'::jsonb, '{}'::jsonb, 9, '{}'),
  ('trades', 'metalworker', '{"pt-PT":"Serralheiro","en":"Metalworker"}'::jsonb, '{}'::jsonb, 10, '{}'),
  ('trades', 'steel_fixer', '{"pt-PT":"Armador de ferro","en":"Steel fixer"}'::jsonb, '{}'::jsonb, 11, '{}'),
  ('trades', 'waterproofer', '{"pt-PT":"Impermeabilizador","en":"Waterproofer"}'::jsonb, '{}'::jsonb, 12, '{}'),
  ('trades', 'machine_operator', '{"pt-PT":"Manobrador de máquinas","en":"Machine operator"}'::jsonb, '{}'::jsonb, 13, '{}'),
  ('trades', 'foreman', '{"pt-PT":"Encarregado de obra","en":"Site foreman"}'::jsonb, '{}'::jsonb, 14, '{}'),
  ('job_includes', 'accommodation', '{"pt-PT":"Alojamento","en":"Accommodation"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('job_includes', 'transport', '{"pt-PT":"Transporte","en":"Transport"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('job_includes', 'meals', '{"pt-PT":"Refeições","en":"Meals"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('job_includes', 'ppe', '{"pt-PT":"EPI (equipamento de proteção individual)","en":"PPE (personal protective equipment)"}'::jsonb, '{}'::jsonb, 4, '{}'),
  ('job_requirements', 'licence_b', '{"pt-PT":"Carta de condução B","en":"Driving licence B"}'::jsonb, '{}'::jsonb, 1, '{}'),
  ('job_requirements', 'licence_c', '{"pt-PT":"Carta de condução C","en":"Driving licence C"}'::jsonb, '{}'::jsonb, 2, '{}'),
  ('job_requirements', 'safety_training', '{"pt-PT":"Formação de segurança","en":"Safety training"}'::jsonb, '{}'::jsonb, 3, '{}'),
  ('job_requirements', 'min_experience', '{"pt-PT":"Experiência mínima","en":"Minimum experience"}'::jsonb, '{}'::jsonb, 4, '{}');

insert into public.catalog_items (list_key, key, labels, extra, sort_order, parent_id)
select v.list_key, v.key, v.labels, v.extra, v.sort_order, p.id from (values
  ('cg_inspection_points', 'licence_posted', '{"pt-PT":"Licença de construção afixada","en":"Building permit displayed"}'::jsonb, '{}'::jsonb, 1, 'cg_stages', 'award_site'),
  ('cg_inspection_points', 'site_fenced', '{"pt-PT":"Estaleiro montado e vedado","en":"Site set up and fenced"}'::jsonb, '{}'::jsonb, 2, 'cg_stages', 'award_site'),
  ('cg_inspection_points', 'works_insurance', '{"pt-PT":"Seguro de obra ativo","en":"Site insurance active"}'::jsonb, '{}'::jsonb, 3, 'cg_stages', 'award_site'),
  ('cg_inspection_points', 'setting_out', '{"pt-PT":"Implantação conforme projeto","en":"Set-out matches the design"}'::jsonb, '{}'::jsonb, 4, 'cg_stages', 'foundations'),
  ('cg_inspection_points', 'foundations_level', '{"pt-PT":"Fundações executadas e niveladas","en":"Foundations built and levelled"}'::jsonb, '{}'::jsonb, 5, 'cg_stages', 'foundations'),
  ('cg_inspection_points', 'concrete_tests', '{"pt-PT":"Ensaios do betão registados","en":"Concrete tests recorded"}'::jsonb, '{}'::jsonb, 6, 'cg_stages', 'foundations'),
  ('cg_inspection_points', 'structure_complete', '{"pt-PT":"Estrutura completa","en":"Structure complete"}'::jsonb, '{}'::jsonb, 7, 'cg_stages', 'structure'),
  ('cg_inspection_points', 'stability_project', '{"pt-PT":"Conforme projeto de estabilidade","en":"Matches the structural design"}'::jsonb, '{}'::jsonb, 8, 'cg_stages', 'structure'),
  ('cg_inspection_points', 'connections', '{"pt-PT":"Ligações e fixações verificadas","en":"Connections and fixings checked"}'::jsonb, '{}'::jsonb, 9, 'cg_stages', 'structure'),
  ('cg_inspection_points', 'roof_waterproof', '{"pt-PT":"Cobertura impermeabilizada","en":"Roof waterproofed"}'::jsonb, '{}'::jsonb, 10, 'cg_stages', 'roof_envelope'),
  ('cg_inspection_points', 'walls_closed', '{"pt-PT":"Paredes exteriores fechadas","en":"External walls closed"}'::jsonb, '{}'::jsonb, 11, 'cg_stages', 'roof_envelope'),
  ('cg_inspection_points', 'continuous_insulation', '{"pt-PT":"Isolamento contínuo, sem pontes térmicas","en":"Continuous insulation, no thermal bridges"}'::jsonb, '{}'::jsonb, 12, 'cg_stages', 'roof_envelope'),
  ('cg_inspection_points', 'windows_sealed', '{"pt-PT":"Caixilharia instalada e vedada","en":"Window frames fitted and sealed"}'::jsonb, '{}'::jsonb, 13, 'cg_stages', 'roof_envelope'),
  ('cg_inspection_points', 'electrical_tested', '{"pt-PT":"Rede elétrica testada","en":"Electrical network tested"}'::jsonb, '{}'::jsonb, 14, 'cg_stages', 'installations'),
  ('cg_inspection_points', 'water_pressure', '{"pt-PT":"Águas e esgotos em pressão","en":"Water and drainage pressure-tested"}'::jsonb, '{}'::jsonb, 15, 'cg_stages', 'installations'),
  ('cg_inspection_points', 'heat_pump_pv', '{"pt-PT":"Bomba de calor e fotovoltaico instalados","en":"Heat pump and solar PV installed"}'::jsonb, '{}'::jsonb, 16, 'cg_stages', 'installations'),
  ('cg_inspection_points', 'finishes_applied', '{"pt-PT":"Revestimentos aplicados","en":"Finishes applied"}'::jsonb, '{}'::jsonb, 17, 'cg_stages', 'finishes'),
  ('cg_inspection_points', 'kitchen_bathrooms', '{"pt-PT":"Cozinha e casas de banho completas","en":"Kitchen and bathrooms complete"}'::jsonb, '{}'::jsonb, 18, 'cg_stages', 'finishes'),
  ('cg_inspection_points', 'snag_list', '{"pt-PT":"Lista de defeitos registada","en":"Snag list recorded"}'::jsonb, '{}'::jsonb, 19, 'cg_stages', 'finishes'),
  ('cg_inspection_points', 'defects_fixed', '{"pt-PT":"Defeitos corrigidos","en":"Snags fixed"}'::jsonb, '{}'::jsonb, 20, 'cg_stages', 'completion'),
  ('cg_inspection_points', 'energy_certificate', '{"pt-PT":"Certificado energético emitido","en":"Energy certificate issued"}'::jsonb, '{}'::jsonb, 21, 'cg_stages', 'completion'),
  ('cg_inspection_points', 'use_licence', '{"pt-PT":"Licença de utilização pedida","en":"Occupancy permit requested"}'::jsonb, '{}'::jsonb, 22, 'cg_stages', 'completion'),
  ('service_catalog', 'carpenter.adjust_door', '{"pt-PT":"Afinar porta","en":"Adjust a door"}'::jsonb, '{"ref_price_cents":4000}'::jsonb, 1, 'service_categories', 'carpenter'),
  ('service_catalog', 'carpenter.built_in_wardrobe', '{"pt-PT":"Montar roupeiro à medida","en":"Fit a built-in wardrobe"}'::jsonb, '{"ref_price_cents":25000}'::jsonb, 2, 'service_categories', 'carpenter'),
  ('service_catalog', 'carpenter.repair_floor_m2', '{"pt-PT":"Reparar soalho (m²)","en":"Repair wooden floor (m²)"}'::jsonb, '{"ref_price_cents":3500}'::jsonb, 3, 'service_categories', 'carpenter'),
  ('service_catalog', 'cleaning.house_cleaning', '{"pt-PT":"Limpeza de casa (4 h)","en":"House cleaning (4 h)"}'::jsonb, '{"ref_price_cents":5600}'::jsonb, 1, 'service_categories', 'cleaning'),
  ('service_catalog', 'cleaning.post_works_cleaning', '{"pt-PT":"Limpeza fim de obra","en":"After-works cleaning"}'::jsonb, '{"ref_price_cents":18000}'::jsonb, 2, 'service_categories', 'cleaning'),
  ('service_catalog', 'cleaning.window_cleaning', '{"pt-PT":"Limpeza de vidros","en":"Window cleaning"}'::jsonb, '{"ref_price_cents":4500}'::jsonb, 3, 'service_categories', 'cleaning'),
  ('service_catalog', 'drains.unclog_sink', '{"pt-PT":"Desentupir lava-loiça ou sanita","en":"Unblock a sink or toilet"}'::jsonb, '{"ref_price_cents":6000}'::jsonb, 1, 'service_categories', 'drains'),
  ('service_catalog', 'drains.unclog_stack', '{"pt-PT":"Desentupir coluna de esgoto","en":"Unblock a soil stack"}'::jsonb, '{"ref_price_cents":14000}'::jsonb, 2, 'service_categories', 'drains'),
  ('service_catalog', 'drains.camera_inspection', '{"pt-PT":"Inspeção com câmara","en":"Camera inspection"}'::jsonb, '{"ref_price_cents":12000}'::jsonb, 3, 'service_categories', 'drains'),
  ('service_catalog', 'electrician.diagnose_fault', '{"pt-PT":"Diagnóstico de avaria","en":"Fault diagnosis"}'::jsonb, '{"ref_price_cents":4000}'::jsonb, 1, 'service_categories', 'electrician'),
  ('service_catalog', 'electrician.install_socket', '{"pt-PT":"Instalar tomada ou interruptor","en":"Install a socket or switch"}'::jsonb, '{"ref_price_cents":3500}'::jsonb, 2, 'service_categories', 'electrician'),
  ('service_catalog', 'electrician.replace_panel', '{"pt-PT":"Substituir quadro elétrico","en":"Replace the fuse box"}'::jsonb, '{"ref_price_cents":38000}'::jsonb, 3, 'service_categories', 'electrician'),
  ('service_catalog', 'gardening.mow_lawn', '{"pt-PT":"Cortar relva até 200 m²","en":"Mow a lawn up to 200 m²"}'::jsonb, '{"ref_price_cents":4500}'::jsonb, 1, 'service_categories', 'gardening'),
  ('service_catalog', 'gardening.prune_trees', '{"pt-PT":"Poda de árvores","en":"Tree pruning"}'::jsonb, '{"ref_price_cents":9000}'::jsonb, 2, 'service_categories', 'gardening'),
  ('service_catalog', 'gardening.install_irrigation', '{"pt-PT":"Instalar rega automática","en":"Install automatic irrigation"}'::jsonb, '{"ref_price_cents":32000}'::jsonb, 3, 'service_categories', 'gardening'),
  ('service_catalog', 'glazier.replace_glass', '{"pt-PT":"Substituir vidro simples","en":"Replace single glazing"}'::jsonb, '{"ref_price_cents":7000}'::jsonb, 1, 'service_categories', 'glazier'),
  ('service_catalog', 'glazier.repair_blind', '{"pt-PT":"Reparar estore","en":"Repair a blind"}'::jsonb, '{"ref_price_cents":5500}'::jsonb, 2, 'service_categories', 'glazier'),
  ('service_catalog', 'glazier.motorise_blind', '{"pt-PT":"Motorizar estore","en":"Motorise a blind"}'::jsonb, '{"ref_price_cents":19000}'::jsonb, 3, 'service_categories', 'glazier'),
  ('service_catalog', 'handyman.assemble_furniture', '{"pt-PT":"Montar móvel","en":"Assemble furniture"}'::jsonb, '{"ref_price_cents":3500}'::jsonb, 1, 'service_categories', 'handyman'),
  ('service_catalog', 'handyman.hang_pictures', '{"pt-PT":"Pendurar quadros e prateleiras","en":"Hang pictures and shelves"}'::jsonb, '{"ref_price_cents":3000}'::jsonb, 2, 'service_categories', 'handyman'),
  ('service_catalog', 'handyman.clean_gutters', '{"pt-PT":"Limpar caleiras","en":"Clean gutters"}'::jsonb, '{"ref_price_cents":7000}'::jsonb, 3, 'service_categories', 'handyman'),
  ('service_catalog', 'hvac.boiler_service', '{"pt-PT":"Revisão anual de caldeira","en":"Annual boiler service"}'::jsonb, '{"ref_price_cents":7500}'::jsonb, 1, 'service_categories', 'hvac'),
  ('service_catalog', 'hvac.ac_cleaning', '{"pt-PT":"Limpeza de ar condicionado","en":"Air conditioning cleaning"}'::jsonb, '{"ref_price_cents":6000}'::jsonb, 2, 'service_categories', 'hvac'),
  ('service_catalog', 'hvac.heat_pump_service', '{"pt-PT":"Revisão de bomba de calor","en":"Heat pump service"}'::jsonb, '{"ref_price_cents":9000}'::jsonb, 3, 'service_categories', 'hvac'),
  ('service_catalog', 'locksmith.open_door', '{"pt-PT":"Abertura de porta","en":"Open a locked door"}'::jsonb, '{"ref_price_cents":6500}'::jsonb, 1, 'service_categories', 'locksmith'),
  ('service_catalog', 'locksmith.change_lock', '{"pt-PT":"Trocar fechadura","en":"Change a lock"}'::jsonb, '{"ref_price_cents":9000}'::jsonb, 2, 'service_categories', 'locksmith'),
  ('service_catalog', 'locksmith.repair_gate', '{"pt-PT":"Reparar portão","en":"Repair a gate"}'::jsonb, '{"ref_price_cents":11000}'::jsonb, 3, 'service_categories', 'locksmith'),
  ('service_catalog', 'mason.repair_plaster', '{"pt-PT":"Reparar reboco","en":"Repair plaster"}'::jsonb, '{"ref_price_cents":9000}'::jsonb, 1, 'service_categories', 'mason'),
  ('service_catalog', 'mason.lay_tiles_m2', '{"pt-PT":"Assentar azulejo (m²)","en":"Lay tiles (m²)"}'::jsonb, '{"ref_price_cents":3200}'::jsonb, 2, 'service_categories', 'mason'),
  ('service_catalog', 'mason.bathroom_remodel', '{"pt-PT":"Remodelação de casa de banho","en":"Bathroom remodel"}'::jsonb, '{"ref_price_cents":380000}'::jsonb, 3, 'service_categories', 'mason'),
  ('service_catalog', 'painter.paint_room', '{"pt-PT":"Pintar divisão até 15 m²","en":"Paint a room up to 15 m²"}'::jsonb, '{"ref_price_cents":22000}'::jsonb, 1, 'service_categories', 'painter'),
  ('service_catalog', 'painter.paint_ceiling', '{"pt-PT":"Pintar teto","en":"Paint a ceiling"}'::jsonb, '{"ref_price_cents":9000}'::jsonb, 2, 'service_categories', 'painter'),
  ('service_catalog', 'painter.treat_damp', '{"pt-PT":"Tratar humidade e pintar","en":"Treat damp and paint"}'::jsonb, '{"ref_price_cents":18000}'::jsonb, 3, 'service_categories', 'painter'),
  ('service_catalog', 'plumber.fix_leak', '{"pt-PT":"Reparar fuga ou torneira","en":"Fix a leak or tap"}'::jsonb, '{"ref_price_cents":4500}'::jsonb, 1, 'service_categories', 'plumber'),
  ('service_catalog', 'plumber.replace_cistern', '{"pt-PT":"Substituir autoclismo","en":"Replace a cistern"}'::jsonb, '{"ref_price_cents":8500}'::jsonb, 2, 'service_categories', 'plumber'),
  ('service_catalog', 'plumber.install_water_heater', '{"pt-PT":"Instalar esquentador","en":"Install a water heater"}'::jsonb, '{"ref_price_cents":12000}'::jsonb, 3, 'service_categories', 'plumber')
) as v(list_key, key, labels, extra, sort_order, parent_list, parent_key)
join public.catalog_items p on p.list_key = v.parent_list and p.key = v.parent_key;

-- A soma só é verificada a partir daqui (depois do seed inicial).
create constraint trigger catalog_items_sum after insert or update or delete on public.catalog_items
  deferrable initially deferred for each row execute function public.catalog_check_sum();

-- ---------------------------------------------------------------------------
-- Auditoria (depois do seed inicial, para não registar a criação das listas)
-- ---------------------------------------------------------------------------
create or replace function public.audit_catalog_items()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_reason text := nullif(btrim(coalesce(current_setting('catalog.reason', true), '')), '');
begin
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    auth.uid(), 'catalog_item_' || lower(tg_op), 'catalog_items', coalesce(new.id, old.id),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op = 'DELETE' then jsonb_build_object('reason', v_reason)
         else to_jsonb(new) || jsonb_build_object('reason', v_reason) end);
  return coalesce(new, old);
end $$;
create trigger catalog_items_audit after insert or update or delete on public.catalog_items
  for each row execute function public.audit_catalog_items();

-- ---------------------------------------------------------------------------
-- Tabelas espelho (mantêm as FK e as funções existentes). A fonte é catalog_items.
-- ---------------------------------------------------------------------------
alter table public.service_categories add column active boolean not null default true;
alter table public.service_catalog add column active boolean not null default true;
alter table public.room_problems add column active boolean not null default true;
alter table public.urgency_types add column active boolean not null default true;
alter table public.build_solutions add column active boolean not null default true;
alter table public.quote_chapters add column active boolean not null default true;

create or replace function public.catalog_items_mirror()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_parent text;
begin
  if tg_op = 'DELETE' then
    case old.list_key
      when 'service_categories' then delete from public.service_categories where key = old.key;
      when 'service_catalog' then delete from public.service_catalog where key = old.key;
      when 'room_problems' then delete from public.room_problems where key = old.key;
      when 'urgency_types' then delete from public.urgency_types where key = old.key;
      when 'build_solutions' then delete from public.build_solutions where key = old.key;
      when 'quote_chapters' then delete from public.quote_chapters where key = old.key;
      else null;
    end case;
    return old;
  end if;
  select key into v_parent from public.catalog_items where id = new.parent_id;
  case new.list_key
    when 'service_categories' then
      insert into public.service_categories (key, sort, active) values (new.key, new.sort_order, new.active)
      on conflict (key) do update set sort = excluded.sort, active = excluded.active;
    when 'service_catalog' then
      insert into public.service_catalog (key, category_key, ref_price_cents, sort, active)
      values (new.key, v_parent, (new.extra ->> 'ref_price_cents')::integer, new.sort_order, new.active)
      on conflict (key) do update set category_key = excluded.category_key, ref_price_cents = excluded.ref_price_cents,
                                      sort = excluded.sort, active = excluded.active;
    when 'room_problems' then
      insert into public.room_problems (key, room_key, category_key, sort, active)
      values (new.key, new.extra ->> 'room', new.extra ->> 'category', new.sort_order, new.active)
      on conflict (key) do update set room_key = excluded.room_key, category_key = excluded.category_key,
                                      sort = excluded.sort, active = excluded.active;
    when 'urgency_types' then
      insert into public.urgency_types (key, category_key, sort, active)
      values (new.key, new.extra ->> 'category', new.sort_order, new.active)
      on conflict (key) do update set category_key = excluded.category_key, sort = excluded.sort, active = excluded.active;
    when 'build_solutions' then
      insert into public.build_solutions (key, price_m2_cents, months, energy_class, kwh_m2_year, sort, active)
      values (new.key, (new.extra ->> 'price_m2_cents')::integer, (new.extra ->> 'months')::integer, new.extra ->> 'energy_class',
              (new.extra ->> 'kwh_m2_year')::integer, new.sort_order, new.active)
      on conflict (key) do update set price_m2_cents = excluded.price_m2_cents, months = excluded.months,
        energy_class = excluded.energy_class, kwh_m2_year = excluded.kwh_m2_year, sort = excluded.sort, active = excluded.active;
    when 'quote_chapters' then
      insert into public.quote_chapters (key, share, sort, active)
      values (new.key, (new.extra ->> 'share')::numeric, new.sort_order, new.active)
      on conflict (key) do update set share = excluded.share, sort = excluded.sort, active = excluded.active;
    else null;
  end case;
  return new;
end $$;
create trigger catalog_items_mirror after insert or update or delete on public.catalog_items
  for each row execute function public.catalog_items_mirror();

-- ---------------------------------------------------------------------------
-- Leitura
-- ---------------------------------------------------------------------------
-- Nome na língua pedida ou, se faltar, em pt-PT.
create or replace function public.catalog_label(p_item_id uuid, p_lang text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(labels ->> p_lang, ''), labels ->> 'pt-PT') from public.catalog_items where id = p_item_id;
$$;

-- Itens ativos de uma lista, por ordem, já na língua pedida. Nas importadas, distritos ou concelhos (key = código).
create or replace function public.catalog_list(p_list_key text, p_lang text default 'pt-PT')
returns table (id uuid, key text, label text, extra jsonb, parent_key text, sort_order integer, synonyms text[])
language sql stable security definer set search_path = public as $$
  select i.id, i.key, coalesce(nullif(i.labels ->> p_lang, ''), i.labels ->> 'pt-PT'), i.extra, p.key, i.sort_order, i.synonyms
  from public.catalog_items i left join public.catalog_items p on p.id = i.parent_id
  where i.list_key = p_list_key and i.active
  union all
  select null, d.code, d.name, '{}'::jsonb, null, d.sort_order, '{}'::text[]
  from public.districts d where p_list_key = 'districts' and d.active
  union all
  select null, m.code, m.name, jsonb_build_object('island', m.island), m.district_code, 0, '{}'::text[]
  from public.municipalities m where p_list_key = 'municipalities' and m.active
  order by 6, 3;
$$;

-- N.º de usos por item (só para quem gere a lista).
create or replace function public.catalog_usage(p_list_key text)
returns table (item_id uuid, key text, uses bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.can_manage_list(p_list_key) or public.is_superadmin()) then raise exception 'catalog.err.forbidden'; end if;
  return query
    select i.id, i.key, coalesce(u.uses, 0)::bigint
    from public.catalog_items i left join public.catalog_count_uses(p_list_key) u on u.key = i.key
    where i.list_key = p_list_key
    order by i.sort_order;
end $$;

-- Tudo o que a web e a app precisam (itens ativos e inativos, para os registos antigos mostrarem o nome), numa chamada.
create or replace function public.catalog_snapshot()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'list', i.list_key, 'key', i.key, 'labels', i.labels, 'extra', i.extra,
        'parent', i.parent_id, 'sort', i.sort_order, 'active', i.active, 'synonyms', i.synonyms)
        order by i.list_key, i.sort_order, i.key)
      from public.catalog_items i), '[]'::jsonb),
    'districts', coalesce((select jsonb_agg(jsonb_build_object('code', d.code, 'name', d.name, 'active', d.active) order by d.sort_order)
      from public.districts d), '[]'::jsonb));
$$;

-- ---------------------------------------------------------------------------
-- Escrita (backoffice). Correm com os direitos de quem chama: RLS e triggers aplicam-se.
-- ---------------------------------------------------------------------------
create or replace function public.catalog_set_reason(p_reason text)
returns void language sql as $$
  select set_config('catalog.reason', left(coalesce(btrim(p_reason), ''), 500), true);
$$;

-- Cria (p_id nulo) ou altera um item. A key nasce do nome pt-PT e nunca muda.
create or replace function public.catalog_save_item(
  p_list_key text, p_id uuid, p_labels jsonb, p_extra jsonb default '{}'::jsonb, p_synonyms text[] default '{}',
  p_parent_id uuid default null, p_active boolean default true, p_reason text default null
) returns uuid language plpgsql set search_path = public as $$
declare v_id uuid; v_key text; v_base text; n integer := 1;
begin
  if not public.can_manage_list(p_list_key) then raise exception 'catalog.err.forbidden'; end if;
  perform public.catalog_set_reason(p_reason);
  if p_id is null then
    v_base := public.catalog_slug(p_labels ->> 'pt-PT');
    v_key := v_base;
    while exists (select 1 from public.catalog_items where list_key = p_list_key and key = v_key) loop
      n := n + 1; v_key := v_base || '_' || n;
    end loop;
    insert into public.catalog_items (list_key, key, labels, extra, synonyms, parent_id, active, sort_order)
    values (p_list_key, v_key, coalesce(p_labels, '{}'), coalesce(p_extra, '{}'), coalesce(p_synonyms, '{}'), p_parent_id,
            coalesce(p_active, true),
            coalesce((select max(sort_order) from public.catalog_items where list_key = p_list_key), 0) + 1)
    returning id into v_id;
  else
    update public.catalog_items
    set labels = coalesce(p_labels, labels), extra = coalesce(p_extra, extra), synonyms = coalesce(p_synonyms, synonyms),
        parent_id = p_parent_id, active = coalesce(p_active, active)
    where id = p_id and list_key = p_list_key
    returning id into v_id;
    if v_id is null then raise exception 'catalog.err.notFound'; end if;
  end if;
  return v_id;
end $$;

-- Altera os campos extra de vários itens de uma vez (ex.: as % de todas as etapas), num só UPDATE.
-- p_changes: [{"id": "...", "extra": {...}}]
create or replace function public.catalog_update_extras(p_list_key text, p_changes jsonb, p_reason text default null)
returns integer language plpgsql set search_path = public as $$
declare n integer;
begin
  if not public.can_manage_list(p_list_key) then raise exception 'catalog.err.forbidden'; end if;
  perform public.catalog_set_reason(p_reason);
  update public.catalog_items i set extra = c.extra
  from (select (x ->> 'id')::uuid as id, x -> 'extra' as extra from jsonb_array_elements(p_changes) x) c
  where i.id = c.id and i.list_key = p_list_key;
  get diagnostics n = row_count;
  return n;
end $$;

-- Sobe (-1) ou desce (+1) um item na ordem.
create or replace function public.catalog_move_item(p_id uuid, p_direction integer, p_reason text default null)
returns void language plpgsql set search_path = public as $$
declare v_item public.catalog_items; v_other public.catalog_items;
begin
  select * into v_item from public.catalog_items where id = p_id;
  if v_item.id is null or not public.can_manage_list(v_item.list_key) then raise exception 'catalog.err.forbidden'; end if;
  perform public.catalog_set_reason(p_reason);
  select * into v_other from public.catalog_items
  where list_key = v_item.list_key and parent_id is not distinct from v_item.parent_id
    and case when p_direction < 0 then (sort_order, key) < (v_item.sort_order, v_item.key)
             else (sort_order, key) > (v_item.sort_order, v_item.key) end
  order by case when p_direction < 0 then sort_order end desc, case when p_direction < 0 then key end desc,
           case when p_direction >= 0 then sort_order end, case when p_direction >= 0 then key end
  limit 1;
  if v_other.id is null then return; end if;
  update public.catalog_items
  set sort_order = case when id = v_item.id then v_other.sort_order else v_item.sort_order end
  where id in (v_item.id, v_other.id);
  -- Ordens iguais: separa-as.
  if v_item.sort_order = v_other.sort_order then
    update public.catalog_items set sort_order = sort_order + p_direction where id = v_item.id;
  end if;
end $$;

-- Apaga um item que nunca foi usado (o trigger recusa se estiver em uso).
create or replace function public.catalog_delete_item(p_id uuid, p_reason text default null)
returns void language plpgsql set search_path = public as $$
declare v_list text;
begin
  select list_key into v_list from public.catalog_items where id = p_id;
  if v_list is null or not public.can_manage_list(v_list) then raise exception 'catalog.err.forbidden'; end if;
  perform public.catalog_set_reason(p_reason);
  delete from public.catalog_items where id = p_id;
end $$;

-- Sugestão de um utilizador (só nas listas que aceitam). Se o texto já existe como item ou sinónimo, devolve esse item.
create or replace function public.catalog_suggest(p_list_key text, p_text text, p_lang text default 'pt-PT')
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_norm text := public.catalog_normalize(p_text); v_item uuid; v_id uuid;
begin
  if auth.uid() is null then raise exception 'catalog.err.forbidden'; end if;
  if not exists (select 1 from public.catalog_lists where key = p_list_key and allow_suggestions) then
    raise exception 'catalog.err.noSuggestions';
  end if;
  if length(v_norm) not between 2 and 80 then raise exception 'catalog.err.invalid'; end if;
  select i.id into v_item from public.catalog_items i
  where i.list_key = p_list_key and i.active and (
    exists (select 1 from jsonb_each_text(i.labels) l where public.catalog_normalize(l.value) = v_norm)
    or exists (select 1 from unnest(i.synonyms) s where public.catalog_normalize(s) = v_norm))
  limit 1;
  if v_item is not null then return jsonb_build_object('existing', v_item); end if;
  insert into public.catalog_suggestions (list_key, text, normalized, lang)
  values (p_list_key, btrim(p_text), v_norm, coalesce(nullif(p_lang, ''), 'pt-PT'))
  on conflict (list_key, normalized) do update
    set times_requested = public.catalog_suggestions.times_requested + 1, last_requested_at = now()
  returning id into v_id;
  return jsonb_build_object('suggestion', v_id);
end $$;
revoke execute on function public.catalog_suggest(text, text, text) from public, anon;
grant execute on function public.catalog_suggest(text, text, text) to authenticated;

-- Tratar uma sugestão: criar item, juntar a um existente (passa a sinónimo) ou recusar.
create or replace function public.catalog_handle_suggestion(
  p_id uuid, p_action text, p_item_id uuid default null, p_labels jsonb default null
) returns uuid language plpgsql set search_path = public as $$
declare v_s public.catalog_suggestions; v_item uuid;
begin
  select * into v_s from public.catalog_suggestions where id = p_id for update;
  if v_s.id is null or not public.can_manage_list(v_s.list_key) then raise exception 'catalog.err.forbidden'; end if;
  if v_s.status <> 'open' then raise exception 'catalog.err.decided'; end if;
  if p_action = 'create' then
    v_item := public.catalog_save_item(v_s.list_key, null,
      coalesce(p_labels, jsonb_build_object('pt-PT', v_s.text) || case when v_s.lang <> 'pt-PT' then jsonb_build_object(v_s.lang, v_s.text) else '{}'::jsonb end));
  elsif p_action = 'merge' then
    update public.catalog_items set synonyms = array_append(synonyms, v_s.text)
    where id = p_item_id and list_key = v_s.list_key returning id into v_item;
    if v_item is null then raise exception 'catalog.err.notFound'; end if;
  elsif p_action <> 'reject' then
    raise exception 'catalog.err.invalid';
  end if;
  update public.catalog_suggestions
  set status = case p_action when 'create' then 'created' when 'merge' then 'merged' else 'rejected' end,
      merged_into = v_item, handled_by = auth.uid(), handled_at = now()
  where id = v_s.id;
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), 'catalog_suggestion_' || p_action, 'catalog_suggestions', v_s.id, to_jsonb(v_s),
          jsonb_build_object('item_id', v_item));
  return v_item;
end $$;

-- Importar nova versão dos distritos e concelhos (só a Direção). p_rows: [{code, district_code, district, name, island}]
-- Acrescenta e renomeia; os que deixam de vir ficam inativos (nunca se apagam). Devolve as contagens.
create or replace function public.import_territory(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_new integer; v_renamed integer; v_off integer; v_dnew integer;
begin
  if not public.is_superadmin() then raise exception 'catalog.err.forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) < 1 or exists (
    select 1 from jsonb_array_elements(p_rows) r
    where coalesce(r ->> 'code', '') !~ '^[0-9]{4}$' or coalesce(r ->> 'district_code', '') !~ '^[0-9]{2}$'
       or length(btrim(coalesce(r ->> 'name', ''))) = 0 or length(btrim(coalesce(r ->> 'district', ''))) = 0) then
    raise exception 'catalog.err.importInvalid';
  end if;

  with d as (select distinct r ->> 'district_code' as code, btrim(r ->> 'district') as name from jsonb_array_elements(p_rows) r),
  ins as (
    insert into public.districts (code, name, sort_order)
    select d.code, d.name, d.code::integer from d
    on conflict (code) do update set name = excluded.name, active = true, updated_at = now()
    where public.districts.name is distinct from excluded.name or not public.districts.active
    returning (xmax = 0) as inserted)
  select count(*) filter (where inserted) into v_dnew from ins;
  update public.districts set active = false, updated_at = now()
  where active and code not in (select distinct r ->> 'district_code' from jsonb_array_elements(p_rows) r);

  select count(*) into v_new from jsonb_array_elements(p_rows) r
  where not exists (select 1 from public.municipalities m where m.code = r ->> 'code');
  select count(*) into v_renamed from jsonb_array_elements(p_rows) r
  join public.municipalities m on m.code = r ->> 'code'
  where m.name <> btrim(r ->> 'name') or m.district_code <> r ->> 'district_code';

  insert into public.municipalities (code, district_code, name, island)
  select r ->> 'code', r ->> 'district_code', btrim(r ->> 'name'), nullif(btrim(coalesce(r ->> 'island', '')), '')
  from jsonb_array_elements(p_rows) r
  on conflict (code) do update set district_code = excluded.district_code, name = excluded.name, island = excluded.island,
                                   active = true, updated_at = now();
  update public.municipalities set active = false, updated_at = now()
  where active and code not in (select r ->> 'code' from jsonb_array_elements(p_rows) r);
  get diagnostics v_off = row_count;

  insert into public.audit_log (actor_id, action, entity, after)
  values (auth.uid(), 'import_territory', 'municipalities',
          jsonb_build_object('rows', jsonb_array_length(p_rows), 'new', v_new, 'renamed', v_renamed, 'deactivated', v_off, 'new_districts', v_dnew));
  return jsonb_build_object('new', v_new, 'renamed', v_renamed, 'deactivated', v_off);
end $$;
revoke execute on function public.import_territory(jsonb) from public, anon;

-- ---------------------------------------------------------------------------
-- Colunas que guardam a key de um item: valida que o item existe e está ativo (só em valores novos)
-- ---------------------------------------------------------------------------
create or replace function public.catalog_check_column()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_list text := tg_argv[0];
  v_new jsonb := to_jsonb(new) -> tg_argv[1];
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) -> tg_argv[1] end;
  v_keys text[]; v_old_keys text[] := '{}';
begin
  if v_new is null or v_new = 'null'::jsonb or v_new is not distinct from v_old then return new; end if;
  v_keys := case jsonb_typeof(v_new)
    when 'array' then array(select jsonb_array_elements_text(v_new))
    when 'object' then array(select jsonb_object_keys(v_new))
    else array[v_new #>> '{}'] end;
  if v_old is not null and v_old <> 'null'::jsonb then
    v_old_keys := case jsonb_typeof(v_old)
      when 'array' then array(select jsonb_array_elements_text(v_old))
      when 'object' then array(select jsonb_object_keys(v_old))
      else array[v_old #>> '{}'] end;
  end if;
  if exists (select 1 from unnest(v_keys) k
             where not (k = any (v_old_keys))
               and not exists (select 1 from public.catalog_items i where i.list_key = v_list and i.key = k and i.active)) then
    raise exception 'catalog.err.unknownItem' using detail = v_list;
  end if;
  return new;
end $$;

-- Distritos guardados pelo nome (como até aqui): o nome tem de existir na lista importada.
create or replace function public.check_district_column()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_new text := to_jsonb(new) ->> tg_argv[0]; v_old text;
begin
  if tg_op = 'UPDATE' then v_old := to_jsonb(old) ->> tg_argv[0]; end if;
  if v_new is null or v_new is not distinct from v_old then return new; end if;
  if not exists (select 1 from public.districts d where d.name = v_new and d.active) then
    raise exception 'catalog.err.district';
  end if;
  return new;
end $$;

create trigger profiles_district_check before insert or update on public.profiles
  for each row execute function public.check_district_column('district');
create trigger professionals_district_check before insert or update on public.professionals
  for each row execute function public.check_district_column('district');
create trigger builders_district_check before insert or update on public.builders
  for each row execute function public.check_district_column('district');
create trigger families_district_check before insert or update on public.families
  for each row execute function public.check_district_column('district');
create trigger projects_district_check before insert or update on public.projects
  for each row execute function public.check_district_column('district');
create trigger quote_requests_district_check before insert or update on public.quote_requests
  for each row execute function public.check_district_column('district');

-- Línguas: 'pt' passa a 'pt-PT' (a key da lista).
alter table public.profiles drop constraint profiles_locale_check;
update public.profiles set locale = 'pt-PT' where locale = 'pt';
alter table public.profiles alter column locale set default 'pt-PT';
create trigger profiles_locale_check before insert or update on public.profiles
  for each row execute function public.catalog_check_column('ui_languages', 'locale');

-- Tipos de documento: uma só lista para as três tabelas.
alter table public.account_documents drop constraint account_documents_doc_type_check;
alter table public.professional_documents drop constraint professional_documents_type_check;
alter table public.builder_documents drop constraint builder_documents_type_check;
update public.builder_documents set type = case type when 'licence' then 'impic_licence' when 'insurance' then 'liability_insurance'
                                                    when 'id' then 'id_document' else type end;
create trigger account_documents_type_check before insert or update on public.account_documents
  for each row execute function public.catalog_check_column('document_types', 'doc_type');
create trigger professional_documents_type_check before insert or update on public.professional_documents
  for each row execute function public.catalog_check_column('document_types', 'type');
create trigger builder_documents_type_check before insert or update on public.builder_documents
  for each row execute function public.catalog_check_column('document_types', 'type');

alter table public.account_requests drop constraint account_requests_reject_reason_key_check;
create trigger account_requests_reject_reason_check before insert or update on public.account_requests
  for each row execute function public.catalog_check_column('account_reject_reasons', 'reject_reason_key');

alter table public.quote_requests drop constraint quote_requests_typology_check;
create trigger quote_requests_typology_check before insert or update on public.quote_requests
  for each row execute function public.catalog_check_column('typologies', 'typology');

alter table public.expenses drop constraint expenses_kind_check;
create trigger expenses_kind_check before insert or update on public.expenses
  for each row execute function public.catalog_check_column('cost_categories', 'kind');

create trigger builders_solutions_check before insert or update on public.builders
  for each row execute function public.catalog_check_column('build_solutions', 'solutions');

-- ---------------------------------------------------------------------------
-- Avaliações: os critérios passam a lista; cada avaliação guarda os seus (scores = {"criterio": 1..5})
-- ---------------------------------------------------------------------------
create or replace function public.review_stars(p_scores jsonb)
returns numeric language sql immutable as $$
  select round(avg(value::numeric), 2) from jsonb_each_text(coalesce(p_scores, '{}'::jsonb));
$$;

alter table public.service_reviews add column scores jsonb not null default '{}'::jsonb check (jsonb_typeof(scores) = 'object');
update public.service_reviews set scores = jsonb_build_object(
  'punctuality', punctuality, 'quality', quality, 'fair_price', fair_price, 'cleanliness', cleanliness);
alter table public.service_reviews drop column punctuality, drop column quality, drop column fair_price, drop column cleanliness;
alter table public.service_reviews add column stars numeric(3, 2) generated always as (public.review_stars(scores)) stored;

alter table public.builder_reviews add column scores jsonb not null default '{}'::jsonb check (jsonb_typeof(scores) = 'object');
update public.builder_reviews set scores = jsonb_build_object(
  'quality', quality, 'schedule', schedule, 'price', price, 'communication', communication);
alter table public.builder_reviews drop column quality, drop column schedule, drop column price, drop column communication;
alter table public.builder_reviews add column stars numeric(3, 2) generated always as (public.review_stars(scores)) stored;

-- Numa avaliação nova: exatamente os critérios ativos, cada um de 1 a 5.
create or replace function public.review_scores_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_list text := tg_argv[0];
begin
  if tg_op = 'UPDATE' and new.scores is not distinct from old.scores then return new; end if;
  if exists (select 1 from jsonb_each(new.scores) e
             where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}')::numeric not in (1, 2, 3, 4, 5))
     or (select coalesce(array_agg(k order by k), '{}') from jsonb_object_keys(new.scores) k)
        <> (select coalesce(array_agg(key order by key), '{}') from public.catalog_items where list_key = v_list and active) then
    raise exception 'review.err.scores';
  end if;
  return new;
end $$;
create trigger service_reviews_scores before insert or update on public.service_reviews
  for each row execute function public.review_scores_guard('service_review_criteria');
create trigger builder_reviews_scores before insert or update on public.builder_reviews
  for each row execute function public.review_scores_guard('builder_review_criteria');

create or replace function public.service_reviews_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.booking_id is not null then
    update public.bookings set status = 'reviewed', status_changed_at = now()
    where id = new.booking_id and status = 'paid';
  end if;
  perform set_config('app.internal', 'on', true);
  update public.professionals
  set rating = round((rating * jobs_count + new.stars) / (jobs_count + 1), 1),
      jobs_count = jobs_count + 1
  where id = new.professional_id;
  perform set_config('app.internal', '', true);
  return new;
end $$;

create or replace function public.builder_reviews_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- seed: a média já vem do protótipo
  perform set_config('app.internal', 'on', true);
  update public.builders
  set rating = round((rating * reviews_count + new.stars) / (reviews_count + 1), 1),
      reviews_count = reviews_count + 1
  where id = new.builder_id;
  perform set_config('app.internal', '', true);
  return new;
end $$;

create or replace function public.decide_review_report(p_report_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = public as $$
declare v_report public.review_reports; v_review public.builder_reviews; v_builder public.builders;
begin
  if not public.is_area_admin('build') then raise exception 'admin.err.forbidden'; end if;
  if p_decision not in ('keep', 'remove') then raise exception 'admin.err.invalid'; end if;
  select * into v_report from public.review_reports where id = p_report_id for update;
  if not found then raise exception 'admin.err.notFound'; end if;
  if v_report.status <> 'open' then raise exception 'admin.err.decided'; end if;
  select * into v_review from public.builder_reviews where id = v_report.review_id for update;
  if public.is_builder_member(v_review.builder_id) then raise exception 'admin.err.self'; end if;

  update public.review_reports
  set status = case when p_decision = 'keep' then 'kept' else 'removed' end, decided_by = auth.uid(), decided_at = now()
  where id = v_report.id;

  if p_decision = 'remove' and v_review.status = 'published' then
    update public.builder_reviews set status = 'hidden' where id = v_review.id;
    select * into v_builder from public.builders where id = v_review.builder_id for update;
    perform set_config('app.internal', 'on', true);
    update public.builders
    set reviews_count = greatest(v_builder.reviews_count - 1, 0),
        rating = case when v_builder.reviews_count <= 1 then 0
                      else least(5, greatest(0, round((v_builder.rating * v_builder.reviews_count - v_review.stars)
                                                      / (v_builder.reviews_count - 1), 1))) end
    where id = v_builder.id;
    perform set_config('app.internal', 'off', true);
  end if;
end $$;


-- Os guardas das avaliações ignoram a coluna gerada "stars" (no BEFORE UPDATE ainda não está calculada).
create or replace function public.service_reviews_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.has_role('services', array['admin']) then
    return new;
  end if;
  if (to_jsonb(new) - 'reply' - 'updated_at' - 'stars') is distinct from (to_jsonb(old) - 'reply' - 'updated_at' - 'stars') then
    raise exception 'services.err.forbiddenField';
  end if;
  return new;
end $$;

create or replace function public.builder_reviews_guard()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.is_area_admin('build') or current_setting('app.internal', true) = 'on' then
    return new;
  end if;
  if (to_jsonb(new) - 'reply' - 'updated_at' - 'stars') is distinct from (to_jsonb(old) - 'reply' - 'updated_at' - 'stars') then
    raise exception 'build.err.forbiddenField';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Casa Garantida: etapas e pontos de vistoria vêm da lista; cada obra e cada vistoria guardam a sua cópia
-- ---------------------------------------------------------------------------
alter table public.project_stages drop constraint project_stages_ord_check;
alter table public.project_stages add constraint project_stages_ord_check check (ord >= 1);
create trigger project_stages_name_check before insert or update on public.project_stages
  for each row execute function public.catalog_check_column('cg_stages', 'name_key');

-- Cria as etapas de uma obra nova com as % da lista nesse momento (o contrato fica com esta cópia).
create or replace function public.create_project_stages(p_project_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if exists (select 1 from public.project_stages where project_id = p_project_id) then return 0; end if;
  insert into public.project_stages (project_id, ord, name_key, pct, status)
  select p_project_id, row_number() over (order by sort_order, key), key, (extra ->> 'percent')::integer,
         case when row_number() over (order by sort_order, key) = 1 then 'in_progress' else 'pending' end
  from public.catalog_items where list_key = 'cg_stages' and active;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.create_project_stages(uuid) from public, anon, authenticated;

alter table public.inspections add column checklist_keys text[] not null default '{}';
update public.inspections i set checklist_keys = array(
  select c.key from public.catalog_items c
  join public.catalog_items s on s.id = c.parent_id
  join public.project_stages ps on ps.name_key = s.key
  where ps.id = i.stage_id and c.active order by c.sort_order, c.key);

create or replace function public.inspections_checklist_snapshot()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if cardinality(new.checklist_keys) = 0 then
    new.checklist_keys := array(
      select c.key from public.catalog_items c
      join public.catalog_items s on s.id = c.parent_id
      join public.project_stages ps on ps.name_key = s.key
      where ps.id = new.stage_id and c.active order by c.sort_order, c.key);
  end if;
  return new;
end $$;
create trigger inspections_checklist_snapshot before insert on public.inspections
  for each row execute function public.inspections_checklist_snapshot();

-- N.º de pontos da etapa na posição p_ord (lista atual). As vistorias usam a sua cópia (checklist_keys).
create or replace function public.stage_checklist_size(p_ord integer)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.catalog_items c
  where c.list_key = 'cg_inspection_points' and c.active and c.parent_id = (
    select s.id from public.catalog_items s where s.list_key = 'cg_stages' and s.active
    order by s.sort_order, s.key offset greatest(p_ord - 1, 0) limit 1);
$$;

create or replace function public.close_inspection(
  p_inspection_id uuid, p_status text, p_checklist jsonb, p_assessment text, p_photos text[]
) returns public.inspections language plpgsql security definer set search_path = public as $$
declare v_insp public.inspections; v_photo text;
begin
  select * into v_insp from public.inspections where id = p_inspection_id for update;
  if v_insp.id is null or v_insp.inspector_id is distinct from auth.uid()
     or not public.has_role('build', array['inspector']) then
    raise exception 'build.err.notFound';
  end if;
  if v_insp.status <> 'requested' then raise exception 'build.err.alreadyDecided'; end if;

  if p_checklist is null or jsonb_typeof(p_checklist) <> 'array'
     or jsonb_array_length(p_checklist) <> cardinality(v_insp.checklist_keys)
     or exists (select 1 from jsonb_array_elements(p_checklist) e where jsonb_typeof(e) <> 'boolean') then
    raise exception 'build.err.invalid';
  end if;
  if p_status = 'approved' and exists (select 1 from jsonb_array_elements(p_checklist) e where e = 'false'::jsonb) then
    raise exception 'build.err.checklist';
  end if;
  if p_assessment is null or length(trim(p_assessment)) = 0 or length(p_assessment) > 4000 then
    raise exception 'build.err.assessment';
  end if;
  foreach v_photo in array coalesce(p_photos, '{}') loop
    if v_photo not like v_insp.project_id::text || '/' || v_insp.id::text || '/%' then
      raise exception 'build.err.invalid';
    end if;
  end loop;
  if coalesce(array_length(p_photos, 1), 0) > 20 then raise exception 'build.err.invalid'; end if;

  update public.inspections
  set status = p_status, checklist = p_checklist, assessment = trim(p_assessment),
      photos = coalesce(p_photos, '{}'), decided_at = now()
  where id = v_insp.id;
  return v_insp;
end $$;
revoke execute on function public.close_inspection(uuid, text, jsonb, text, text[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Orçamento normalizado e plano de custos: só os capítulos ativos
-- ---------------------------------------------------------------------------
create or replace function public.submit_build_quote(p_request_id uuid, p_weeks integer, p_lines jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_req public.quote_requests;
  v_quote uuid;
  v_total bigint;
  v_n integer := (select count(*) from public.quote_chapters where active);
begin
  select * into v_req from public.quote_requests where id = p_request_id for update;
  if v_req.id is null or not public.is_builder_member(v_req.builder_id) then
    raise exception 'build.err.notFound';
  end if;
  if v_req.status <> 'sent' then
    raise exception 'build.err.transition';
  end if;
  if p_weeks is null or p_weeks not between 1 and 260 then
    raise exception 'build.err.weeks';
  end if;
  if jsonb_typeof(p_lines) <> 'array' then
    raise exception 'build.err.invalid';
  end if;
  -- Exatamente os capítulos ativos, cada um uma vez, com estado válido e valor >= 0.
  if (select count(*) from jsonb_array_elements(p_lines)) <> v_n
     or (select count(distinct l ->> 'chapter_key') from jsonb_array_elements(p_lines) l
         where l ->> 'chapter_key' in (select key from public.quote_chapters where active)) <> v_n
     or exists (select 1 from jsonb_array_elements(p_lines) l
                where coalesce(l ->> 'state', '') not in ('included', 'excluded', 'optional')) then
    raise exception 'build.err.chapters';
  end if;
  if exists (select 1 from jsonb_array_elements(p_lines) l
             where jsonb_typeof(l -> 'amount_cents') <> 'number' or (l ->> 'amount_cents')::numeric < 0
                   or (l ->> 'amount_cents')::numeric <> trunc((l ->> 'amount_cents')::numeric)) then
    raise exception 'build.err.amount';
  end if;

  select coalesce(sum((l ->> 'amount_cents')::bigint), 0) into v_total
  from jsonb_array_elements(p_lines) l where l ->> 'state' = 'included';

  insert into public.quotes (quote_request_id, builder_id, weeks, valid_until, total_turnkey_cents, created_by)
  values (v_req.id, v_req.builder_id, p_weeks, current_date + 30, v_total, auth.uid())
  returning id into v_quote;

  insert into public.quote_lines (quote_id, chapter_key, state, amount_cents)
  select v_quote, l ->> 'chapter_key', l ->> 'state',
         case when l ->> 'state' = 'excluded' then 0 else (l ->> 'amount_cents')::bigint end
  from jsonb_array_elements(p_lines) l;

  update public.quote_requests set status = 'quoted' where id = v_req.id;
  return v_quote;
end $$;

create or replace function public.seed_cost_plan(p_work_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_work public.site_works; v_quote uuid; v_value bigint;
begin
  select * into v_work from public.site_works where id = p_work_id;
  if v_work.project_id is not null then
    select quote_id, contract_value_cents into v_quote, v_value from public.projects where id = v_work.project_id;
  else
    select contract_value_cents into v_value from public.external_projects where id = v_work.external_project_id;
  end if;

  if v_quote is not null and exists (select 1 from public.quote_lines where quote_id = v_quote) then
    insert into public.cost_plan_lines (work_id, chapter_key, budget_cents)
    select p_work_id, c.key, coalesce(case when l.state = 'included' then l.amount_cents end, 0)
    from public.quote_chapters c
    left join public.quote_lines l on l.quote_id = v_quote and l.chapter_key = c.key
    where c.active or l.chapter_key is not null
    on conflict (work_id, chapter_key) do nothing;
  else
    insert into public.cost_plan_lines (work_id, chapter_key, budget_cents)
    select p_work_id, c.key, round(v_value * c.share)::bigint from public.quote_chapters c where c.active
    on conflict (work_id, chapter_key) do nothing;
  end if;
end $$;
revoke execute on function public.seed_cost_plan(uuid) from public, anon, authenticated;

-- Os multiplicadores dos acabamentos passam para a lista "Acabamentos".
update public.settings set value = value - 'finishes' where key = 'build_simulator';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.districts enable row level security;
alter table public.municipalities enable row level security;
alter table public.catalog_lists enable row level security;
alter table public.catalog_items enable row level security;
alter table public.catalog_suggestions enable row level security;

create policy districts_read on public.districts for select to anon, authenticated using (true);
create policy municipalities_read on public.municipalities for select to anon, authenticated using (true);
create policy catalog_lists_read on public.catalog_lists for select to anon, authenticated using (true);

-- Itens ativos: qualquer pessoa (também sem sessão, para os registos). Inativos: quem gere a lista.
create policy catalog_items_read_active on public.catalog_items for select to anon, authenticated using (active);
create policy catalog_items_read_managed on public.catalog_items for select to authenticated using (public.can_manage_list(list_key));
create policy catalog_items_insert on public.catalog_items for insert to authenticated with check (public.can_manage_list(list_key));
create policy catalog_items_update on public.catalog_items for update to authenticated
  using (public.can_manage_list(list_key)) with check (public.can_manage_list(list_key));
create policy catalog_items_delete on public.catalog_items for delete to authenticated using (public.can_manage_list(list_key));

create policy catalog_suggestions_read on public.catalog_suggestions for select to authenticated using (public.can_manage_list(list_key));
create policy catalog_suggestions_update on public.catalog_suggestions for update to authenticated
  using (public.can_manage_list(list_key)) with check (public.can_manage_list(list_key));

revoke insert, update, delete on public.districts, public.municipalities, public.catalog_lists from anon, authenticated;
revoke insert, update, delete on public.catalog_items, public.catalog_suggestions from anon;
revoke insert, delete on public.catalog_suggestions from authenticated;

revoke execute on function public.catalog_snapshot() from public;
grant execute on function public.catalog_snapshot() to anon, authenticated;
grant execute on function public.catalog_list(text, text) to anon, authenticated;
grant execute on function public.catalog_label(uuid, text) to anon, authenticated;
revoke execute on function public.catalog_usage(text) from public, anon;
revoke execute on function public.catalog_save_item(text, uuid, jsonb, jsonb, text[], uuid, boolean, text) from public, anon;
revoke execute on function public.catalog_update_extras(text, jsonb, text) from public, anon;
revoke execute on function public.catalog_move_item(uuid, integer, text) from public, anon;
revoke execute on function public.catalog_delete_item(uuid, text) from public, anon;
revoke execute on function public.catalog_handle_suggestion(uuid, text, uuid, jsonb) from public, anon;
