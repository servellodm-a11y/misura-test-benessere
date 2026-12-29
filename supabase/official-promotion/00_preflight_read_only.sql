-- READ ONLY. Run only after selecting the official Supabase project obqwbtlltxjfeirstsya.
-- This script does not change schema, data, extensions, policies, or migration history.

select current_database() as database_name, current_user as execution_role,
       current_setting('server_version') as postgres_version;

with required_tables(table_name) as (
  values
    ('nextway_setter_messages'),
    ('nextway_setter_conversations'),
    ('nextway_setter_followups'),
    ('nextway_lead_activities'),
    ('nextway_notifications'),
    ('nextway_meta_assets'),
    ('nextway_leads'),
    ('profiles')
)
select r.table_name, to_regclass('public.' || r.table_name) is not null as present
from required_tables r
order by r.table_name;

select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema='public'
  and (
    (table_name='nextway_setter_messages' and column_name in (
      'setter_audience','setter_approach','setter_channel','provider','provider_account_id',
      'provider_conversation_id','provider_message_id','provider_event_id','occurred_at',
      'payload_type','attachment_metadata','intent_classification','intent_confidence',
      'ai_analysis','ai_draft_message','ai_draft_status','opt_out_at','source_inbound_message_id'
    ))
    or (table_name='nextway_setter_followups' and column_name='notified_at')
    or (table_name='nextway_lead_activities' and column_name='next_action_notified_at')
  )
order by table_name,column_name;

select table_name
from information_schema.tables
where table_schema='public' and table_type='BASE TABLE'
  and table_name in (
    'nextway_editorial_settings','nextway_editorial_cycles','nextway_editorial_variants',
    'nextway_social_conversation_links','nextway_social_inbound_events',
    'nextway_calendly_webhook_events'
  )
order by table_name;

select extname, extversion
from pg_extension
where extname in ('pg_cron','pg_net','pgcrypto')
order by extname;

select to_regclass('cron.job') as cron_job_table;

select c.relname as table_name, t.tgname as trigger_name, p.proname as function_name
from pg_trigger t
join pg_class c on c.oid=t.tgrelid
join pg_namespace n on n.oid=c.relnamespace
join pg_proc p on p.oid=t.tgfoid
where n.nspname='public' and not t.tgisinternal
  and c.relname in ('nextway_setter_messages','nextway_setter_followups',
                    'nextway_lead_activities','nextway_calendly_webhook_events')
order by c.relname,t.tgname;

select proname, pg_get_function_identity_arguments(oid) as arguments, prosecdef as security_definer
from pg_proc
where pronamespace='public'::regnamespace
  and proname in (
    'nextway_emit_notification','nextway_notify_incoming_setter_message',
    'nextway_notify_setter_followup','nextway_notify_lead_task',
    'nextway_gmail_send_preflight','nextway_gmail_claim_send_attempt',
    'nextway_gmail_create_send_oauth_state','nextway_gmail_consume_send_oauth_state',
    'nextway_gmail_store_send_connection'
  )
order by proname;

select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid='public.nextway_notifications'::regclass
  and conname in ('nextway_notifications_area_check','nextway_notifications_source_table_check')
order by conname;

select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname='nextway_meta_assets';

select grantee, privilege_type, column_name
from information_schema.column_privileges
where table_schema='public' and table_name='nextway_meta_assets'
  and grantee in ('anon','authenticated')
order by grantee,column_name,privilege_type;

select policyname,cmd,roles,qual,with_check
from pg_policies
where schemaname='public' and tablename='nextway_meta_assets'
order by policyname;

select policyname,cmd,roles,qual,with_check
from pg_policies
where schemaname='public' and tablename='nextway_notifications'
order by policyname;
