import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("nextway-cloud.js", "utf8");
const html = source.slice(source.indexOf("root.innerHTML="), source.indexOf("header.insertAdjacentElement"));
const signupStart = source.indexOf("$('nw-signup').onclick");
const loginStart = source.indexOf("$('nw-login').onclick", signupStart);
assert.ok(signupStart >= 0 && loginStart > signupStart, "signup handler must precede login handler");
const signup = source.slice(signupStart, loginStart);

assert.match(html, /id="nw-signup"[^>]*>Crea account/i);
assert.match(signup, /auth\.signUp\(\{email,password,options:\{emailRedirectTo:redirectTo\}\}\)/);
assert.match(signup, /window\.location\.origin\+'\/nextway-ai\.html'/);
assert.match(signup, /password\.length<8/);
assert.match(signup, /if\(data\.session\)\{await c\.auth\.signOut\(\)/);
assert.match(signup, /link per confermare l’account/i);
assert.doesNotMatch(signup, /from\(['"]profiles['"]\)\.(?:insert|upsert)|nextway_workspaces/);

assert.match(source, /email_confirmed_at\|\|nextSession\?\.user\?\.confirmed_at/);
assert.match(source, /!data\.user\?\.email_confirmed_at&&!data\.user\?\.confirmed_at/);
assert.match(source, /!session\.user\?\.email_confirmed_at&&!session\.user\?\.confirmed_at/);
assert.match(source, /Conferma prima l’indirizzo email/);

console.log("NEXTWAY self-registration and email-confirmation contract: PASS");
