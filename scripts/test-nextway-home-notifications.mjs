import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("nextway-home.js", "utf8");

assert.match(source, /if\(open\)load\(\)/, "opening the notification panel must refresh its contents");
assert.match(source, /if\(!notifications\.length\)[\s\S]*?else notifications\.forEach/, "empty state must not exit before rendering panel controls");
const emptyState = source.indexOf("if(!notifications.length)");
const refreshButton = source.indexOf("className='nextway-notification-refresh'");
assert.ok(emptyState >= 0 && refreshButton > emptyState, "manual refresh must also be available when there are no notifications");
assert.match(source, /\.update\(\{read_at:new Date\(\)\.toISOString\(\)\}\)\.eq\('id',item\.id\)\.eq\('owner_profile_id',session\.user\.id\)/, "opening a notification must mark it read for its owner before navigation");
assert.match(source, /location\.href=safeTarget\(item\.target_url\)/, "notification must open its validated destination");

console.log("NEXTWAY notification panel refresh and read-state contract: PASS");
