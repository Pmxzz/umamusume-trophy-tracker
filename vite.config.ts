import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";

const root = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.join(root, "node_modules/highs/build/highs.wasm");
const virtualWasmId = "\0virtual:highs-wasm";

function inlineHighsWasm(): Plugin {
  return {
    name: "inline-highs-wasm",
    resolveId(source) {
      if (source === "virtual:highs-wasm") return virtualWasmId;
      return null;
    },
    load(id) {
      if (id !== virtualWasmId) return null;
      const base64 = fs.readFileSync(wasmPath).toString("base64");
      return `export default ${JSON.stringify(base64)};`;
    },
  };
}

function singleFileHtml(): Plugin {
  return {
    name: "single-file-html",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const htmlKey = Object.keys(bundle).find((name) => name.endsWith(".html"));
      if (!htmlKey) throw new Error("single-file build found no index.html");
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== "asset") throw new Error("index.html is not an asset");
      let html = htmlAsset.source.toString();

      const chunks = Object.values(bundle).filter((item) => item.type === "chunk");
      if (chunks.length !== 1) {
        throw new Error(`expected one JavaScript chunk, found ${chunks.map((item) => item.fileName).join(", ")}`);
      }
      const chunk = chunks[0];
      const jsName = chunk.fileName.split("/").pop() ?? chunk.fileName;
      const script = html.match(new RegExp(`<script[^>]*src="[^"]*${jsName}"[^>]*>\\s*</script>`));
      if (!script) throw new Error(`could not find the script tag for ${jsName}`);
      const code = chunk.code.replace(/<\/script/gi, "<\\/script");
      html = html.replace(script[0], () => `<script type="module">\n${code}\n</script>`);

      for (const item of Object.values(bundle)) {
        if (item.type !== "asset" || !item.fileName.endsWith(".css")) continue;
        const cssName = item.fileName.split("/").pop() ?? item.fileName;
        const link = html.match(new RegExp(`<link[^>]*href="[^"]*${cssName}"[^>]*>`));
        if (!link) throw new Error(`could not find the stylesheet link for ${cssName}`);
        const css = item.source.toString().replace(/<\/style/gi, "<\\/style");
        html = html.replace(link[0], () => `<style>\n${css}\n</style>`);
      }

      html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, "");
      const outsideScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
      if (/<script/i.test(outsideScripts)) {
        throw new Error("external script tag remains in the single-file build");
      }
      if (/<link[^>]+href="(?!data:)/.test(outsideScripts)) {
        throw new Error("external stylesheet remains in the single-file build");
      }

      htmlAsset.source = html;
      for (const name of Object.keys(bundle)) {
        if (name !== htmlKey) delete bundle[name];
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [inlineHighsWasm(), react(), singleFileHtml()],
  optimizeDeps: { exclude: ["highs"] },
  build: {
    target: "es2022",
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 1024 * 1024,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  test: {
    environment: "node",
    testTimeout: 120000,
    hookTimeout: 120000,
  },
});
