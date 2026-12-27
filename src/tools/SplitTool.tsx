import { createMemo, createSignal, For, Show } from 'solid-js';
import { PDFDocument } from 'pdf-lib';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { toast } from '@ui-sdk/solid/toast';
import { PdfDropzone } from '../components/PdfDropzone';
import { PopButton, TagPill, ToolHeader } from '../components/DesignPrimitives';
import {
  IconCheck,
  IconDownload,
  IconSplit,
  IconUpload,
} from '../components/Icons';
import {
  downloadBytes,
  parsePageRanges,
  renderAllThumbnails,
  type RenderedPage,
} from '../utils/pdf-helpers';

export function SplitTool() {
  const [fileName, setFileName] = createSignal('');
  const [pdfBytes, setPdfBytes] = createSignal<Uint8Array | null>(null);
  const [pages, setPages] = createSignal<RenderedPage[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [mode, setMode] = createSignal<'select' | 'range'>('select');
  const [selectedSet, setSelectedSet] = createSignal<number[]>([]);
  const [rangeText, setRangeText] = createSignal('');

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const thumbs = await renderAllThumbnails(bytes, 190);
      setPdfBytes(bytes);
      setFileName(file.name);
      setPages(thumbs);
      setSelectedSet(thumbs.length > 0 ? [1] : []);
      setRangeText(thumbs.length > 1 ? `1-${Math.min(2, thumbs.length)}` : '1');
      toast.success('PDF carregado', {
        description: `${thumbs.length} ${thumbs.length === 1 ? 'página encontrada' : 'páginas encontradas'}.`,
      });
    } catch {
      toast.error('Não foi possível abrir o PDF', {
        description: 'Verifique se o arquivo é válido e não possui senha.',
      });
    } finally {
      setLoading(false);
    }
  }

  const activePages = createMemo(() => {
    if (mode() === 'range') {
      return parsePageRanges(rangeText(), pages().length);
    }
    return [...selectedSet()].sort((a, b) => a - b);
  });

  function togglePage(pageNum: number) {
    if (mode() === 'range') setMode('select');
    setSelectedSet((prev) =>
      prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b)
    );
  }

  function selectAll() {
    setMode('select');
    setSelectedSet(pages().map((p) => p.pageNumber));
  }

  function selectOdd() {
    setMode('select');
    setSelectedSet(
      pages()
        .map((p) => p.pageNumber)
        .filter((n) => n % 2 === 1)
    );
  }

  function selectEven() {
    setMode('select');
    setSelectedSet(
      pages()
        .map((p) => p.pageNumber)
        .filter((n) => n % 2 === 0)
    );
  }

  async function extractAndDownload() {
    const bytes = pdfBytes();
    const chosen = activePages();
    if (!bytes || chosen.length === 0) {
      toast.error('Selecione ao menos uma página para extrair.');
      return;
    }

    try {
      const src = await PDFDocument.load(bytes);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(
        src,
        chosen.map((p) => p - 1)
      );
      for (const p of copied) outDoc.addPage(p);
      const outBytes = await outDoc.save();
      const base = fileName().replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}-extraido.pdf`);
      toast.success('PDF extraído com sucesso!', {
        description: `${chosen.length} ${chosen.length === 1 ? 'página extraída' : 'páginas extraídas'}.`,
      });
    } catch (err) {
      toast.error('Erro ao extrair páginas', {
        description: err instanceof Error ? err.message : 'Erro inesperado.',
      });
    }
  }

  return (
    <div class="mx-auto max-w-5xl space-y-5">
      <ToolHeader
        eyebrow="03. Extração Precisa"
        title="Dividir e extrair páginas"
        description="Clique nas páginas que deseja manter ou informe um intervalo (ex.: 1-3, 5) para gerar um novo PDF."
        badges={
          <TagPill tone="violet">
            <IconSplit class="w-3 h-3" />
            Intervalo ou clique
          </TagPill>
        }
      />

      <Show
        when={pages().length > 0}
        fallback={
          <PdfDropzone
            title={loading() ? 'Renderizando páginas...' : 'Arraste seu PDF aqui'}
            description="Visualize as páginas e extraia somente o que precisar"
            onFiles={handleFiles}
          />
        }
      >
        <div class="paper-card flex flex-wrap items-center justify-between gap-3 p-3">
          <div class="flex flex-wrap items-center gap-3">
            <SegmentedControl
              value={mode()}
              onValueChange={(v) => {
                if (v === 'select' || v === 'range') setMode(v);
              }}
              class="inline-flex rounded-lg border border-[var(--line-strong)] bg-[var(--paper-2)] p-0.5 text-xs"
            >
              <SegmentedControlIndicator class="rounded-md border border-[var(--line-strong)] bg-[var(--sheet)] shadow-xs" />
              <SegmentedControlItem
                value="select"
                class="relative z-10 px-3 py-1.5 font-semibold text-[var(--muted)] data-[checked]:font-bold data-[checked]:text-[var(--ink)] cursor-pointer"
              >
                Clicar nas páginas
              </SegmentedControlItem>
              <SegmentedControlItem
                value="range"
                class="relative z-10 px-3 py-1.5 font-semibold text-[var(--muted)] data-[checked]:font-bold data-[checked]:text-[var(--ink)] cursor-pointer"
              >
                Por intervalo
              </SegmentedControlItem>
            </SegmentedControl>

            <Show
              when={mode() === 'range'}
              fallback={
                <div class="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={selectAll}
                    class="rounded-md border border-[var(--line-strong)] bg-[var(--card)] px-2.5 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] cursor-pointer"
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={selectOdd}
                    class="rounded-md border border-[var(--line-strong)] bg-[var(--card)] px-2.5 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] cursor-pointer"
                  >
                    Ímpares
                  </button>
                  <button
                    type="button"
                    onClick={selectEven}
                    class="rounded-md border border-[var(--line-strong)] bg-[var(--card)] px-2.5 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] cursor-pointer"
                  >
                    Pares
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSet([])}
                    class="rounded-md border border-[var(--line)] bg-transparent px-2.5 py-1 font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              }
            >
              <input
                type="text"
                value={rangeText()}
                onInput={(e) => setRangeText(e.currentTarget.value)}
                placeholder="Ex: 1-3, 5, 8-10"
                class="tactile-input w-48 px-3 py-1.5 text-xs font-semibold"
              />
            </Show>
          </div>

          <div class="flex items-center gap-2">
            <PopButton
              variant="cream"
              size="sm"
              onClick={() => {
                setPages([]);
                setPdfBytes(null);
              }}
            >
              <IconUpload class="w-3.5 h-3.5" />
              Trocar PDF
            </PopButton>
            <PopButton
              variant="green"
              size="sm"
              disabled={activePages().length === 0}
              onClick={extractAndDownload}
            >
              <IconDownload class="w-3.5 h-3.5" />
              Extrair ({activePages().length})
            </PopButton>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          <For each={pages()}>
            {(page) => {
              const isSelected = () => activePages().includes(page.pageNumber);
              return (
                <button
                  type="button"
                  onClick={() => togglePage(page.pageNumber)}
                  class={
                    isSelected()
                      ? 'group relative flex flex-col items-center rounded-xl border border-[var(--ink)] bg-[var(--green-tile)] p-2.5 text-left shadow-sm transition cursor-pointer'
                      : 'paper-card group relative flex flex-col items-center p-2.5 text-left transition hover:border-[var(--line-strong)] cursor-pointer'
                  }
                >
                  <div class="relative w-full aspect-[3/4] overflow-hidden rounded-lg border border-[var(--line)] bg-white flex items-center justify-center">
                    <img
                      src={page.dataUrl}
                      alt={`Página ${page.pageNumber}`}
                      class="max-h-full max-w-full object-contain"
                    />
                    <span
                      class={
                        isSelected()
                          ? 'absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--green)] text-[var(--ink)] transition'
                          : 'absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--card)]/90 transition'
                      }
                    >
                      <Show when={isSelected()}>
                        <IconCheck class="w-3 h-3" />
                      </Show>
                    </span>
                  </div>
                  <span class="mt-2 text-xs font-bold text-[var(--ink)]">
                    Página {page.pageNumber}
                  </span>
                </button>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
