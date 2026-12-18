-- Secure, idempotent activation for manually approved Partner self-registration requests.
alter table public.nextway_partner_registration_requests
  drop constraint if exists nextway_partner_registration_requests_status_check;
alter table public.nextway_partner_registration_requests
  add constraint nextway_partner_registration_requests_status_check
  check (status in ('pending','approved','provisioning','activated','rejected'));

drop index if exists public.nextway_partner_registration_active_email_uidx;
create unique index nextway_partner_registration_active_email_uidx
  on public.nextway_partner_registration_requests(lower(email))
  where status in ('pending','approved','provisioning');

alter table public.nextway_partner_registration_requests
  add column if not exists activation_claim_token uuid,
  add column if not exists activation_claimed_at timestamptz;

create or replace function public.nextway_guard_partner_registration_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.id is distinct from old.id
     or new.registration_link_id is distinct from old.registration_link_id
     or new.owner_profile_id is distinct from old.owner_profile_id
     or new.sponsor_profile_id is distinct from old.sponsor_profile_id
     or new.workspace_id is distinct from old.workspace_id
     or new.full_name is distinct from old.full_name
     or new.email is distinct from old.email
     or new.phone is distinct from old.phone
     or new.company_key is distinct from old.company_key
     or new.company_partner_id is distinct from old.company_partner_id
     or new.created_at is distinct from old.created_at then
    raise exception 'I dati originari della richiesta di registrazione sono immutabili.';
  end if;

  if coalesce(auth.role(), '') = 'service_role' then
    if not (
      (old.status = 'approved' and new.status = 'provisioning')
      or (old.status = 'provisioning' and new.status in ('provisioning','approved','activated'))
    ) then
      raise exception 'Transizione provisioning non consentita.';
    end if;
    new.updated_at := now();
    return new;
  end if;

  if old.status <> 'pending'
     or new.status not in ('approved','rejected')
     or auth.uid() is null
     or new.reviewed_by is distinct from auth.uid()
     or new.reviewed_at is null
     or not exists (
       select 1 from public.profiles p
       where p.id = auth.uid() and p.role::text = 'platform_admin' and p.active = true
     ) then
    raise exception 'La richiesta Partner può essere approvata o rifiutata soltanto da un amministratore attivo.';
  end if;
  if new.activation_user_id is distinct from old.activation_user_id
     or new.activated_at is distinct from old.activated_at
     or new.activation_claim_token is distinct from old.activation_claim_token
     or new.activation_claimed_at is distinct from old.activation_claimed_at then
    raise exception 'I dati di attivazione sono modificabili soltanto dal servizio di provisioning.';
  end if;
  if new.status = 'rejected' and nullif(btrim(new.review_notes), '') is null then
    raise exception 'Il motivo del rifiuto è obbligatorio.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.nextway_claim_partner_registration_activation(
  p_request_id uuid, p_claim_token uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare r public.nextway_partner_registration_requests%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operazione riservata al servizio di provisioning.';
  end if;
  select * into r from public.nextway_partner_registration_requests
  where id = p_request_id for update;
  if not found then raise exception 'Richiesta Partner non trovata.'; end if;
  if r.status = 'activated' then
    return jsonb_build_object('already_activated', true, 'request_id', r.id,
      'activation_user_id', r.activation_user_id, 'email', r.email);
  end if;
  if r.status = 'provisioning' and r.activation_claimed_at > now() - interval '10 minutes' then
    raise exception 'Attivazione già in corso per questa richiesta.';
  end if;
  if r.status not in ('approved','provisioning') then
    raise exception 'La richiesta deve essere approvata manualmente prima dell’attivazione.';
  end if;
  update public.nextway_partner_registration_requests
  set status='provisioning', activation_claim_token=p_claim_token, activation_claimed_at=now()
  where id=p_request_id;
  return jsonb_build_object('already_activated',false,'request_id',r.id,
    'full_name',r.full_name,'email',r.email,'phone',r.phone,
    'owner_profile_id',r.owner_profile_id,'sponsor_profile_id',r.sponsor_profile_id,
    'workspace_id',r.workspace_id,'claim_token',p_claim_token);
end;
$$;

