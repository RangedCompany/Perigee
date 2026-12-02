import { readFile, rename, rm } from "node:fs/promises";
import sharp from "sharp";
import type { Asset } from "../packages/shared/index.js";

async function prepare() {
  const ids = process.argv.slice(2);
  if (!ids.length) throw new Error("Indiquez les identifiants des illustrations à traiter.");
  const manifest = JSON.parse(await readFile("ASSET_MANIFEST.json", "utf8")) as {assets: Asset[]};
  for (const id of ids) {
    const asset = manifest.assets.find(item => item.id === id);
    if (!asset) throw new Error(`Illustration inconnue ${id}.`);
    const source = sharp(asset.file).rotate();
    const metadata = await source.metadata();
    if (metadata.autoOrient.width !== asset.width || metadata.autoOrient.height !== asset.height) {
      throw new Error(`${id} doit mesurer ${asset.width} × ${asset.height} pixels.`);
    }
    if (asset.transparent && (!metadata.hasAlpha || !(await source.clone().stats()).channels.some(
      (channel, index) => index === metadata.channels - 1 && channel.min < 255))) {
      throw new Error(`${id} doit avoir un fond transparent.`);
    }
    for (const [file, width] of [[asset.optimized, 1280], [asset.thumbnail, 420]] as const) {
      const temporary = `${file}.tmp`;
      try {
        await source.clone().resize(width, width, {fit: "inside", withoutEnlargement: true})
          .webp({quality: 86, effort: 6}).toFile(temporary);
        await rename(temporary, file);
        console.log(file);
      } finally { await rm(temporary, {force: true}); }
    }
  }
}

prepare().catch(error => { console.error(error.message); process.exitCode = 1; });
