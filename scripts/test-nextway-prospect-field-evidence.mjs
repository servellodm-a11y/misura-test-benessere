import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync('nextway-motore-ricerca.html','utf8');
const start=html.indexOf('function assessProspectFieldEvidence(');
const end=html.indexOf('function buildEvidenceReview(',start);
assert.ok(start>=0&&end>start,'profile field evidence assessor must be present');
const sandbox={};
vm.runInNewContext(html.slice(start,end)+';this.assessProspectFieldEvidence=assessProspectFieldEvidence;',sandbox);
const assess=sandbox.assessProspectFieldEvidence;
const profile={name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'};
const fields=assess(profile,'Mario Rossi | Nutrizionista','Ricevo su appuntamento a Milano presso Studio Salute','');
assert.equal(fields.length,4);
assert.equal(fields[0].status,'presente_nella_fonte');
assert.equal(fields[0].source,'Titolo della pagina');
assert.equal(fields[1].status,'presente_nella_fonte');
assert.equal(fields[2].status,'presente_nella_fonte');
assert.equal(fields[3].status,'presente_nella_fonte');
assert.ok(fields.every(item=>item.note.includes('non verifica indipendente')));

const missing=assess({name:'Mario Rossi',profession:'Nutrizionista',organization:'Non rilevata',location:'Non rilevata'},'Mario Rossi','','');
assert.equal(missing[0].status,'presente_nella_fonte');
assert.equal(missing[1].status,'estratto_non_rintracciato');
assert.equal(missing[2].status,'non_rilevato');
assert.equal(missing[3].status,'non_rilevato');

const partial=assess({name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},'Mario Rossi','Professionista sanitario','Studio Salute · Milano');
assert.equal(partial[0].status,'presente_nella_fonte');
assert.equal(partial[1].status,'estratto_non_rintracciato');
assert.equal(partial[2].status,'presente_nella_fonte');
assert.equal(partial[3].status,'presente_nella_fonte');

const accented=assess({name:'José Bianchi',profession:'Nutrizionista',organization:'Centro Benessere',location:'Forlì'},'Jose Bianchi · Nutrizionista','Centro Benessere a Forli','');
assert.equal(accented[0].status,'presente_nella_fonte');
assert.equal(accented[2].status,'presente_nella_fonte');
assert.equal(accented[3].status,'presente_nella_fonte');
console.log('NEXTWAY prospect profile-field provenance contract: 18 checks passed.');

const profileStart=html.indexOf('function assessProfessionalProfileEvidence(');
const profileEnd=html.indexOf('function buildEvidenceReview(',profileStart);
assert.ok(profileStart>=0&&profileEnd>profileStart,'professional profile evidence assessor must be present');
const profileSandbox={Date};
vm.runInNewContext(html.slice(profileStart,profileEnd)+';this.assessProfessionalProfileEvidence=assessProfessionalProfileEvidence;',profileSandbox);
const assessProfile=profileSandbox.assessProfessionalProfileEvidence;
const professional=assessProfile({profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},'Mario Rossi | Nutrizionista','Ricevo su appuntamento a Milano presso Studio Salute','', {published_at:'2026-10-01T00:00:00Z'});
assert.equal(professional.role.status,'presente_nella_fonte');
assert.deepEqual(Array.from(professional.role.sources),['Titolo della pagina']);
assert.equal(professional.organization.status,'presente_nella_fonte');
assert.equal(professional.location.status,'presente_nella_fonte');
assert.equal(professional.activity.status,'segnale_attivita_attuale');
assert.equal(professional.manual_review_required,true,'human confirmation remains required even when fields are traceable');
const stale=assessProfile({profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},'Nutrizionista','Studio Salute','Milano', {published_at:'2023-01-01T00:00:00Z'});
assert.equal(stale.source_freshness.status,'oltre_24_mesi');
assert.equal(stale.manual_review_required,true);
const inferred=assessProfile({profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},'Professionista sanitario','','', null);
assert.equal(inferred.role.status,'estratto_non_rintracciato');
assert.equal(inferred.source_freshness.status,'data_non_rilevata');
assert.equal(inferred.manual_review_required,true);
const mixed=assessProfile({profession:'Networker',organization:'Team Alfa',location:'Roma'},'Ex-networker','Attualmente lavoro nel network marketing','', null);
assert.equal(mixed.activity.status,'segnali_temporali_misti');
assert.equal(mixed.source_concordance.status,'segnali_temporali_discordanti');
assert.equal(mixed.manual_review_required,true);
const unknown=assessProfile({profession:'Non confermata',organization:'Non rilevata',location:'Non rilevata'},'','', '', null);
assert.equal(unknown.role.status,'non_rilevato');
assert.equal(unknown.organization.status,'non_rilevato');
assert.equal(unknown.location.status,'non_rilevato');
assert.equal(unknown.manual_review_required,true);

const provenanceStart=html.indexOf('function assessProfessionalProfileEvidence(');
const provenanceEnd=html.indexOf('function buildEvidenceReview(',provenanceStart);
const provenanceSandbox={Date};
vm.runInNewContext(html.slice(provenanceStart,provenanceEnd)+';this.assessProfessionalProfileEvidence=assessProfessionalProfileEvidence;',provenanceSandbox);
const assessProvenance=provenanceSandbox.assessProfessionalProfileEvidence;
const declared=assessProvenance(
 {name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},
 'Mario Rossi · Nutrizionista',
 'Mi chiamo Mario Rossi, sono nutrizionista e ricevo a Milano presso Studio Salute',
 '',
 null
);
assert.equal(declared.field_provenance.name.status,'declared');
assert.equal(declared.field_provenance.role.status,'declared');
assert.equal(declared.field_provenance.organization.status,'declared');
assert.equal(declared.field_provenance.location.status,'declared');
const corroborated=assessProvenance(
 {name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},
 'Mario Rossi · Nutrizionista · Studio Salute',
 'Nutrizionista — Studio Salute — Milano',
 'Mario Rossi, Nutrizionista. Studio Salute, Milano.',
 null
);
assert.equal(corroborated.field_provenance.role.status,'corroborated');
assert.equal(corroborated.field_provenance.organization.status,'corroborated');
assert.equal(corroborated.field_provenance.location.status,'corroborated');
const manual=assessProvenance(
 {name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Salute',location:'Milano'},
 'Mario Rossi · Nutrizionista','', '', null,
 {name:true,role:false,organization:true}
);
assert.equal(manual.field_provenance.name.status,'manually_verified');
assert.equal(manual.field_provenance.organization.status,'manually_verified');
assert.equal(manual.field_provenance.role.status,'extracted');
assert.equal(manual.field_provenance.location.manual_verified,false);

console.log('NEXTWAY professional profile evidence contract: field provenance checks passed.');

assert.ok(html.includes("profile.field_verification=profile.field_verification||{}"),'per-field manual verification state must be initialized');
assert.ok(html.includes("Ho verificato personalmente questo dato sulla fonte originale"),'manual verification control must require an explicit source review');
assert.ok(html.includes("status:'manually_verified'"),'manual confirmation must update only the selected field provenance');
assert.ok(html.includes("field_verification:profile.field_verification"),'manual verification must be included in the archived evidence payload');
assert.ok(html.includes("field_provenance:source.field_provenance||p.profile?.field_provenance"),'field provenance must be retained in central archive source evidence');
assert.ok(html.includes("['name','role','organization','location'].forEach(key=>{"),'Existing manual verification must be reapplied after provenance is recalculated.');
assert.ok(html.includes("verified_at:current.verified_at||new Date().toISOString()"),'Refreshing evidence must preserve the original manual verification timestamp.');
console.log('NEXTWAY manual field verification and archive contract: 5 checks passed.');
