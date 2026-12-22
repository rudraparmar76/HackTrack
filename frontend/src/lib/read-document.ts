const prefix = "/readers/";
async function ocr(image: HTMLCanvasElement) {
  const { createWorker, OEM } = await import("tesseract.js");
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: prefix + "ocr-worker.js",
    workerBlobURL: false,
    corePath: prefix + "tesseract-core-lstm.wasm.js",
    langPath: location.origin + prefix.slice(0, -1),
    cacheMethod: "none",
  });
  try {
    return (await worker.recognize(image)).data.text;
  } finally {
    await worker.terminate();
  }
}
export async function readDocument(file: File, status: (s: string) => void) {
  if (file.size > 10 * 1024 * 1024) throw Error("Choose a document under 10 MB.");
  const canvas = document.createElement("canvas");
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = prefix + "pdf.worker.min.mjs";
    pdf.GlobalWorkerOptions.rendererSrc = prefix + "pdf.renderer.min.mjs";
    const task = pdf.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      useWasm: false,
      maxImageSize: 12000000,
      disableFontFace: true,
    });
    try {
      const doc = await task.promise;
      if (doc.numPages > 12) throw Error("Select a PDF with up to 12 pages.");
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        status("Reading page " + i + " of " + doc.numPages + "…");
        const page = await doc.getPage(i);
        const text = await page.getTextContent();
        let content = text.items
          .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
          .join("");
        if (!content.trim()) {
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(2.2, 2200 / Math.max(base.width, base.height)),
          });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          content = await ocr(canvas);
        }
        pages.push(content);
        page.cleanup();
      }
      return pages.join("\n");
    } finally {
      await task.destroy();
    }
  }
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw Error("Choose a PDF, PNG, JPEG or WebP file.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(2, 2600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await ocr(canvas);
  } finally {
    bitmap.close();
  }
}
