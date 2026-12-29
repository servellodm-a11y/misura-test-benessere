alter table public.nextway_social_inbound_events
  drop constraint if exists nextway_social_inbound_events_matched_conversation_owner_fkey;
alter table public.nextway_social_inbound_events
  add constraint nextway_social_inbound_events_matched_conversation_owner_fkey
  foreign key (matched_conversation_id,owner_profile_id)
  references public.nextway_setter_conversations(id,owner_profile_id)
  on delete restrict;
