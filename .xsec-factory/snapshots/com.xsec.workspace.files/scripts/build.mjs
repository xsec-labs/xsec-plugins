import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const pluginRoot = new URL("../", import.meta.url);
const frontendOutput = fileURLToPath(new URL("com.xsec.desktop/frontend/index.js", pluginRoot));
const ACTIVATION = "function activate(host) {";
const EXPORT_LIST = /\nexport \{\n  activate\n\};\n?$/;

await build({
  absWorkingDir: fileURLToPath(pluginRoot),
  bundle: true,
  charset: "utf8",
  entryPoints: [fileURLToPath(new URL("frontend-src/index.js", pluginRoot))],
  format: "esm",
  legalComments: "none",
  outfile: frontendOutput,
  target: "es2022",
});

// 不压缩，输出可读。esbuild 把入口导出写成文件末尾的 export 列表，而宿主和 validator 要求
// `export function activate(host) {`，所以这里改回这种写法。
const bundle = await readFile(frontendOutput, "utf8");
if (!EXPORT_LIST.test(bundle) || bundle.split(ACTIVATION).length !== 2) {
  throw new Error("Expected one generated activate(host) function and its export list");
}
const frontend = bundle.replace(EXPORT_LIST, "\n").replace(ACTIVATION, `export ${ACTIVATION}`);
await writeFile(frontendOutput, `${frontend.trimEnd()}\n`, "utf8");
