import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedPage {
  pageNumber: number; // 1-indexed
  dataUrl: string;
  width: number;
  height: number;
}

export async function loadPdfDocument(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes);
  const task = pdfjsLib.getDocument({ data: copy });
  return await task.promise;
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const doc = await loadPdfDocument(bytes);
  const count = doc.numPages;
  await doc.destroy();
  return count;
}

export async function renderFirstPageThumbnail(
  bytes: Uint8Array,
  targetWidth = 88
): Promise<{ pageCount: number; thumbnailUrl: string }> {
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.numPages;
  const page = await doc.getPage(1);
  const unscaled = page.getViewport({ scale: 1 });
  const scale = targetWidth / unscaled.width;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  }

  const thumbnailUrl = canvas.toDataURL('image/png');
  await doc.destroy();
  return { pageCount, thumbnailUrl };
}

export async function renderAllThumbnails(
  bytes: Uint8Array,
  targetWidth = 220
): Promise<RenderedPage[]> {
  const doc = await loadPdfDocument(bytes);
  const results: RenderedPage[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = targetWidth / unscaled.width;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    }

    results.push({
      pageNumber: i,
      dataUrl: canvas.toDataURL('image/png'),
      width: unscaled.width,
      height: unscaled.height,
    });
  }

  await doc.destroy();
  return results;
}

/**
 * Reads all page dimensions immediately (for instant continuous scroll layout),
 * then progressively renders crisp previews for every page.
 */
export async function loadPdfPageStack(
  bytes: Uint8Array,
  onLayoutReady: (pages: RenderedPage[]) => void,
  onPageRendered: (pageIndex: number, dataUrl: string) => void,
  targetWidth = 680,
  signal?: AbortSignal
): Promise<void> {
  const doc = await loadPdfDocument(bytes);
  try {
    const initial: RenderedPage[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (signal?.aborted) return;
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      initial.push({
        pageNumber: i,
        dataUrl: '',
        width: vp.width,
        height: vp.height,
      });
    }
    if (signal?.aborted) return;
    onLayoutReady(initial);

    for (let i = 1; i <= doc.numPages; i++) {
      if (signal?.aborted) return;
      const page = await doc.getPage(i);
      const unscaled = page.getViewport({ scale: 1 });
      const scale = targetWidth / unscaled.width;
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      }
      if (signal?.aborted) return;
      onPageRendered(i - 1, canvas.toDataURL('image/png'));
    }
  } finally {
    await doc.destroy();
  }
}

export async function renderPageToCanvas(
  bytes: Uint8Array,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  targetWidth = 760
): Promise<{ pdfWidth: number; pdfHeight: number; scale: number }> {
  const doc = await loadPdfDocument(bytes);
  const page = await doc.getPage(pageNumber);
  const unscaled = page.getViewport({ scale: 1 });
  const scale = targetWidth / unscaled.width;
  const viewport = page.getViewport({ scale });

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(viewport.width * dpr);
  canvas.height = Math.round(viewport.height * dpr);
  canvas.style.width = `${Math.round(viewport.width)}px`;
  canvas.style.height = `${Math.round(viewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  }

  await doc.destroy();
  return {
    pdfWidth: unscaled.width,
    pdfHeight: unscaled.height,
    scale,
  };
}

export function downloadBytes(bytes: Uint8Array, filename: string): void {
  const safeBytes = new Uint8Array(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Parses a Portuguese/universal range expression like "1-3, 5, 8-10"
 * into sorted, unique 1-based page numbers within [1, maxPages].
 */
export function parsePageRanges(expr: string, maxPages: number): number[] {
  const selected = new Set<number>();
  const parts = expr
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    const match = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (match) {
      const start = Math.max(1, Math.min(maxPages, parseInt(match[1], 10)));
      const end = Math.max(1, Math.min(maxPages, parseInt(match[2], 10)));
      const [lo, hi] = start <= end ? [start, end] : [end, start];
      for (let p = lo; p <= hi; p++) selected.add(p);
    } else if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= maxPages) selected.add(p);
    }
  }

  return [...selected].sort((a, b) => a - b);
}
