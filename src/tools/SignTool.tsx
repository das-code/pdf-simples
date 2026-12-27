import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { toast } from '@ui-sdk/solid/toast';
import { PdfDropzone } from '../components/PdfDropzone';
import { PopButton, TagPill, ToolHeader } from '../components/DesignPrimitives';
import {
  IconArrowLeft,
  IconArrowRight,
  IconClose,
  IconDownload,
  IconImage,
  IconPen,
  IconTrash,
  IconType,
  IconUpload,
} from '../components/Icons';
import {
  downloadBytes,
  getPdfPageCount,
  renderAllThumbnails,
  renderPageToCanvas,
  type RenderedPage,
} from '../utils/pdf-helpers';

type OverlayKind = 'image' | 'text';

interface OverlayItem {
  id: string;
  page: number; // 1-indexed
  kind: OverlayKind;
  x: number; // normalized 0..1 relative to page width
  y: number; // normalized 0..1 relative to page height (top-down)
  w: number; // normalized width
  h: number; // normalized height
  dataUrl?: string;
  mime?: 'image/png' | 'image/jpeg';
  text?: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
}

const QUICK_COLORS = ['#1d1b18', '#1d4ed8', '#dc2626', '#16a34a', '#7c3aed'];

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r || 0, g || 0, b || 0);
}

