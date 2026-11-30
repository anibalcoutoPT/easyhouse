# 03 — Modelo de dados (PostgreSQL)

Nomes em inglês. Todas as tabelas com `id` (uuid), `created_at`, `updated_at`. Valores monetários em **cêntimos (integer)**. Textos traduzíveis do catálogo (categorias, problemas, capítulos) guardados por **chave**, não por texto.

## Contas e acessos
- `users`: email (único), name, phone, locale (`pt-PT`|`en`), district, is_superadmin, gdpr_consent_at
- `user_area_roles`: user_id, area (`build`|`services`), role — único (user_id, area)
- `audit_log`: actor_id, action, entity, entity_id, before (jsonb), after (jsonb)
- `settings` (chave/valor jsonb): taxas e preços do modelo de negócio, editáveis pela Direção

## Construir
- `builders`: trading_name, nif, district, municipality, solutions (text[]), price_min_m2, price_max_m2, hourly_rate, next_start_date, ongoing_works, team_size, status (`pending`|`active`|`suspended`), reliability_score, is_eco, is_certified_guaranteed
- `builder_members`: builder_id, user_id
- `builder_documents`: builder_id, type (`licence`|`insurance`|`id`), number, classes, valid_until, file_key, verification_status, verified_by
- `portfolio_works`: builder_id, typology, area_m2, solution, municipality, year, final_price_m2, planned_months, actual_months, energy_class, photos (text[]), verified
- `eco_offers`: builder_id, solution, typologies, price_m2, has_precert, checklist (jsonb), level (`eco`|`eco_plus`|`eco_verified`|null), status (`pending`|`approved`|`rejected`), rejection_reason
- `families`: name, municipality, district, mediator_id (user), stage (0–5), next_action, alert
- `family_members`: family_id, user_id
- `family_tasks`: family_id, title, owner (`family`|`mediator`), due_date, done
- `family_messages`: family_id, author_id, body, read_by_family_at, read_by_mediator_at
- `appointments`: family_id, mediator_id, starts_at, subject
- `family_documents`: family_id, type_key, status (`pending`|`sent`|`validated`), file_key
- `quote_requests`: family_id, builder_id, typology, area_m2, solution, district, budget_range, has_pip, status (`sent`|`quoted`|`accepted`|`declined`)
- `quotes`: quote_request_id, builder_id, weeks, valid_until, total_turnkey_cents
- `quote_lines`: quote_id, chapter_key (20 capítulos fixos), state (`included`|`excluded`|`optional`), amount_cents
- `builder_reviews`: builder_id, family_id, quality, schedule, price, communication, body, status, reply
- `projects` (Casa Garantida): family_id, builder_id, title, municipality, contract_value_cents, mediation_fee_pct, success_fee_pct, guarantee_policy_ref, escrow_ref
- `project_stages`: project_id, order (1–7), name_key, pct, status (`pending`|`in_progress`|`inspection`|`corrections`|`paid`)
- `inspections`: stage_id, inspector_id, checklist (jsonb), assessment, photos (text[]), approved, created_at
- `escrow_movements` (simulado no MVP): project_id, stage_id, type (`deposit`|`release`|`fee`), amount_cents
- `support_cases`: area, origin (`ai`|`sos`|`contact`|`access`), user_id, family_id, body, sla_due_at, status

## Serviços
- `professionals`: name, category_key, municipality, district, hourly_rate_cents, callout_cents, response_minutes, accepts_emergencies, price_factor, rating, jobs_count, status, stripe_account_id
- `professional_members`: professional_id, user_id
- `professional_documents`: professional_id, type, valid_until, file_key, verification_status
- `service_offers`: professional_id, service_key, price_cents (preço fechado)
- `availability_slots`: professional_id, starts_at, is_booked
- `bookings`: client_id, professional_id, service_key, slot_starts_at, description, photos, price_cents, callout_cents, service_fee_cents, status (`requested`|`confirmed`|`on_the_way`|`done`|`paid`|`cancelled`), payment_intent_id, guarantee_until
- `service_reviews`: booking_id, punctuality, quality, fair_price, cleanliness, body, reply, status
- `service_quote_requests`: client_id, title, category_key, description, status (`open`|`awarded`)
- `service_quote_request_targets`: request_id, professional_id
- `service_proposals`: request_id, professional_id, amount_cents, duration, includes, chosen
- `complaints`: booking_id, client_id, type (`guarantee`|`contact`), body, resolution, status
- `maintenance_items`: user_id, title_key, category_key, due_month, status (`reminder`|`to_schedule`|`booked`|`done`)

## Catálogos (seed, chaves traduzíveis)
- 12 categorias de profissões, com ícone e descrição
- 7 divisões da casa × problemas típicos → categoria (ver protótipo, objeto `ROOMS`)
- 5 tipos de urgência com conselhos
- 20 capítulos do orçamento normalizado
- 7 etapas da obra com checklist da fiscal
- 6 fases do percurso da família
- Soluções construtivas e valores de referência do simulador (por região e acabamento)
