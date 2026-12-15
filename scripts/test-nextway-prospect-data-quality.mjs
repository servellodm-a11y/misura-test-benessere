import assert from "node:assert/strict";
import { extractPersonName, isLikelyPersonName, isLikelyPhone } from "../supabase/functions/_shared/prospect-data-quality.mjs";

assert.equal(isLikelyPersonName("Matteo Mosca"), true);
assert.equal(isLikelyPersonName("Eleonora Sundas"), true);
assert.equal(isLikelyPersonName("una dietista specializzata"), false);
assert.equal(isLikelyPersonName("biblioteche dove puoi"), false);
assert.equal(isLikelyPersonName("Lavoro online come"), false);
assert.equal(isLikelyPersonName("sempre stato in"), false);
assert.equal(extractPersonName([{ snippet: "# Eleonora Sundas **Headline:** Dietista nutrizionista" }]), "Eleonora Sundas");
assert.equal(extractPersonName([{ snippet: "# biblioteche dove puoi" }]), "");
assert.equal(isLikelyPhone("768889198"), false);
assert.equal(isLikelyPhone("02 12345678"), true);
assert.equal(isLikelyPhone("3331234567"), true);
assert.equal(isLikelyPhone("+393331234567"), true);
assert.equal(isLikelyPhone("768889198", "https://linkedin.com/in/768889198"), false);
console.log("NEXTWAY prospect data quality: PASS (13 assertions)");
