import { readdirSync } from "node:fs";
import assert from "node:assert/strict";

const directory = "supabase/migrations";
const files = readdirSync(directory).filter((name) => name.endsWith(".sql")).sort();
assert.ok(files.length > 0, "No versioned SQL migrations found");

const byVersion = new Map();
const byName = new Map();
for (const file of files) {
  const match = file.match(/^(\\d{14})_([a-z0-9_]+)\\.sql$/);
  assert.ok(match, "Invalid migration filename: " + file);
  const [, version, name] = match;
  const previousVersion = byVersion.get(version);
  assert.equal(previousVersion, undefined,
    "Duplicate migration version " + version + ": " + previousVersion + " and " + file);
  byVersion.set(version, file);

  const previousName = byName.get(name);
  assert.equal(previousName, undefined,
    "Duplicate migration name " + name + ": " + previousName + " and " + file);
  byName.set(name, file);
}

const versions = [...byVersion.keys()];
const sorted = [...versions].sort();
assert.deepEqual(versions, sorted, "Migration filenames must sort in ascending version order");

console.log("NEXTWAY migration version contract: PASS");
console.log("Unique, ordered migration versions: " + files.length);
