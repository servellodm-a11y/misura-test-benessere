import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../supabase/functions/nextway-ai-setter/index.ts", import.meta.url),
  "utf8",
);

const searchBlockStart = source.indexOf("const searchLanguages = knowledgeLanguageCode === \"en\"");
const searchBlockEnd = source.indexOf("context.knowledge_base = approvedKnowledgeContext;", searchBlockStart);
assert.ok(searchBlockStart >= 0 && searchBlockEnd > searchBlockStart, "Blocco di ricerca Knowledge Base presente");

const searchBlock = source.slice(searchBlockStart, searchBlockEnd);
assert.match(searchBlock, /for \(const searchLanguage of searchLanguages\)/, "Ricerca su tutte le lingue configurate");
assert.match(searchBlock, /knowledgeRows\.push\(\.\.\.response\.data/, "I risultati di ogni lingua vengono aggregati");
assert.doesNotMatch(searchBlock, /if \(knowledgeRows\.length > 0\) break/, "Nessuna interruzione al primo risultato");
assert.match(searchBlock, /const languagePriority = new Map\(/, "La lingua richiesta ha priorità a parità di pertinenza");
assert.match(searchBlock, /relevanceDifference/, "La pertinenza resta il criterio primario");
assert.match(searchBlock, /aPriority - bPriority/, "La lingua richiesta prevale a parità di pertinenza");
assert.match(searchBlock, /\.slice\(0, 6\)/, "Il contesto finale resta limitato a sei estratti");
assert.match(searchBlock, /seenChunks\.has\(chunkId\)/, "I chunk duplicati vengono esclusi");

console.log("PASS: fallback multilingua aggrega tutte le lingue, mantiene la pertinenza e privilegia la lingua richiesta a parità di punteggio.");
