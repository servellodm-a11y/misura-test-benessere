/* NEXTWAY public runtime configuration. Publishable keys are intended for browser use. */
(function(){
 'use strict';
 const host=String(window.location.hostname||'').toLowerCase();
 const isCloudflarePreview=host.endsWith('.misura-test-benessere.pages.dev')&&host!=='misura-test-benessere.pages.dev';
 const isNetlifyDeployPreview=/^deploy-preview-\\d+--misura-test-benessere\\.netlify\\.app$/.test(host);
 const production={
  environment:'production',
  supabaseUrl:"https://obqwbtlltxjfeirstsya.supabase.co",
  supabasePublishableKey:"sb_publishable_rMZ05DVr4Dh_FlxFv2DcwQ_JfJyHvUE"
 };
 const preview={
  // Deploy previews connect only to the isolated NEXTWAY TEST project.
  environment:'preview',
  supabaseUrl:"https://kwpnigyjwjmiijaaatzr.supabase.co",
  supabasePublishableKey:"sb_publishable_H7I_r4f9fk2MtCg2U6C28w_vb0Ly2qM"
 };
 window.NEXTWAY_PUBLIC_CONFIG=Object.freeze(isCloudflarePreview||isNetlifyDeployPreview?preview:production);
})();
