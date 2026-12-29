/* NEXTWAY public runtime configuration.
 * Single operational environment: the official Supabase project.
 * Preview hosts may render visual previews, but they never connect to a separate TEST backend.
 * Only publishable credentials are exposed to the browser.
 */
(function(){
 const host=String(window.location.hostname||'').toLowerCase();
 const isCloudflarePreview=host.endsWith('.misura-test-benessere.pages.dev')&&host!=='misura-test-benessere.pages.dev';
 const isNetlifyDeployPreview=/^deploy-preview-\\d+--misura-test-benessere\\.netlify\\.app$/.test(host);
 const production={
  environment:'production',
  supabaseUrl:"https://obqwbtlltxjfeirstsya.supabase.co",
  supabasePublishableKey:"sb_publishable_rMZ05DVr4Dh_FlxFv2DcwQ_JfJyHvUE"
 };
 const preview={
  // A preview deployment is not a separate data environment.
  environment:'preview',
  supabaseUrl:"https://obqwbtlltxjfeirstsya.supabase.co",
  supabasePublishableKey:"sb_publishable_rMZ05DVr4Dh_FlxFv2DcwQ_JfJyHvUE"
 };
 window.NEXTWAY_PUBLIC_CONFIG=Object.freeze(isCloudflarePreview||isNetlifyDeployPreview?preview:production);
})();
