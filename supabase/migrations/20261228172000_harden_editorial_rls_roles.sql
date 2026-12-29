drop policy if exists nextway_editorial_settings_owner_select on public.nextway_editorial_settings;
create policy nextway_editorial_settings_owner_select on public.nextway_editorial_settings
for select to authenticated using (owner_profile_id=(select auth.uid()));
drop policy if exists nextway_editorial_settings_owner_insert on public.nextway_editorial_settings;
create policy nextway_editorial_settings_owner_insert on public.nextway_editorial_settings
for insert to authenticated with check (owner_profile_id=(select auth.uid()));
drop policy if exists nextway_editorial_settings_owner_update on public.nextway_editorial_settings;
create policy nextway_editorial_settings_owner_update on public.nextway_editorial_settings
for update to authenticated using (owner_profile_id=(select auth.uid()))
with check (owner_profile_id=(select auth.uid()));

drop policy if exists nextway_editorial_cycles_owner_select on public.nextway_editorial_cycles;
create policy nextway_editorial_cycles_owner_select on public.nextway_editorial_cycles
for select to authenticated using (owner_profile_id=(select auth.uid()));
drop policy if exists nextway_editorial_cycles_owner_insert on public.nextway_editorial_cycles;
create policy nextway_editorial_cycles_owner_insert on public.nextway_editorial_cycles
for insert to authenticated with check (owner_profile_id=(select auth.uid()));
drop policy if exists nextway_editorial_cycles_owner_update on public.nextway_editorial_cycles;
create policy nextway_editorial_cycles_owner_update on public.nextway_editorial_cycles
for update to authenticated using (owner_profile_id=(select auth.uid()))
with check (owner_profile_id=(select auth.uid()));

drop policy if exists nextway_editorial_variants_owner_select on public.nextway_editorial_variants;
create policy nextway_editorial_variants_owner_select on public.nextway_editorial_variants
for select to authenticated using (owner_profile_id=(select auth.uid()));
drop policy if exists nextway_editorial_variants_owner_insert on public.nextway_editorial_variants;
create policy nextway_editorial_variants_owner_insert on public.nextway_editorial_variants
for insert to authenticated with check (owner_profile_id=(select auth.uid()));
drop policy if exists nextway_editorial_variants_owner_update on public.nextway_editorial_variants;
create policy nextway_editorial_variants_owner_update on public.nextway_editorial_variants
for update to authenticated using (owner_profile_id=(select auth.uid()))
with check (owner_profile_id=(select auth.uid()));
