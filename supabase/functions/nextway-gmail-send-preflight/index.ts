import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const allowed = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "https://misura-test-benessere.netlify.app")
  .split(",").map((value) => value.trim()).filter(Boolean);
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), {
  status,
  headers: {
    ...headers,
    "Access-Control-Allow-Origin": origin || allowed[0] || "",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  },
});
const uuid = (value: unknown) => typeof value === "string"
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowed.includes(origin)) return json({ error: "Origine non autorizzata." }, 403, allowed[0]);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || "" } });
  }
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);

  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const publishable = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!token || !url || !publishable || !serviceRole) {
    return json({ error: "Configurazione NEXTWAY non disponibile." }, 503, origin);
  }

  const userClient = createClient(url, publishable, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione non valida." }, 401, origin);

  const { data: profile, error: profileError } = await userClient
    .from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  const body = await req.json().catch(() => ({}));
  if (body?.dispatch_enabled === true || body?.send === true) {
    return json({ error: "Invio Gmail disabilitato: questa funzione esegue soltanto il controllo preliminare." }, 409, origin);
  }
  if (!uuid(body?.workspace_id) || !uuid(body?.approval_id)) {
    return json({ error: "Workspace e approvazione validi sono obbligatori." }, 400, origin);
  }

  const admin = createClient(url, serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: preflight, error } = await admin.rpc("nextway_gmail_send_preflight", {
    p_workspace_id: body.workspace_id,
    p_approval_id: body.approval_id,
    p_actor_id: auth.user.id,
  });
  if (error || preflight?.ready !== true) {
    return json({ error: "Controlli preliminari Gmail non superati.", code: error?.code ?? "gmail_preflight_failed" }, 409, origin);
  }

  // Intentionally no Gmail API call, token exchange, send attempt, or provider dispatch.
  return json({
    validated: true,
    dispatch_enabled: false,
    approval_id: preflight.approval_id,
    message: "Controlli server-side superati. L'invio Gmail resta disabilitato.",
  }, 200, origin);
});
