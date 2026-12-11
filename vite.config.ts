import { defineConfig, Plugin } from "vite";
import fs from "node:fs";
import path from "node:path";

const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const base = repoName ? `/${repoName}/` : "/";

function manifestBasePlugin(): Plugin {
  return {
    name: "owlbear-manifest-base",
    closeBundle() {
      if (!repoName) return;
      const manifestPath = path.resolve("dist", "manifest.json");
      if (!fs.existsSync(manifestPath)) return;
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
      manifest.icon = `${base}icon.svg`;
      if (manifest.action) {
        manifest.action.icon = `${base}icon.svg`;
        manifest.action.popover = base;
      }
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    },
  };
}

export default defineConfig({
  base,
  plugins: [manifestBasePlugin()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        table: path.resolve(__dirname, "table.html"),
      },
    },
  },
  server: {
    cors: true,
    port: 5175,
  },
});
