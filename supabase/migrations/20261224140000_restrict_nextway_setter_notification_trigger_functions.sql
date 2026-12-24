-- Limita l'esecuzione diretta delle funzioni trigger di notifica AI Setter.
-- I trigger continuano a invocare le funzioni; i ruoli client non possono chiamarle come RPC.

revoke execute on function public.nextway_notify_setter_appointment()
  from public, anon, authenticated;

revoke execute on function public.nextway_notify_setter_followup()
  from public, anon, authenticated;
