/* NEXTWAY public runtime configuration. Publishable keys are intended for browser use. */
(function(){
 const host=String(window.location.hostname||'').toLowerCase();
 const isCloudflarePreview=host.endsWith('.pages.dev')&&host!=='misura-test-benessere.pages.dev';
 const isNetlifyDeployPreview=/^deploy-preview-\\d+--misura-test-benessere\\.netlify\\.app$/.test(host);
 const production={
  environment:'production',
  supabaseUrl:'https://obqwbtlltxjfeirstsya.supabase.co',
  supabasePublishableKey:''
 };
 const preview={
  // Deploy previews are isolated and may connect only to the dedicated TEST project.
  environment:'preview',
  supabaseUrl:'https://kwpnigyjwjmiijaaatzr.supabase.co',
  supabasePublishableKey:"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt3cG5pZ3lqd2ptaWlqYWFhdHpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNjU5MzMsImV4cCI6MjExMTg0MTkzM30.Y0OCPgb-DSV9A5XLZrU7PbXoCC3DXydfG7s6iMp7PvU"
 };
 window.NEXTWAY_PUBLIC_CONFIG=Object.freeze(isCloudflarePreview||isNetlifyDeployPreview?preview:production);
})();
