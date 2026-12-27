import { createSignal, For, Show } from 'solid-js';
import { degrees, PDFDocument } from 'pdf-lib';
import { toast } from '@ui-sdk/solid/toast';
import { PdfDropzone } from '../components/PdfDropzone';
import { PopButton, TagPill, ToolHeader } from '../components/DesignPrimitives';
import {
  IconArrowLeft,
  IconArrowRight,
  IconDownload,
  IconGrid,
  IconRefresh,
  IconRotateLeft,
  IconRotateRight,
  IconTrash,
  IconUpload,
} from '../components/Icons';
import {
  downloadBytes,
  renderAllThumbnails,
  type RenderedPage,
} from '../utils/pdf-helpers';

interface PageState extends RenderedPage {
  uid: string;
  rotation: number; // 0, 90, 180, 270
}

export function OrganizeTool() {
  const [fileName, setFileName] = createSignal('');
  const [pdfBytes, setPdfBytes] = createSignal<Uint8Array | null>(null);
  const [originalPages, setOriginalPages] = createSignal<PageState[]>([]);
  const [pages, setPages] = createSignal<PageState[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [dragIndex, setDragIndex] = createSignal<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = createSignal<number | null>(null);

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const thumbs = await renderAllThumbnails(bytes, 200);
      const initial: PageState[] = thumbs.map((t) => ({
        ...t,
        uid: `p-${t.pageNumber}`,
        rotation: 0,
      }));
      setPdfBytes(bytes);
      setFileName(file.name);
      setOriginalPages(initial);
      setPages(initial);
      toast.success('PDF pronto para organizar', {
        description: `${thumbs.length} páginas carregadas. Arraste os cartões para reordenar.`,
      });
    } catch {
      toast.error('Erro ao carregar PDF', {
        description: 'Verifique se o arquivo é válido e não possui senha.',
      });
    } finally {
      setLoading(false);
    }
  }

  function movePage(from: number, to: number) {
    setPages((prev) => {
      if (from < 0 || to < 0 || from >= prev.length || to >= prev.length || from === to)
        return prev;
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  }

  function rotatePage(uid: string, delta: -90 | 90) {
    setPages((prev) =>
      prev.map((p) =>
        p.uid === uid ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p
      )
    );
  }

  function rotateAll(delta: -90 | 90) {
    setPages((prev) =>
      prev.map((p) => ({ ...p, rotation: (p.rotation + delta + 360) % 360 }))
    );
  }

  function removePage(uid: string) {
    setPages((prev) => prev.filter((p) => p.uid !== uid));
  }

  function resetAll() {
    setPages(originalPages().map((p) => ({ ...p, rotation: 0 })));
    toast('Alterações restauradas');
  }

  async function saveOrganized() {
    const bytes = pdfBytes();
    const list = pages();
    if (!bytes || list.length === 0) {
      toast.error('Mantenha pelo menos uma página para salvar.');
      return;
    }

    try {
      const src = await PDFDocument.load(bytes);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(
        src,
        list.map((p) => p.pageNumber - 1)
      );

      copied.forEach((page, i) => {
        const extra = list[i].rotation;
        if (extra !== 0) {
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + extra) % 360));
        }
        outDoc.addPage(page);
      });

      const outBytes = await outDoc.save();
      const base = fileName().replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}-organizado.pdf`);
      toast.success('PDF organizado salvo!', {
        description: `${list.length} ${list.length === 1 ? 'página salva' : 'páginas salvas'}.`,
      });
    } catch (err) {
      toast.error('Erro ao salvar PDF', {
        description: err instanceof Error ? err.message : 'Erro inesperado.',
      });
    }
  }

  return (
    <div class="mx-auto max-w-5xl space-y-5">
      <ToolHeader
        eyebrow="04. Estrutura do Documento"
        title="Organizar, girar e excluir páginas"
        description="Arraste os cartões para reordenar, gire em 90° ou remova páginas antes de baixar o novo arquivo."
        badges={
          <TagPill tone="green">
            <IconGrid class="w-3 h-3" />
            Arraste e solte
          </TagPill>
        }
      />

      <Show
        when={originalPages().length > 0}
        fallback={
          <PdfDropzone
            title={loading() ? 'Renderizando miniaturas...' : 'Arraste seu PDF aqui'}
            description="Visualize todas as páginas lado a lado para reorganizar"
            onFiles={handleFiles}
          />
        }
      >
        <div class="paper-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div class="text-xs text-[var(--muted)]">
            <span class="font-bold text-[var(--ink)]">{fileName()}</span> •{' '}
            {pages().length} de {originalPages().length} páginas ativas
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <PopButton variant="cream" size="sm" onClick={() => rotateAll(90)}>
              <IconRotateRight class="w-3.5 h-3.5" />
              Girar todas
            </PopButton>
            <PopButton variant="cream" size="sm" onClick={resetAll}>
              <IconRefresh class="w-3.5 h-3.5" />
              Restaurar
            </PopButton>
            <PopButton
              variant="cream"
              size="sm"
              onClick={() => {
                setOriginalPages([]);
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
              disabled={pages().length === 0}
              onClick={saveOrganized}
            >
              <IconDownload class="w-3.5 h-3.5" />
              Salvar PDF
            </PopButton>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          <For each={pages()}>
            {(page, index) => (
              <div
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
                  if (from !== null) movePage(from, index());
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                class={
                  dragOverIndex() === index()
                    ? 'flex flex-col rounded-xl border-[1.5px] border-[var(--ink)] bg-[var(--green-tile)] p-2.5 shadow-[2px_3px_0_var(--ink)] transition cursor-grab active:cursor-grabbing'
                    : 'paper-card flex flex-col p-2.5 transition hover:border-[var(--ink)] cursor-grab active:cursor-grabbing'
                }
              >
                <div class="relative w-full aspect-[3/4] overflow-hidden rounded-lg border border-[var(--line)] bg-white flex items-center justify-center p-2">
                  <img
                    src={page.dataUrl}
                    alt={`Página ${page.pageNumber}`}
                    draggable={false}
                    style={{
                      transform: `rotate(${page.rotation}deg)${page.rotation % 180 !== 0 ? ' scale(0.75)' : ''}`,
                      transition: 'transform 160ms ease',
                    }}
                    class="max-h-full max-w-full object-contain"
                  />
                  <span class="absolute top-2 left-2 rounded-md border border-[var(--ink)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                    #{index() + 1}
                  </span>
                  <Show when={page.rotation !== 0}>
                    <span class="absolute top-2 right-2 rounded-md border border-[var(--ink)] bg-[var(--violet)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink)]">
                      {page.rotation}°
                    </span>
                  </Show>
                </div>

                <div class="mt-2.5 flex items-center justify-between gap-1">
                  <div class="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={index() === 0}
                      onClick={() => movePage(index(), index() - 1)}
                      title="Mover para esquerda"
                      aria-label="Mover para esquerda"
                      class="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <IconArrowLeft class="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index() === pages().length - 1}
                      onClick={() => movePage(index(), index() + 1)}
                      title="Mover para direita"
                      aria-label="Mover para direita"
                      class="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <IconArrowRight class="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div class="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => rotatePage(page.uid, -90)}
                      title="Girar 90° esquerda"
                      aria-label="Girar 90° esquerda"
                      class="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconRotateLeft class="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotatePage(page.uid, 90)}
                      title="Girar 90° direita"
                      aria-label="Girar 90° direita"
                      class="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconRotateRight class="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePage(page.uid)}
                      title="Excluir página"
                      aria-label="Excluir página"
                      class="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--orange)]/60 hover:text-[var(--rust)] cursor-pointer"
                    >
                      <IconTrash class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
