import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function prepareReaders() {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const target = root + "public/readers/";
  mkdirSync(target, { recursive: true });
  for (const [source, name] of [
    ["pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
    ["pdfjs-dist/build/pdf.renderer.min.mjs", "pdf.renderer.min.mjs"],
    ["tesseract.js/dist/worker.min.js", "ocr-worker.js"],
    ["tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract-core-lstm.wasm.js"],
    ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
    ["pdfjs-dist/LICENSE", "pdf-license.txt"],
    ["tesseract.js/LICENSE.md", "ocr-license.txt"],
    ["tesseract.js-core/LICENSE", "ocr-core-license.txt"],
  ])
    copyFileSync(root + "node_modules/" + source, target + name);
}
