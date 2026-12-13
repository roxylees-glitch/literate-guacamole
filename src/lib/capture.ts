// Browser APIs are only accessed when the user explicitly captures or uploads.
export function captureFrame(video: HTMLVideoElement, guide: HTMLElement): string {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) throw new Error('The camera is not ready. Wait for the live picture before capturing.');
  const view = video.getBoundingClientRect();
  const box = guide.getBoundingClientRect();
  const scale = Math.max(view.width / video.videoWidth, view.height / video.videoHeight);
  const offsetX = (video.videoWidth - view.width / scale) / 2;
  const offsetY = (video.videoHeight - view.height / scale) / 2;
  return drawImage(video, offsetX + (box.left - view.left) / scale, offsetY + (box.top - view.top) / scale, box.width / scale, box.height / scale);
}
function drawImage(image: CanvasImageSource, x: number, y: number, width: number, height: number) {
  const scale = Math.min(1, 2000 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser cannot process this image.');
  ctx.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.9);
}
export async function readUpload(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Please choose an image smaller than 12 MB.');
  const bitmap = await createImageBitmap(file);
  try { return drawImage(bitmap, 0, 0, bitmap.width, bitmap.height); } finally { bitmap.close(); }
}
let ocrWorker: Promise<import('tesseract.js').Worker> | null = null;
export function prepareOcr() {
  if (!ocrWorker) {
    ocrWorker = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const worker = await createWorker('eng');
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, preserve_interword_spaces: '1' });
      return worker;
    })().catch((error: unknown) => { ocrWorker = null; throw error; });
  }
  return ocrWorker;
}
export async function releaseOcr() {
  const pending = ocrWorker;
  ocrWorker = null;
  if (pending) { try { await (await pending).terminate(); } catch { /* Failed startup needs no cleanup. */ } }
}
export async function recogniseImage(image: string): Promise<{ text: string; confidence: number }> {
  const worker = await prepareOcr();
  const { data } = await worker.recognize(image);
  return { text: data.text.trim(), confidence: data.confidence };
}
