import assert from "node:assert/strict";
import renderer from "../nextway-editorial-renderer.js";

const square=renderer.renderSvg({format:"square",pillar:"AI e innovazione",title:"Metodo, persone e innovazione per costruire un progetto solido",brand:"NEXTWAY AI"});
assert.match(square,/width="1080" height="1080"/);
assert.match(square,/NEXTWAY AI/);
assert.match(square,/Metodo, persone e/);
assert.match(square,/innovazione per/);
const noExternalUrl=renderer.renderSvg({title:"Metodo e innovazione https://example.com",brand:"NEXTWAY AI"});
assert.ok(!noExternalUrl.includes("https://example.com"));
assert.ok(square.includes("http://www.w3.org/2000/svg"),"SVG namespace must remain valid");
assert.ok(!/<script/i.test(square));

const landscape=renderer.renderSvg({format:"landscape",pillar:"FORMAZIONE",title:"La crescita nasce dal metodo"});
assert.match(landscape,/width="1200" height="627"/);
assert.match(landscape,/La crescita nasce dal metodo/);

const hostile=renderer.renderSvg({title:'<script>alert("x")</script> & "test"',brand:"NEXTWAY"});
assert.ok(!hostile.includes("<script>"));
assert.ok(hostile.includes("&lt;script&gt;"));
assert.ok(hostile.includes("&amp;"));
assert.equal(renderer.limitWords("uno due tre quattro cinque sei sette otto nove",7),"uno due tre quattro cinque sei sette");
assert.equal(renderer.cleanText("Scrivimi a prova@example.com oppure https://example.com o 333 1234567",180),"Scrivimi a oppure o");
await assert.rejects(renderer.renderPngBlob({format:"square"}),/browser_canvas_unavailable/);
console.log("NEXTWAY editorial renderer: PASS");
