import { build } from "esbuild";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const pluginRoot = new URL("../", import.meta.url);
const frontendOutput = new URL("com.xsec.desktop/frontend/index.js", pluginRoot);

function addExplicitActivatorExport(source) {
  // esbuild 把入口导出收成文件末尾的 export 子句；check-artifact 要求源码里直接写出 export function activate(host)。
  const trailingExport = /\nexport \{\n  activate\n\};\n*$/;
  const declaration = /^function activate\(host\) \{$/m;
  if (!trailingExport.test(source) || !declaration.test(source)) {
    throw new Error("Expected the generated frontend activator export");
  }
  return source.replace(trailingExport, "\n").replace(declaration, "export function activate(host) {");
}

const result = await build({
  absWorkingDir: pluginRoot.pathname,
  entryPoints: [new URL("frontend-src/index.tsx", pluginRoot).pathname],
  outfile: frontendOutput.pathname,
  bundle: true,
  format: "esm",
  target: ["es2022"],
  jsx: "automatic",
  jsxImportSource: "preact",
  define: { "process.env.NODE_ENV": '"production"' },
  minifyIdentifiers: false,
  minifySyntax: false,
  minifyWhitespace: false,
  legalComments: "none",
  metafile: true,
  banner: { js: "/*! Third-party licenses: ../THIRD_PARTY_NOTICES.txt */" },
});

// 包根目录取最后一个 node_modules/ 之后的第一段（scope 包取两段）。preact 的 jsx-runtime/ 子目录自带一个
// package.json（name 为 jsx-runtime），若从文件向上找会把它当成独立依赖，而它没有许可证文件。
function packageRootOf(input) {
  const marker = "node_modules/";
  const index = input.lastIndexOf(marker);
  if (index < 0) throw new Error("Cannot identify a bundled dependency: " + input);
  const segments = input.slice(index + marker.length).split("/");
  const nameSegments = segments[0].startsWith("@") ? 2 : 1;
  return resolve(pluginRoot.pathname, input.slice(0, index + marker.length), ...segments.slice(0, nameSegments));
}

const packages = new Map();
for (const input of Object.keys(result.metafile.inputs)) {
  if (!input.includes("node_modules/")) continue;
  const directory = packageRootOf(input);
  const metadata = JSON.parse(await readFile(join(directory, "package.json"), "utf8"));
  if (typeof metadata.name !== "string" || typeof metadata.version !== "string") throw new Error("Cannot identify a bundled dependency: " + input);
  packages.set(metadata.name + "@" + metadata.version, directory);
}
for (const output of Object.values(result.metafile.outputs)) {
  if (output.imports.some(entry => entry.external)) throw new Error("Plugin frontend contains an external module import");
}
const notices = ["Third-party licenses for the asset-discovery frontend\n"];
for (const [name, directory] of [...packages].sort(([left], [right]) => left.localeCompare(right, "en"))) {
  const files = (await readdir(directory)).filter(file => /^licen[cs]e(?:[._-].*)?$/i.test(file)).sort();
  if (!files.length) throw new Error("Bundled dependency license is missing: " + name);
  notices.push("\n## " + name + "\n");
  for (const file of files) notices.push(await readFile(join(directory, file), "utf8"));
  const attribution = join(directory, "THIRD_PARTY_NOTICES.md");
  if (existsSync(attribution)) notices.push(await readFile(attribution, "utf8"));
}
await writeFile(new URL("com.xsec.desktop/THIRD_PARTY_NOTICES.txt", pluginRoot), notices.join("\n") + "\n", "utf8");

const bundle = await readFile(frontendOutput, "utf8");
await writeFile(frontendOutput, addExplicitActivatorExport(bundle), "utf8");
