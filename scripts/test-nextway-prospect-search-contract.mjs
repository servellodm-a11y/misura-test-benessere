import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const page = readFileSync('nextway-motore-ricerca.html', 'utf8');

assert.match(page, /id="runsearch"[^>]*>Esegui 1 ricerca · fino a 10 risultati/,
  'the single-search button must communicate its ten-result limit');
assert.match(page, /id="runallsearch"[^>]*>Esegui 5 ricerche per volta · fino a 50 risultati/,
  'the batch button must communicate five queries and up to fifty results');
assert.match(page, /ogni query non presente in cache può consumare un’unità Tavily/i,
  'the user must be told the maximum possible provider usage for the full batch');
assert.match(page, /query già presenti nella cache centrale non vengono inviate/,
  'central cache hits must be disclosed as not consuming provider units');
assert.match(page, /const SEARCH_MAX_RESULTS\s*=\s*10\s*;/,
  'the browser module must define one authoritative search-result limit');
assert.match(page, /max_results\s*:\s*SEARCH_MAX_RESULTS/,
  'the Edge Function request must use the authoritative result limit');
assert.match(page, /queries:queriesToFetch\.map\(entry=>entry\.query\)/,
  'the Edge Function must receive only queries missing from the browser cache');
assert.match(page, /runallsearch'\)\.addEventListener\('click',\(\)=>runSearch\(true\)\)/,
  'the all-search button must invoke the explicit batch path');
assert.match(page, /Array\.isArray\(payload\.failures\)/,
  'partial provider failures must be handled explicitly');
assert.match(page, /Ricerche non completate/,
  'the UI must visibly identify incomplete search queries');
assert.match(page, /reasonLabels\[failure\.reason\]/,
  'provider failure codes must be translated into readable Italian explanations');
assert.match(page, /if\(partialFailureNotice\)rankingContainer\.append\(partialFailureNotice\)/,
  'the partial-failure notice must survive the final results re-render');
assert.match(page, /queriesToRun\.length\*SEARCH_MAX_RESULTS/,
  'the in-progress status must communicate the maximum combined result count');
assert.match(page, /massimo '\+SEARCH_MAX_RESULTS\+' risultati per query/,
  'the completed status must communicate the per-query result limit');
assert.ok(page.includes('Verifica altre fonti della stessa persona'), 'cross-platform verification pack required');
assert.ok(page.includes("['LinkedIn','site:linkedin.com/in']"), 'LinkedIn verification link required');
assert.ok(page.includes("['Facebook','site:facebook.com']"), 'Facebook verification link required');
assert.ok(page.includes("['Instagram','site:instagram.com']"), 'Instagram verification link required');
assert.ok(page.includes("['WhatsApp Business','(WhatsApp OR wa.me)']"), 'WhatsApp Business public-source verification required');
assert.ok(page.includes('email') && page.includes('telefono') && page.includes('WhatsApp'), 'public contact discovery lane required');
assert.ok(page.includes('alcun credito Tavily'), 'manual cross-source verification must not consume Tavily units');
assert.doesNotMatch(page, /massimo 5 risultati|un solo risultato richiesto/,
  'stale five-result and single-result status messages must not return');

console.log('NEXTWAY prospect search contract: 10 checks passed.');
