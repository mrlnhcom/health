// Camera barcode scanning plus Open Food Facts lookup.
// Uses the browser's BarcodeDetector where it exists; iPhone Safari lacks it,
// so ZXing is loaded on demand there.

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'];

/** Start scanning into a <video>. Resolves with the code; call stop() to cancel. */
export function startScan(video) {
  let stopped = false, stream = null, zxingControls = null;
  const stop = () => {
    stopped = true;
    if (zxingControls) zxingControls.stop();
    if (stream) stream.getTracks().forEach((t) => t.stop());
  };
  const done = (async () => {
    if ('BarcodeDetector' in window) {
      const detector = new window.BarcodeDetector({ formats: FORMATS });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream;
      video.setAttribute('playsinline', '');
      await video.play();
      while (!stopped) {
        try {
          const codes = await detector.detect(video);
          if (codes.length) { stop(); return codes[0].rawValue; }
        } catch { /* frame not ready */ }
        await new Promise((r) => setTimeout(r, 180));
      }
      return null;
    }
    const { BrowserMultiFormatReader } = await import('https://esm.sh/@zxing/browser@0.1.5');
    const reader = new BrowserMultiFormatReader();
    return await new Promise((resolve, reject) => {
      reader
        .decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (result, err, controls) => {
          zxingControls = controls;
          if (stopped) { controls.stop(); resolve(null); return; }
          if (result) { controls.stop(); resolve(result.getText()); }
        })
        .then((controls) => { zxingControls = controls; if (stopped) controls.stop(); })
        .catch(reject);
    });
  })();
  return { done, stop };
}

/**
 * Look up a barcode on Open Food Facts. Returns a food draft (per serving when the
 * label gives a serving size, otherwise per 100 g), or null if not found.
 */
export async function lookupBarcode(code) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const j = await res.json();
  if (j.status !== 1 || !j.product) return null;
  const p = j.product, n = p.nutriments || {};
  const hasServing = n['energy-kcal_serving'] != null && p.serving_quantity;
  const pick = (k) => {
    const v = hasServing ? n[`${k}_serving`] : n[`${k}_100g`];
    return v == null ? 0 : Math.round(Number(v) * 10) / 10;
  };
  let kcal = pick('energy-kcal');
  if (!kcal) {
    const kj = hasServing ? n['energy_serving'] : n['energy_100g'];
    if (kj) kcal = Math.round(Number(kj) / 4.184);
  }
  return {
    name: p.product_name || `Barcode ${code}`,
    brand: (p.brands || '').split(',')[0].trim() || null,
    barcode: code,
    serving_desc: hasServing ? p.serving_size : '100 g',
    serving_g: hasServing ? Number(p.serving_quantity) : 100,
    calories: kcal,
    protein_g: pick('proteins'),
    carbs_g: pick('carbohydrates'),
    fat_g: pick('fat'),
    fiber_g: pick('fiber'),
    // Open Food Facts stores caffeine in grams.
    caffeine_mg: Math.round(Number((hasServing ? n.caffeine_serving : n.caffeine_100g) || 0) * 1000),
    source: 'barcode',
  };
}
