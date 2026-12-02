-- Switch NEXTWAY AI Setter budget governance to GPT-6 Luna.
-- Standard API rates per 1M tokens: input USD 0.10, cached input USD 0.01, output USD 0.50.
-- Keep the existing conservative USD 0.05 reservation and USD 5 monthly cap.
begin;

alter table public.nextway_ai_budget_config
  alter column model set default 'gpt-6-luna';

alter table public.nextway_ai_budget_config
  drop constraint if exists nextway_ai_budget_config_model_check;

alter table public.nextway_ai_budget_config
  add constraint nextway_ai_budget_config_model_check
  check (model = 'gpt-6-luna');

update public.nextway_ai_budget_config
set model = 'gpt-6-luna',
    input_price_per_million_usd = 0.100000,
    cached_input_price_per_million_usd = 0.010000,
    output_price_per_million_usd = 0.500000,
    updated_at = clock_timestamp()
where id = 1;

comment on column public.nextway_ai_budget_config.model is
  'Approved model for NEXTWAY AI Setter budget governance: gpt-6-luna.';
comment on column public.nextway_ai_budget_config.input_price_per_million_usd is
  'Standard GPT-6 Luna input price in USD per million tokens; update with official pricing changes.';
comment on column public.nextway_ai_budget_config.cached_input_price_per_million_usd is
  'Standard GPT-6 Luna cached input price in USD per million tokens; update with official pricing changes.';
comment on column public.nextway_ai_budget_config.output_price_per_million_usd is
  'Standard GPT-6 Luna output price in USD per million tokens; update with official pricing changes.';

commit;
