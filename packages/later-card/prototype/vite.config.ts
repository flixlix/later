import { defineConfig, type Plugin } from "vite-plus";

const inlineScript = (): Plugin => ({
  name: "inline-script",
  enforce: "post",
  generateBundle(_options, bundle) {
    const page = bundle["index.html"];
    const script = Object.values(bundle).find((file) => file.type === "chunk");
    if (page?.type !== "asset" || script?.type !== "chunk") {
      throw new Error("Expected one page and one script");
    }
    const code = script.code.replaceAll("</script", "<\\/script");
    page.source = String(page.source)
      .replace(/<script type="module"[^>]*><\/script>/, "")
      .replace("</body>", () => `<script type="module">${code}</script></body>`);
    delete bundle[script.fileName];
  },
});

export default defineConfig({
  root: import.meta.dirname,
  build: { outDir: "../dist/prototype", emptyOutDir: true, modulePreload: false },
  plugins: [inlineScript()],
});
