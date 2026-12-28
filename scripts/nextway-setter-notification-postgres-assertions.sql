insert into public.nextway_setter_appointments (
  id, owner_profile_id, conversation_id, status, scheduled_at
) values (
  '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  'proposed',
  now() + interval '1 day'
);

insert into public.nextway_setter_followups (
  id, owner_profile_id, conversation_id, status, due_at, instructions
) values (
  '30000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  'pending',
  now() + interval '2 days',
  'Primo follow-up'
);

update public.nextway_setter_appointments
set status = 'confirmed', scheduled_at = scheduled_at + interval '30 minutes'
where id = '30000000-0000-4000-8000-000000000001';

update public.nextway_setter_followups
set status = 'completed', instructions = 'Follow-up completato'
where id = '30000000-0000-4000-8000-000000000002';

do $$
declare
  appointment_count integer;
  followup_count integer;
  total_count integer;
  bad_targets integer;
begin
  select count(*) into appointment_count
  from public.nextway_notifications
  where source_table = 'nextway_setter_appointments'
    and owner_profile_id = '10000000-0000-4000-8000-000000000001'
    and target_url like '%setterConversationId=20000000-0000-4000-8000-000000000001%';

  select count(*) into followup_count
  from public.nextway_notifications
  where source_table = 'nextway_setter_followups'
    and owner_profile_id = '10000000-0000-4000-8000-000000000001'
    and target_url like '%setterConversationId=20000000-0000-4000-8000-000000000001%';

  select count(*) into total_count from public.nextway_notifications;
  select count(*) into bad_targets
  from public.nextway_notifications
  where target_url not like '/nextway-ai.html?setterConversationId=%#nw-setter';

  if appointment_count <> 2 then
    raise exception 'expected_two_appointment_notifications_got_%', appointment_count;
  end if;
  if followup_count <> 2 then
    raise exception 'expected_two_followup_notifications_got_%', followup_count;
  end if;
  if total_count <> 4 then
    raise exception 'expected_four_total_notifications_got_%', total_count;
  end if;
  if bad_targets <> 0 then
    raise exception 'unexpected_setter_notification_target_count_%', bad_targets;
  end if;
end
$$;

select 'NEXTWAY AI Setter notification PostgreSQL integration: PASS (4 owner-scoped notifications)' as result;
