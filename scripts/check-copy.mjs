import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const roots = ["src", "docs", "n8n", "README.md"];
const forbidden = ["\u2014", "\u2013"];
const hits = [];

async function walk(target) {
  const stat = await readdir(target, { withFileTypes: true }).catch(() => null);
  if (!stat) {
    const text = await readFile(target, "utf8");
    check(target, text);
    return;
  }
  for (const entry of stat) {
    const next = path.join(target, entry.name);
    if (entry.isDirectory()) await walk(next);
    else if (/\.(ts|tsx|css|md|json)$/.test(entry.name)) {
      check(next, await readFile(next, "utf8"));
    }
  }
}

function check(file, text) {
  for (const mark of forbidden) {
    if (text.includes(mark)) hits.push(`${file}: forbidden dash`);
  }
}

for (const root of roots) await walk(root);
if (hits.length) {
  console.error(hits.join("\n"));
  process.exit(1);
}
console.log("copy check: ok");
