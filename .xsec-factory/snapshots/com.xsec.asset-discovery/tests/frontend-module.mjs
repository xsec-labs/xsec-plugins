import { build } from "esbuild";

const root = new URL("../", import.meta.url);

// 测试辅助（不是测试文件）：把 frontend-src 里的一个 TypeScript 模块打成单文件再导入，
// 纯函数测试不需要浏览器，也不依赖发布产物 com.xsec.desktop/frontend/index.js。
export async function loadFrontendModule(relativePath) {
  const result = await build({
    entryPoints: [new URL(`frontend-src/${relativePath}`, root).pathname],
    bundle: true,
    format: "esm",
    target: "es2022",
    jsx: "automatic",
    jsxImportSource: "preact",
    write: false,
  });
  return import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
}
