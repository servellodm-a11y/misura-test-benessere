alter table public.nextway_setter_messages
  add column if not exists source_inbound_message_id uuid;

alter table public.nextway_setter_messages
  drop constraint if exists nextway_setter_messages_source_inbound_message_fkey;

alter table public.nextway_setter_messages
  add constraint nextway_setter_messages_source_inbound_message_fkey
  foreign key (source_inbound_message_id)
  references public.nextway_setter_messages(id)
  on delete cascade;

create unique index if not exists nextway_setter_messages_source_inbound_uidx
  on public.nextway_setter_messages(source_inbound_message_id)
  where source_inbound_message_id is not null;

comment on column public.nextway_setter_messages.source_inbound_message_id is
  'Links a human-reviewable outgoing follow-up draft to the inbound message that prompted it; no automatic dispatch.';
