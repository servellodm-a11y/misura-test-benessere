alter table public.nextway_ai_budget_config
  drop constraint if exists nextway_ai_budget_config_monthly_budget_usd_check;
alter table public.nextway_ai_budget_config
  add constraint nextway_ai_budget_config_monthly_budget_usd_check
  check (monthly_budget_usd >= 0 and monthly_budget_usd <= 500.00);

alter table public.nextway_ai_budget_config
  drop constraint if exists nextway_ai_budget_config_reservation_usd_check;
alter table public.nextway_ai_budget_config
  add constraint nextway_ai_budget_config_reservation_usd_check
  check (reservation_usd >= 0 and reservation_usd <= 1.00);

update public.nextway_ai_budget_config
set monthly_budget_usd=0,reservation_usd=0,enabled=false,updated_at=now()
where id=1;
