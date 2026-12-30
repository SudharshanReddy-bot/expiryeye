p='web/src/ui/app.ts'
s=open(p,encoding='utf-8').read()
old = """  async function decodeBarcodeFromImage(file: File): Promise<{raw:string, format:string} | null> {
    const BD = (window as any).BarcodeDetector;
    if (BD) {
      try {
        const bmp = await createImageBitmap(file);
        const detector = new BD({ formats: ["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"] });
        const codes = await detector.detect(bmp);
        if (codes && codes[0]?.rawValue) return { raw: codes[0].rawValue, format: codes[0].format || "barcode" };
      } catch {}
    }
    // Fallback: jsQR for QR codes
    try {
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width; canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code && code.data) return { raw: code.data, format: "qr_code" };
      }
    } catch {}
    return null;
  }"""
new = r"""  async function decodeBarcodeFromImage(file: File): Promise<{raw:string, format:string} | null> {
    const BD = (window as any).BarcodeDetector;
    if (BD) {
      try {
        const bmp = await createImageBitmap(file);
        const detector = new BD({ formats: ["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"] });
        const codes = await detector.detect(bmp);
        if (codes && codes[0]?.rawValue) return { raw: codes[0].rawValue, format: codes[0].format || "barcode" };
      } catch {}
    }
    // Fallback: jsQR for QR codes
    try {
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width; canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code && code.data) return { raw: code.data, format: "qr_code" };
      }
    } catch {}
    // Fallback: html5-qrcode scanFile (supports many formats)
    try {
      const tempId = "qr-file-temp";
      let el = document.getElementById(tempId);
      if (!el) { el = document.createElement("div"); el.id = tempId; el.style.display = "none"; document.body.appendChild(el); }
      const scanner = new Html5Qrcode(tempId);
      const text = await scanner.scanFile(file, false);
      try { await scanner.clear(); } catch {}
      if (text) return { raw: text, format: "barcode" };
    } catch {}
    return null;
  }"""
if old not in s:
    print('NOT FOUND')
    raise SystemExit(1)
open(p,'w',encoding='utf-8').write(s.replace(old,new))
print('ok')
