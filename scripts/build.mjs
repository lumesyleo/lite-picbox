import { build, context } from "esbuild";
import { mkdir, readFile, rm, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "files");
const watchMode = process.argv.includes("--watch");

const buildOptions = {
  entryPoints: [path.join(rootDir, "assets", "js", "app.js")],
  outfile: path.join(outDir, "assets", "js", "app.bundle.js"),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  sourcemap: true,
  minify: true,
  legalComments: "none",
  logLevel: "info",
};

async function prepareDir() {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(path.join(outDir, "assets", "js"), { recursive: true });
  await mkdir(path.join(outDir, "assets", "css"), { recursive: true });
}

async function copyAssetsAndHtml() {
  await copyFile(path.join(rootDir, "assets", "css", "styles.css"), path.join(outDir, "assets", "css", "styles.css"));
  await copyFile(path.join(rootDir, "assets", "favicon.svg"), path.join(outDir, "assets", "favicon.svg"));

  const html = await readFile(path.join(rootDir, "index.html"), "utf-8");
  const outHtml = html.replace(
    /<script\s+type="module"\s+src="assets\/js\/app\.js"><\/script>/,
    '<script src="assets/js/app.bundle.js"></script>'
  );

  await writeFile(path.join(outDir, "index.html"), outHtml, "utf-8");
}

async function run() {
  await prepareDir();
  await copyAssetsAndHtml();

  if (watchMode) {
    const ctx = await context(buildOptions);
    await ctx.watch();
    console.log("watch mode started. output dir: files/");
    return;
  }

  await build(buildOptions);
  console.log("build done. output dir: files/");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
