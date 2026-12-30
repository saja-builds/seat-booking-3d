// Bundles src/ into one index.html that opens straight from the file (no server, no outside links).
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const out = await build({ entryPoints: ["src/main.js"], bundle: true, minify: true, format: "iife", write: false, target: "es2020", legalComments: "none" });
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
// Inter (SIL Open Font License), built into the page so it looks the same everywhere
const fonts = [400, 500, 600, 700].map((w) => `@font-face{font-family:"Inter";font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff2`)).toString("base64")}) format("woff2")}`).join("\n");
const html = readFileSync("src/index.html", "utf8").replace("/*FONTS*/", () => fonts).replace("<!--APP-->", () => `<script>\n${js}\n</script>`);
writeFileSync("index.html", html);
console.log(`index.html written (${(html.length / 1024).toFixed(0)} KB)`);
