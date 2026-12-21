// Generates lib/contract.gen.ts from ../contracts/schema.json.
// The schema only has $defs, so we add a root that references every def so each one is emitted.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { compile } from "json-schema-to-typescript";

const schema = JSON.parse(
  readFileSync(new URL("../../contracts/schema.json", import.meta.url), "utf8"),
);
// Drop auto-generated "title" fields so json-schema-to-typescript doesn't emit alias noise.
const stripTitles = (node) => {
  if (Array.isArray(node)) return node.map(stripTitles);
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node)
        .filter(([k, v]) => !(k === "title" && typeof v === "string"))
        .map(([k, v]) => [k, stripTitles(v)]),
    );
  }
  return node;
};
schema.$defs = stripTitles(schema.$defs);
const names = Object.keys(schema.$defs);
const root = {
  ...schema,
  title: "ContractRoot",
  type: "object",
  additionalProperties: false,
  properties: Object.fromEntries(names.map((n) => [n, { $ref: `#/$defs/${n}` }])),
};
const ts = await compile(root, "ContractRoot", {
  bannerComment:
    "/* Generated from contracts/schema.json by scripts/gen-types.mjs. Do not edit. */",
  additionalProperties: false,
  unreachableDefinitions: true,
});
const out = new URL("../lib/contract.gen.ts", import.meta.url);
if (process.argv.includes("--check")) {
  if (!existsSync(out) || readFileSync(out, "utf8") !== ts) {
    console.error("lib/contract.gen.ts is stale: run `npm run gen:types`");
    process.exit(1);
  }
} else {
  writeFileSync(out, ts);
}
