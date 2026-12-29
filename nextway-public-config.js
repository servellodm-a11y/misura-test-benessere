/* NEXTWAY public runtime configuration.
 * Single operational environment: the official Supabase project.
 * All hosts, including Cloudflare deploy previews, use the same official backend.
 * No TEST project credentials are shipped to the browser.
 */
(function(){
 const production={
  environment:'production',
  supabaseUrl:"https://obqwbtlltxjfeirstsya.supabase.co",
  supabasePublishableKey:"sb_publishable_rMZ05DVr4Dh_FlxFv2DcwQ_JfJyHvUE"
 };
 window.NEXTWAY_PUBLIC_CONFIG=Object.freeze(isCloudflarePreview||isNetlifyDeployPreview?preview:production);
})();
