-- Pagamento simulado de Serviços a partir da app (Etapa 7).
--
-- Na web, "Confirmar e libertar pagamento" corre no servidor (service role) e chama mark_booking_paid,
-- que só a service role pode executar. A app não tem essa chave e, no telemóvel, a API da web muitas
-- vezes não está acessível. Enquanto os pagamentos são simulados (CLAUDE.md: Stripe em modo teste até
-- ao piloto), a app chama esta função com a sessão do cliente:
--   * só o cliente da marcação, só com a marcação em 'done' (mark_booking_paid volta a verificar);
--   * a divisão é calculada AQUI, com as taxas da tabela settings (igual a splitServicePayment em
--     packages/shared/fees.ts), nunca vem do telemóvel;
--   * só funciona com settings.mobile_simulated_payments = true. A Direção desliga-a quando o Stripe
--     real entrar; a partir daí a app tem de pagar pela API da web.
--   * marcações com PaymentIntent do Stripe (pagas na web) não passam por aqui.
-- A mudança de estado fica em audit_log pelo trigger de bookings (ator = cliente).

insert into public.settings (key, value) values ('mobile_simulated_payments', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.pay_booking_simulated(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  v_base integer;
  v_client_fee integer;
  v_commission integer;
begin
  if auth.uid() is null then raise exception 'services.err.notFound'; end if;
  if coalesce((select value::text::boolean from public.settings where key = 'mobile_simulated_payments'), false) is not true then
    raise exception 'services.err.paymentMissing';
  end if;

  select * into b from public.bookings where id = p_booking_id;
  if not found or b.client_id is distinct from auth.uid() then raise exception 'services.err.notFound'; end if;
  if b.payment_intent_id is not null then raise exception 'services.err.paymentMissing'; end if;

  v_base := b.price_cents + b.callout_cents;
  v_client_fee := round(v_base * public.services_fee_pct('servicesClientFeePct') / 100)::integer;
  v_commission := round(v_base * public.services_fee_pct('servicesCommissionPct') / 100)::integer;

  perform public.mark_booking_paid(
    p_booking_id, auth.uid(), 'simulated',
    v_client_fee,
    v_commission,
    v_base - v_commission,
    null
  );
end $$;

revoke execute on function public.pay_booking_simulated(uuid) from public, anon;
grant execute on function public.pay_booking_simulated(uuid) to authenticated;
