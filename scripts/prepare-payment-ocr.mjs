import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const tesseractPackage = require.resolve("tesseract.js/package.json");
const workerDirectory = dirname(tesseractPackage);
const coreDirectory = dirname(createRequire(tesseractPackage).resolve("tesseract.js-core/package.json"));
const languageDirectory = dirname(require.resolve("@tesseract.js-data/eng/package.json"));
const destination = new URL("../public/payment-ocr/", import.meta.url);

await mkdir(destination, { recursive: true });
await Promise.all([
  copyFile(join(workerDirectory, "dist/worker.min.js"), new URL("worker.min.js", destination)),
  copyFile(join(workerDirectory, "dist/worker.min.js.LICENSE.txt"), new URL("worker.min.js.LICENSE.txt", destination)),
  copyFile(join(workerDirectory, "LICENSE.md"), new URL("LICENSE-tesseract.js.txt", destination)),
  copyFile(join(coreDirectory, "LICENSE"), new URL("LICENSE-tesseract.js-core.txt", destination)),
  copyFile(join(languageDirectory, "4.0.0_best_int/eng.traineddata.gz"), new URL("eng.traineddata.gz", destination)),
  ...["lstm", "simd-lstm", "relaxedsimd-lstm"].map((variant) => {
    const name = `tesseract-core-${variant}.wasm.js`;
    return copyFile(join(coreDirectory, name), new URL(name, destination));
  }),
]);
