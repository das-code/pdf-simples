import { createSignal, For, Show } from 'solid-js';
import { PDFDocument } from 'pdf-lib';
import { toast } from '@ui-sdk/solid/toast';
import { PdfDropzone } from '../components/PdfDropzone';
import { PopButton, TagPill, ToolHeader } from '../components/DesignPrimitives';
import {
  IconArrowDown,
  IconArrowUp,
  IconDownload,
  IconGrip,
  IconMerge,
  IconTrash,
} from '../components/Icons';
import {
  downloadBytes,
  formatFileSize,
  renderFirstPageThumbnail,
} from '../utils/pdf-helpers';

interface MergeItem {
  id: string;
  file: File;
  bytes: Uint8Array;
  pageCount: number;
  thumbnailUrl: string;
}

export function MergeTool() {
  const [items, setItems] = createSignal<MergeItem[]>([]);
  const [dragIndex, setDragIndex] = createSignal<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = createSignal<number | null>(null);
  const [outputName, setOutputName] = createSignal('pdf-juntado');

  async function addFiles(files: File[]) {
    const loaded: MergeItem[] = [];
    for (const file of files) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { pageCount, thumbnailUrl } = await renderFirstPageThumbnail(
          bytes,
          84
        );
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file,
          bytes,
          pageCount,
          thumbnailUrl,
        });
      } catch {
        toast.error(`Erro ao ler ${file.name}`, {
          description: 'Verifique se o PDF não está corrompido ou protegido por senha.',
        });
      }
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded]);
      toast.success(
        loaded.length === 1
          ? '1 PDF adicionado'
          : `${loaded.length} PDFs adicionados`
      );
    }
  }

  function move(from: number, to: number) {
    setItems((prev) => {
      if (from < 0 || to < 0 || from >= prev.length || to >= prev.length || from === to)
        return prev;
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  }

  function remove(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function mergeAndDownload() {
    const list = items();
    if (list.length < 2) {
      toast.error('Adicione pelo menos 2 PDFs para juntar.');
      return;
    }

    try {
      const merged = await PDFDocument.create();
      for (const item of list) {
        const src = await PDFDocument.load(item.bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        for (const page of copied) merged.addPage(page);
      }
      const out = await merged.save();
      downloadBytes(out, outputName().trim() || 'pdf-juntado');
      toast.success('PDFs juntados com sucesso!', {
        description: `${merged.getPageCount()} páginas combinadas.`,
      });
    } catch (err) {
      toast.error('Falha ao juntar PDFs', {
        description: err instanceof Error ? err.message : 'Erro inesperado.',
      });
    }
  }

  const totalPages = () =>
    items().reduce((acc, item) => acc + item.pageCount, 0);

  return (
    <div class="mx-auto max-w-3xl space-y-5">
      <ToolHeader
        eyebrow="02. Combinar Documentos"
        title="Juntar PDFs"
        description="Adicione dois ou mais arquivos, arraste para ajustar a ordem e combine tudo em um único documento."
        badges={
          <TagPill tone="sky">
            <IconMerge class="w-3 h-3" />
            Múltiplos arquivos
          </TagPill>
        }
      />

      <PdfDropzone
        title={
          items().length > 0
            ? 'Adicionar mais PDFs à fila'
            : 'Arraste seus PDFs aqui'
        }
        description="Selecione vários arquivos de uma vez • Processado 100% no navegador"
        multiple
        compact={items().length > 0}
        onFiles={addFiles}
      />

      <Show when={items().length > 0}>
        <div class="paper-card overflow-hidden">
          <div class="flex items-center justify-between border-b border-[var(--line)] bg-[var(--card-2)] px-4 py-2.5 text-xs text-[var(--muted)]">
            <span class="font-semibold">
              {items().length} {items().length === 1 ? 'arquivo' : 'arquivos'} •{' '}
              {totalPages()} {totalPages() === 1 ? 'página no total' : 'páginas no total'}
            </span>
            <button
              type="button"
              onClick={() => setItems([])}
              class="inline-flex items-center gap-1 font-semibold text-[var(--muted)] hover:text-[var(--rust)] cursor-pointer"
            >
              <IconTrash class="w-3.5 h-3.5" />
              Limpar lista
            </button>
          </div>

          <ul class="divide-y divide-[var(--line)]">
            <For each={items()}>
              {(item, index) => (
                <li
                  draggable="true"
                  onDragStart={() => setDragIndex(index())}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIndex(index());
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex() === index()) setDragOverIndex(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = dragIndex();
                    if (from !== null) move(from, index());
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  class={[
                    'flex items-center justify-between gap-3 px-4 py-3 transition-colors',
                    dragOverIndex() === index()
                      ? 'bg-[var(--green-tile)]'
                      : 'hover:bg-[var(--card)]',
                  ]}
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <span
                      class="text-[var(--muted)] cursor-grab active:cursor-grabbing"
                      title="Arraste para reordenar"
                    >
                      <IconGrip class="w-4 h-4" />
                    </span>

                    <div class="relative h-12 w-9 shrink-0 overflow-hidden rounded-md border border-[var(--line-strong)] bg-white flex items-center justify-center">
                      <img
                        src={item.thumbnailUrl}
                        alt={`Prévia de ${item.file.name}`}
                        class="h-full w-full object-cover"
                      />
                      <span class="absolute bottom-0.5 right-0.5 rounded bg-[var(--green)] border border-[var(--ink)] px-1 text-[9px] font-extrabold text-[var(--ink)]">
                        {index() + 1}
                      </span>
                    </div>

                    <div class="min-w-0">
                      <p class="truncate text-xs sm:text-sm font-bold text-[var(--ink)]">
                        {item.file.name}
                      </p>
                      <p class="text-[11px] text-[var(--muted)]">
                        {item.pageCount}{' '}
                        {item.pageCount === 1 ? 'página' : 'páginas'} •{' '}
                        {formatFileSize(item.file.size)}
                      </p>
                    </div>
                  </div>

                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={index() === 0}
                      onClick={() => move(index(), index() - 1)}
                      title="Mover para cima"
                      aria-label="Mover para cima"
                      class="rounded-md border border-transparent p-1.5 text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--card)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <IconArrowUp class="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index() === items().length - 1}
                      onClick={() => move(index(), index() + 1)}
                      title="Mover para baixo"
                      aria-label="Mover para baixo"
                      class="rounded-md border border-transparent p-1.5 text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--card)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <IconArrowDown class="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      title="Remover arquivo"
                      aria-label="Remover arquivo"
                      class="rounded-md border border-transparent p-1.5 text-[var(--muted)] hover:border-[var(--rust)] hover:bg-[var(--orange)]/50 hover:text-[var(--rust)] cursor-pointer"
                    >
                      <IconTrash class="w-4 h-4" />
                    </button>
                  </div>
                </li>
              )}
            </For>
          </ul>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <label class="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
            <span>Arquivo final:</span>
            <div class="tactile-input flex items-center px-2.5 py-1.5">
              <input
                type="text"
                value={outputName()}
                onInput={(e) => setOutputName(e.currentTarget.value)}
                class="w-40 bg-transparent text-xs font-semibold text-[var(--ink)] outline-none"
              />
              <span class="text-[var(--muted)]">.pdf</span>
            </div>
          </label>

          <PopButton
            variant="green"
            disabled={items().length < 2}
            onClick={mergeAndDownload}
          >
            <IconDownload class="w-4 h-4" />
            Juntar e baixar PDF
          </PopButton>
        </div>
      </Show>
    </div>
  );
}