export function SignTool() {
  const [fileName, setFileName] = createSignal('');
  const [pdfBytes, setPdfBytes] = createSignal<Uint8Array | null>(null);
  const [pageCount, setPageCount] = createSignal(0);
  const [currentPage, setCurrentPage] = createSignal(1);
  const [thumbs, setThumbs] = createSignal<RenderedPage[]>([]);
  const [panelTab, setPanelTab] = createSignal<'sign' | 'text' | 'image'>('sign');
  const [signMode, setSignMode] = createSignal<'draw' | 'type'>('draw');
  const [overlays, setOverlays] = createSignal<OverlayItem[]>([]);
  const [selectedId, setSelectedId] = createSignal<string | null>(null);

  // Signature pad state
  const [inkColor, setInkColor] = createSignal('#1d1b18');
  const [typedSignature, setTypedSignature] = createSignal('');
  const [hasStroke, setHasStroke] = createSignal(false);
  let padCanvas: HTMLCanvasElement | undefined;
  let drawing = false;

  // Text insertion state
  const [newText, setNewText] = createSignal('Assinado digitalmente');
  const [textSize, setTextSize] = createSignal(16);
  const [textColor, setTextColor] = createSignal('#1d1b18');
  const [textBold, setTextBold] = createSignal(false);

  // Page canvas refs
  let pageCanvas: HTMLCanvasElement | undefined;
  let stageBox: HTMLDivElement | undefined;

  const selectedOverlay = createMemo(
    () => overlays().find((o) => o.id === selectedId()) ?? null
  );

  function updateSelected(patch: Partial<OverlayItem>) {
    const id = selectedId();
    if (!id) return;
    setOverlays((prev) =>
      prev.map((o) => (o.id === id ? { ...o, ...patch } : o))
    );
  }

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const count = await getPdfPageCount(bytes);
      setPdfBytes(bytes);
      setFileName(file.name);
      setPageCount(count);
      setCurrentPage(1);
      setOverlays([]);
      setSelectedId(null);
      void renderAllThumbnails(bytes, 110)
        .then((list) => setThumbs(list))
        .catch(() => setThumbs([]));
      toast.success('PDF pronto para assinar', {
        description: 'Desenhe sua assinatura ou adicione textos e imagens.',
      });
    } catch {
      toast.error('Erro ao abrir PDF');
    }
  }

  createEffect(
    () => ({ bytes: pdfBytes(), page: currentPage() }),
    ({ bytes, page }) => {
      if (!bytes || !pageCanvas) return;
      void renderPageToCanvas(bytes, page, pageCanvas, 680);
    }
  );

  function getPadCoords(e: PointerEvent) {
    if (!padCanvas) return { x: 0, y: 0 };
    const rect = padCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * padCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * padCanvas.height,
    };
  }

  function onPadDown(e: PointerEvent) {
    if (!padCanvas) return;
    padCanvas.setPointerCapture(e.pointerId);
    drawing = true;
    setHasStroke(true);
    const ctx = padCanvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPadCoords(e);
    ctx.strokeStyle = inkColor();
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function onPadMove(e: PointerEvent) {
    if (!drawing || !padCanvas) return;
    const ctx = padCanvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPadCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function onPadUp() {
    drawing = false;
  }

  function clearPad() {
    if (!padCanvas) return;
    const ctx = padCanvas.getContext('2d');
    ctx?.clearRect(0, 0, padCanvas.width, padCanvas.height);
    setHasStroke(false);
  }

  function insertDrawnSignature() {
    if (!padCanvas || !hasStroke()) {
      toast.error('Desenhe sua assinatura primeiro.');
      return;
    }
    const dataUrl = padCanvas.toDataURL('image/png');
    const id = `sig-${Date.now()}`;
    setOverlays((prev) => [
      ...prev,
      {
        id,
        page: currentPage(),
        kind: 'image',
        x: 0.34,
        y: 0.42,
        w: 0.32,
        h: 0.12,
        dataUrl,
        mime: 'image/png',
      },
    ]);
    setSelectedId(id);
    toast.success('Assinatura adicionada — arraste para posicionar.');
  }

  function insertTypedSignature() {
    const name = typedSignature().trim();
    if (!name) {
      toast.error('Digite seu nome para gerar a assinatura.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = inkColor();
    ctx.font = 'italic 68px "Brush Script MT", "Segoe Script", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, canvas.width / 2, canvas.height / 2);

    const dataUrl = canvas.toDataURL('image/png');
    const id = `sig-${Date.now()}`;
    setOverlays((prev) => [
      ...prev,
      {
        id,
        page: currentPage(),
        kind: 'image',
        x: 0.32,
        y: 0.42,
        w: 0.36,
        h: 0.1,
        dataUrl,
        mime: 'image/png',
      },
    ]);
    setSelectedId(id);
    toast.success('Assinatura inserida — arraste para posicionar.');
  }

  function insertText() {
    const content = newText().trim();
    if (!content) {
      toast.error('Digite um texto para inserir.');
      return;
    }
    const id = `txt-${Date.now()}`;
    setOverlays((prev) => [
      ...prev,
      {
        id,
        page: currentPage(),
        kind: 'text',
        x: 0.2,
        y: 0.25,
        w: 0.42,
        h: 0.06,
        text: content,
        fontSize: textSize(),
        color: textColor(),
        bold: textBold(),
      },
    ]);
    setSelectedId(id);
  }

  function handleImageUpload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const aspect = img.width / Math.max(1, img.height);
        const w = 0.28;
        const h = Math.min(0.4, (w / aspect) * 0.75);
        const id = `img-${Date.now()}`;
        setOverlays((prev) => [
          ...prev,
          {
            id,
            page: currentPage(),
            kind: 'image',
            x: 0.36,
            y: 0.4,
            w,
            h,
            dataUrl,
            mime: file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png',
          },
        ]);
        setSelectedId(id);
        toast.success('Imagem inserida — arraste ou redimensione.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  function startDrag(item: OverlayItem, e: PointerEvent) {
    e.stopPropagation();
    setSelectedId(item.id);
    if (!stageBox) return;
    const rect = stageBox.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = item.x;
    const origY = item.y;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      setOverlays((prev) =>
        prev.map((o) =>
          o.id === item.id
            ? {
                ...o,
                x: Math.max(0, Math.min(1 - o.w, origX + dx)),
                y: Math.max(0, Math.min(1 - o.h, origY + dy)),
              }
            : o
        )
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startResize(item: OverlayItem, e: PointerEvent) {
    e.stopPropagation();
    if (!stageBox) return;
    const rect = stageBox.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = item.w;
    const origH = item.h;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      setOverlays((prev) =>
        prev.map((o) =>
          o.id === item.id
            ? {
                ...o,
                w: Math.max(0.06, Math.min(1 - o.x, origW + dx)),
                h: Math.max(0.03, Math.min(1 - o.y, origH + dy)),
              }
            : o
        )
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function removeOverlay(id: string) {
    setOverlays((prev) => prev.filter((o) => o.id !== id));
    if (selectedId() === id) setSelectedId(null);
  }

  async function saveSignedPdf() {
    const bytes = pdfBytes();
    if (!bytes) return;
    if (overlays().length === 0) {
      toast.error('Adicione ao menos uma assinatura, texto ou imagem antes de baixar.');
      return;
    }

    try {
      const pdfDoc = await PDFDocument.load(bytes);
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      for (const item of overlays()) {
        const page = pdfDoc.getPage(item.page - 1);
        const { width, height } = page.getSize();
        const x = item.x * width;
        const w = item.w * width;
        const h = item.h * height;
        const y = height - (item.y + item.h) * height;

        if (item.kind === 'image' && item.dataUrl) {
          const resp = await fetch(item.dataUrl);
          const imgBytes = new Uint8Array(await resp.arrayBuffer());
          const embedded =
            item.mime === 'image/jpeg'
              ? await pdfDoc.embedJpg(imgBytes)
              : await pdfDoc.embedPng(imgBytes);
          page.drawImage(embedded, { x, y, width: w, height: h });
        } else if (item.kind === 'text' && item.text) {
          const size = item.fontSize ?? 16;
          page.drawText(item.text, {
            x,
            y: height - item.y * height - size,
            size,
            font: item.bold ? fontBold : fontRegular,
            color: hexToRgb(item.color ?? '#1d1b18'),
            maxWidth: w,
          });
        }
      }

      const outBytes = await pdfDoc.save();
      const base = fileName().replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}-assinado.pdf`);
      toast.success('PDF assinado salvo com sucesso!');
    } catch (err) {
      toast.error('Erro ao salvar PDF', {
        description: err instanceof Error ? err.message : 'Erro inesperado.',
      });
    }
  }

  const pageOverlays = () =>
    overlays().filter((o) => o.page === currentPage());

  return (
    <div class="mx-auto max-w-6xl space-y-5">
      <ToolHeader
        eyebrow="05. Assinatura e Carimbos"
        title="Assinar e adicionar elementos"
        description="Desenhe ou digite sua assinatura, adicione textos coloridos ou imagens sobre qualquer página do PDF."
        badges={
          <TagPill tone="orange">
            <IconPen class="w-3 h-3" />
            Desenho • Texto • Imagem
          </TagPill>
        }
      />

      <Show
        when={pdfBytes()}
        fallback={
          <PdfDropzone
            title="Arraste o PDF para assinar"
            description="Posicione assinatura, textos e imagens com total privacidade"
            onFiles={handleFiles}
          />
        }
      >
        <div class="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 items-start">
          {/* Painel lateral tátil */}
          <div class="paper-card p-4 space-y-4">
            <SegmentedControl
              value={panelTab()}
              onValueChange={(v) => {
                if (v === 'sign' || v === 'text' || v === 'image')
                  setPanelTab(v);
              }}
              class="grid grid-cols-3 rounded-lg border border-[var(--line-strong)] bg-[var(--paper-2)] p-0.5 text-xs"
            >
              <SegmentedControlIndicator class="rounded-md border border-[var(--line-strong)] bg-[var(--sheet)] shadow-xs" />
              <SegmentedControlItem
                value="sign"
                class="relative z-10 flex items-center justify-center gap-1 py-1.5 font-semibold text-[var(--muted)] data-[checked]:font-bold data-[checked]:text-[var(--ink)] cursor-pointer"
              >
                <IconPen class="w-3.5 h-3.5" />
                Assinar
              </SegmentedControlItem>
              <SegmentedControlItem
                value="text"
                class="relative z-10 flex items-center justify-center gap-1 py-1.5 font-semibold text-[var(--muted)] data-[checked]:font-bold data-[checked]:text-[var(--ink)] cursor-pointer"
              >
                <IconType class="w-3.5 h-3.5" />
                Texto
              </SegmentedControlItem>
              <SegmentedControlItem
                value="image"
                class="relative z-10 flex items-center justify-center gap-1 py-1.5 font-semibold text-[var(--muted)] data-[checked]:font-bold data-[checked]:text-[var(--ink)] cursor-pointer"
              >
                <IconImage class="w-3.5 h-3.5" />
                Imagem
              </SegmentedControlItem>
            </SegmentedControl>

            <Show when={panelTab() === 'sign'}>
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <div class="inline-flex rounded-lg border border-[var(--line-strong)] bg-[var(--paper-2)] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSignMode('draw')}
                      class={[
                        'rounded-md px-2.5 py-1 font-bold cursor-pointer transition',
                        signMode() === 'draw'
                          ? 'border border-[var(--ink)] bg-[var(--card)] text-[var(--ink)]'
                          : 'text-[var(--muted)]',
                      ]}
                    >
                      Desenhar
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignMode('type')}
                      class={[
                        'rounded-md px-2.5 py-1 font-bold cursor-pointer transition',
                        signMode() === 'type'
                          ? 'border border-[var(--ink)] bg-[var(--card)] text-[var(--ink)]'
                          : 'text-[var(--muted)]',
                      ]}
                    >
                      Digitar
                    </button>
                  </div>

                  <div class="flex items-center gap-1.5">
                    {['#1d1b18', '#1d4ed8', '#dc2626'].map((c) => (
                      <button
                        type="button"
                        onClick={() => setInkColor(c)}
                        style={{ background: c }}
                        class={[
                          'h-5 w-5 rounded-full cursor-pointer border border-[var(--ink)] ring-offset-2 ring-offset-[var(--sheet)]',
                          {
                            'ring-2 ring-[var(--ink)]': inkColor() === c,
                          },
                        ]}
                        aria-label={`Cor ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <Show
                  when={signMode() === 'draw'}
                  fallback={
                    <div class="space-y-3">
                      <input
                        type="text"
                        value={typedSignature()}
                        onInput={(e) => setTypedSignature(e.currentTarget.value)}
                        placeholder="Digite seu nome..."
                        class="tactile-input w-full px-3 py-2 text-xs font-semibold"
                      />
                      <div
                        style={{
                          color: inkColor(),
                          'font-family': '"Brush Script MT", "Segoe Script", Georgia, serif',
                        }}
                        class="flex h-20 items-center justify-center rounded-lg border border-dashed border-[var(--line-strong)] bg-white px-3 text-3xl italic truncate"
                      >
                        {typedSignature().trim() || 'Sua assinatura'}
                      </div>
                      <PopButton
                        variant="green"
                        size="sm"
                        class="w-full"
                        onClick={insertTypedSignature}
                      >
                        Inserir assinatura na página
                      </PopButton>
                    </div>
                  }
                >
                  <canvas
                    ref={(el) => {
                      padCanvas = el;
                    }}
                    width={520}
                    height={200}
                    onPointerDown={onPadDown}
                    onPointerMove={onPadMove}
                    onPointerUp={onPadUp}
                    onPointerLeave={onPadUp}
                    class="w-full h-32 rounded-lg border border-dashed border-[var(--line-strong)] bg-white touch-none cursor-crosshair"
                  />

                  <div class="flex items-center gap-2">
                    <PopButton
                      variant="cream"
                      size="sm"
                      class="flex-1"
                      onClick={clearPad}
                    >
                      Limpar
                    </PopButton>
                    <PopButton
                      variant="green"
                      size="sm"
                      class="flex-1"
                      onClick={insertDrawnSignature}
                    >
                      Inserir
                    </PopButton>
                  </div>
                </Show>
              </div>
            </Show>

            <Show when={panelTab() === 'text'}>
              <div class="space-y-3">
                <textarea
                  rows={3}
                  value={newText()}
                  onInput={(e) => setNewText(e.currentTarget.value)}
                  placeholder="Digite o texto..."
                  class="tactile-input w-full p-2.5 text-xs font-medium"
                />
                <div class="flex items-center gap-1.5">
                  {QUICK_COLORS.map((c) => (
                    <button
                      type="button"
                      onClick={() => setTextColor(c)}
                      style={{ background: c }}
                      class={[
                        'h-5 w-5 rounded-full cursor-pointer border border-[var(--ink)]/50',
                        {
                          'ring-2 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--sheet)]':
                            textColor() === c,
                        },
                      ]}
                      aria-label={`Cor ${c}`}
                    />
                  ))}
                  <label
                    class="relative h-5 w-5 rounded-full border border-[var(--ink)] cursor-pointer shrink-0 overflow-hidden"
                    style={{
                      background:
                        'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ef4444)',
                    }}
                    title="Cor personalizada"
                  >
                    <input
                      type="color"
                      value={textColor()}
                      onInput={(e) => setTextColor(e.currentTarget.value)}
                      class="absolute inset-0 opacity-0 cursor-pointer"
                      aria-label="Cor personalizada"
                    />
                  </label>
                </div>
                <div class="flex items-center gap-3">
                  <label class="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
                    Tamanho
                    <input
                      type="number"
                      min="8"
                      max="72"
                      value={textSize()}
                      onInput={(e) =>
                        setTextSize(Number(e.currentTarget.value) || 14)
                      }
                      class="tactile-input w-16 px-2 py-1 text-xs font-semibold text-center"
                    />
                  </label>
                  <label class="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={textBold()}
                      onChange={(e) => setTextBold(e.currentTarget.checked)}
                    />
                    Negrito
                  </label>
                </div>
                <PopButton
                  variant="green"
                  size="sm"
                  class="w-full"
                  onClick={insertText}
                >
                  Inserir texto na página
                </PopButton>
              </div>
            </Show>

            <Show when={panelTab() === 'image'}>
              <div class="space-y-3">
                <p class="text-xs text-[var(--muted)]">
                  Envie um PNG ou JPG (carimbo, logotipo ou foto da assinatura) para posicionar no documento.
                </p>
                <label class="grid-canvas flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[var(--line-strong)] py-6 text-xs font-bold text-[var(--ink)] hover:border-[var(--ink)]">
                  <IconImage class="w-5 h-5" />
                  <span>Escolher imagem (PNG/JPG)</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={handleImageUpload}
                    class="hidden"
                  />
                </label>
              </div>
            </Show>

            {/* Editor ao vivo do texto selecionado */}
            <Show when={selectedOverlay()?.kind === 'text'}>
              <div class="border-t border-[var(--line)] pt-3 space-y-2.5">
                <div class="flex items-center justify-between">
                  <span class="eyebrow">Texto selecionado</span>
                  <button
                    type="button"
                    onClick={() => {
                      const id = selectedId();
                      if (id) removeOverlay(id);
                    }}
                    class="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--rust)] hover:underline cursor-pointer"
                  >
                    <IconTrash class="w-3 h-3" />
                    Excluir
                  </button>
                </div>
                <input
                  type="text"
                  value={selectedOverlay()?.text ?? ''}
                  onInput={(e) =>
                    updateSelected({ text: e.currentTarget.value })
                  }
                  class="tactile-input w-full px-2.5 py-1.5 text-xs font-semibold"
                />
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    {QUICK_COLORS.map((c) => (
                      <button
                        type="button"
                        onClick={() => updateSelected({ color: c })}
                        style={{ background: c }}
                        class={[
                          'h-5 w-5 rounded-full cursor-pointer border border-[var(--ink)]/50',
                          {
                            'ring-2 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--sheet)]':
                              selectedOverlay()?.color === c,
                          },
                        ]}
                        aria-label={`Cor do texto ${c}`}
                      />
                    ))}
                    <label
                      class="relative h-5 w-5 rounded-full border border-[var(--ink)] cursor-pointer shrink-0 overflow-hidden"
                      style={{
                        background:
                          'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ef4444)',
                      }}
                      title="Cor personalizada"
                    >
                      <input
                        type="color"
                        value={selectedOverlay()?.color ?? '#1d1b18'}
                        onInput={(e) =>
                          updateSelected({ color: e.currentTarget.value })
                        }
                        class="absolute inset-0 opacity-0 cursor-pointer"
                        aria-label="Cor personalizada do texto"
                      />
                    </label>
                  </div>
                  <input
                    type="number"
                    min="8"
                    max="72"
                    value={selectedOverlay()?.fontSize ?? 16}
                    onInput={(e) =>
                      updateSelected({
                        fontSize: Number(e.currentTarget.value) || 14,
                      })
                    }
                    class="tactile-input w-14 px-2 py-1 text-xs font-semibold text-center"
                  />
                </div>
              </div>
            </Show>

            <div class="border-t border-[var(--line)] pt-4 space-y-2.5">
              <PopButton
                variant="green"
                class="w-full"
                onClick={saveSignedPdf}
                disabled={overlays().length === 0}
              >
                <IconDownload class="w-4 h-4" />
                Baixar PDF ({overlays().length}{' '}
                {overlays().length === 1 ? 'item' : 'itens'})
              </PopButton>
              <PopButton
                variant="cream"
                size="sm"
                class="w-full"
                onClick={() => {
                  setPdfBytes(null);
                  setOverlays([]);
                }}
              >
                <IconUpload class="w-3.5 h-3.5" />
                Trocar PDF
              </PopButton>
            </div>
          </div>

          {/* Área de visualização e posicionamento sobre grade técnica */}
          <div class="space-y-3 min-w-0">
            <div class="paper-card flex items-center justify-between px-4 py-2.5 text-xs">
              <span class="truncate font-bold text-[var(--ink)]">
                {fileName()}
              </span>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage() <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Página anterior"
                  class="inline-flex items-center gap-1 rounded-md border border-[var(--line-strong)] bg-[var(--card)] px-2 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-35 cursor-pointer"
                >
                  <IconArrowLeft class="w-3.5 h-3.5" />
                  Anterior
                </button>
                <span class="tabular-nums font-bold text-[var(--muted)] px-1.5">
                  {currentPage()} / {pageCount()}
                </span>
                <button
                  type="button"
                  disabled={currentPage() >= pageCount()}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(pageCount(), p + 1))
                  }
                  aria-label="Próxima página"
                  class="inline-flex items-center gap-1 rounded-md border border-[var(--line-strong)] bg-[var(--card)] px-2 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-35 cursor-pointer"
                >
                  Próxima
                  <IconArrowRight class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div class="grid-canvas flex justify-center overflow-auto rounded-xl border border-[var(--line)] p-3 sm:p-6">
              <div
                ref={(el) => {
                  stageBox = el;
                }}
                onPointerDown={() => setSelectedId(null)}
                class="relative inline-block max-w-full border border-[var(--line-strong)] shadow-lg bg-white select-none"
              >
                <canvas
                  ref={(el) => {
                    pageCanvas = el;
                  }}
                  class="block max-w-full !h-auto"
                />

                <For each={pageOverlays()}>
                  {(item) => {
                    const active = () => selectedId() === item.id;
                    return (
                      <div
                        onPointerDown={(e) => startDrag(item, e)}
                        style={{
                          left: `${item.x * 100}%`,
                          top: `${item.y * 100}%`,
                          width: `${item.w * 100}%`,
                          height: `${item.h * 100}%`,
                        }}
                        class={[
                          'absolute cursor-move rounded',
                          active()
                            ? 'ring-2 ring-blue-600 bg-blue-500/5'
                            : 'hover:ring-1 hover:ring-blue-500/70',
                        ]}
                      >
                        <Show when={item.kind === 'image'}>
                          <img
                            src={item.dataUrl}
                            alt="Elemento inserido"
                            draggable={false}
                            class="h-full w-full object-contain pointer-events-none"
                          />
                        </Show>
                        <Show when={item.kind === 'text'}>
                          <div
                            style={{
                              color: item.color,
                              'font-size': `${item.fontSize ?? 16}px`,
                              'font-weight': item.bold ? '700' : '400',
                              'line-height': '1.2',
                            }}
                            class="h-full w-full overflow-hidden whitespace-pre-wrap font-sans"
                          >
                            {item.text}
                          </div>
                        </Show>

                        <Show when={active()}>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => removeOverlay(item.id)}
                            title="Remover"
                            class="absolute -top-2.5 -right-2.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--orange)] text-[var(--ink)] shadow cursor-pointer"
                          >
                            <IconClose class="w-3 h-3" />
                          </button>
                          <div
                            onPointerDown={(e) => startResize(item, e)}
                            title="Redimensionar"
                            class="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-full border-2 border-blue-600 bg-white cursor-nwse-resize"
                          />
                        </Show>
                      </div>
                    );
                  }}
                </For>
              </div>
            </div>

            <Show when={thumbs().length > 1}>
              <div class="paper-card flex items-center gap-2 overflow-x-auto no-scrollbar p-2">
                <For each={thumbs()}>
                  {(thumb) => {
                    const isActive = () => currentPage() === thumb.pageNumber;
                    return (
                      <button
                        type="button"
                        onClick={() => setCurrentPage(thumb.pageNumber)}
                        class={
                          isActive()
                            ? 'flex shrink-0 flex-col items-center gap-1 rounded-lg border-[1.5px] border-[var(--ink)] bg-[var(--green-tile)] p-1 shadow-[1.5px_2px_0_var(--ink)] cursor-pointer'
                            : 'flex shrink-0 flex-col items-center gap-1 rounded-lg border border-transparent hover:border-[var(--line-strong)] p-1 cursor-pointer'
                        }
                      >
                        <img
                          src={thumb.dataUrl}
                          alt={`Página ${thumb.pageNumber}`}
                          class="h-16 w-12 rounded bg-white object-contain border border-[var(--line)]"
                        />
                        <span class="text-[10px] font-bold text-[var(--ink)]">
                          Pág {thumb.pageNumber}
                        </span>
                      </button>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>
        </div>
      </Show>
    </div>
  );
}
