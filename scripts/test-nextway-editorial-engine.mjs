import assert from "node:assert/strict";
import engine from "../nextway-editorial-engine.js";

assert.equal(engine.CHANNELS.length,4);
assert.deepEqual(engine.CHANNELS,["facebook_page","linkedin_personal","linkedin_page","facebook_personal"]);
assert.equal(engine.choosePillar([{pillar:"Opportunità imprenditoriale"},{pillar:"Opportunità imprenditoriale"}]),"Network marketing professionale");
assert.notEqual(engine.chooseCta(["Quale aspetto approfondiresti? Scrivilo nei commenti."]),"Quale aspetto approfondiresti? Scrivilo nei commenti.");
const master="Un progetto professionale cresce quando obiettivi, competenze e attività quotidiane sono organizzati con metodo. La tecnologia può semplificare il lavoro, ma sono le persone, la formazione e la continuità a dare direzione alle iniziative. Per questo è utile definire priorità, condividere conoscenze e misurare i progressi senza cercare scorciatoie.";
const result=engine.buildVariants({pillar:"Formazione",master_content:master,cta:"Quale aspetto approfondiresti? Scrivilo nei commenti."});
assert.equal(result.ok,true);
assert.equal(result.variants.length,4);
assert.equal(new Set(result.variants.map(x=>x.destination)).size,4);
assert.notEqual(result.variants[0].caption,result.variants[1].caption);
assert.deepEqual(result.variants.find(x=>x.destination==="linkedin_personal").hashtags,[]);
assert.equal(engine.buildVariants({pillar:"Formazione",master_content:"Promuoviamo integratori per il benessere e la salute con risultati garantiti.",cta:"Scrivimi"}).ok,false);
assert.equal(engine.hash("abc"),engine.hash("abc"));
const scheduled=engine.nextLocalNoon("2026-12-28T10:00:00.000Z","Europe/Rome",2);
assert.equal(scheduled,"2026-12-30T11:30:00.000Z");
console.log("NEXTWAY editorial engine: PASS");