create or replace function public.nextway_finalize_partner_registration_activation(
  p_request_id uuid, p_claim_token uuid, p_auth_user_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  r public.nextway_partner_registration_requests%rowtype;
  v_profile public.profiles%rowtype;
  v_partner public.partner_details%rowtype;
  v_first text;
  v_last text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operazione riservata al servizio di provisioning.';
  end if;
  select * into r from public.nextway_partner_registration_requests
  where id=p_request_id for update;
  if not found then raise exception 'Richiesta Partner non trovata.'; end if;
  if r.status='activated' then
    return jsonb_build_object('success',true,'already_activated',true,
      'request_id',r.id,'activation_user_id',r.activation_user_id);
  end if;
  if r.status <> 'provisioning' or r.activation_claim_token is distinct from p_claim_token then
    raise exception 'Claim provisioning non valido o scaduto.';
  end if;
  if p_auth_user_id is null or not exists (
    select 1 from auth.users u where u.id=p_auth_user_id
      and lower(u.email)=lower(r.email)
      and u.raw_user_meta_data->>'nextway_partner_registration_request_id'=r.id::text
  ) then
    raise exception 'Account Auth non trovato o non associato alla richiesta Partner.';
  end if;
  if not exists (select 1 from public.nextway_workspaces w where w.id=r.workspace_id and w.status='active') then
    raise exception 'Workspace non attivo.';
  end if;
  v_first := split_part(btrim(r.full_name),' ',1);
  v_last := nullif(btrim(substr(btrim(r.full_name),length(v_first)+1)),'');
  select * into v_profile from public.profiles where id=p_auth_user_id for update;
  if found then
    if v_profile.role::text <> 'partner'
      or (v_profile.email is not null and lower(v_profile.email)<>lower(r.email))
      or (nullif(btrim(v_profile.full_name),'') is not null and v_profile.full_name<>r.full_name)
      or (v_profile.sponsor_id is not null and v_profile.sponsor_id<>r.sponsor_profile_id) then
      raise exception 'Profilo esistente incompatibile: nessun dato è stato sovrascritto.';
    end if;
    update public.profiles set email=coalesce(email,r.email),
      full_name=coalesce(nullif(btrim(full_name),''),r.full_name),
      sponsor_id=coalesce(sponsor_id,r.sponsor_profile_id),active=true
    where id=p_auth_user_id;
  else
    insert into public.profiles(id,email,full_name,role,sponsor_id,active)
    values(p_auth_user_id,r.email,r.full_name,'partner',r.sponsor_profile_id,true);
  end if;
  select * into v_partner from public.partner_details where profile_id=p_auth_user_id for update;
  if found then
    if v_partner.sponsor_profile_id is distinct from r.sponsor_profile_id
      or v_partner.first_name is distinct from v_first
      or v_partner.last_name is distinct from v_last
      or v_partner.phone is distinct from r.phone
      or v_partner.status <> 'active' then
      raise exception 'Dettagli Partner esistenti incompatibili.';
    end if;
  else
    insert into public.partner_details(profile_id,first_name,last_name,phone,language,
      sponsor_profile_id,team_side,status)
    values(p_auth_user_id,v_first,v_last,r.phone,'it',r.sponsor_profile_id,null,'active');
  end if;
  if exists(select 1 from public.nextway_workspace_memberships
    where workspace_id=r.workspace_id and user_id=p_auth_user_id) then
    if not exists(select 1 from public.nextway_workspace_memberships
      where workspace_id=r.workspace_id and user_id=p_auth_user_id
        and workspace_role='workspace_member' and membership_status in ('invited','active')) then
      raise exception 'Membership esistente incompatibile.';
    end if;
  else
    insert into public.nextway_workspace_memberships
      (workspace_id,user_id,workspace_role,membership_status,invited_by)
    values(r.workspace_id,p_auth_user_id,'workspace_member','invited',r.owner_profile_id);
  end if;
  update public.nextway_partner_registration_requests
  set status='activated',activation_user_id=p_auth_user_id,activated_at=now(),
    activation_claim_token=null,activation_claimed_at=null
  where id=r.id;
  return jsonb_build_object('success',true,'already_activated',false,
    'request_id',r.id,'activation_user_id',p_auth_user_id,'workspace_id',r.workspace_id);
end;
$$;

create or replace function public.nextway_release_partner_registration_activation(
  p_request_id uuid, p_claim_token uuid
) returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operazione riservata al servizio di provisioning.';
  end if;
  update public.nextway_partner_registration_requests
  set status='approved',activation_claim_token=null,activation_claimed_at=null
  where id=p_request_id and status='provisioning' and activation_claim_token=p_claim_token;
  return found;
end;
$$;

revoke all on function public.nextway_claim_partner_registration_activation(uuid,uuid) from public, anon, authenticated;
revoke all on function public.nextway_finalize_partner_registration_activation(uuid,uuid,uuid) from public, anon, authenticated;
revoke all on function public.nextway_release_partner_registration_activation(uuid,uuid) from public, anon, authenticated;
grant execute on function public.nextway_claim_partner_registration_activation(uuid,uuid) to service_role;
grant execute on function public.nextway_finalize_partner_registration_activation(uuid,uuid,uuid) to service_role;
grant execute on function public.nextway_release_partner_registration_activation(uuid,uuid) to service_role;
