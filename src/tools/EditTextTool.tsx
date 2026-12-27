import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { toast } from '@ui-sdk/solid/toast';
import { PdfDropzone } from '../components/PdfDropzone';
import { TagPill, ToolHeader } from '../components/DesignPrimitives';
import {
  IconAlignCenter,
  IconAlignJustify,
  IconAlignLeft,
  IconAlignRight,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconBold,
  IconClose,
  IconCopy,
  IconCursor,
  IconDownload,
  IconFlipH,
  IconFlipV,
  IconImage,
  IconItalic,
  IconLayers,
  IconListBullet,
  IconListNumber,
  IconMaximize,
  IconRedo,
  IconRotateLeft,
  IconRotateRight,
  IconSearch,
  IconShield,
  IconSidebar,
  IconStrike,
  IconTrash,
  IconType,
  IconUnderline,
  IconUndo,
  IconUpload,
  IconZoomIn,
  IconZoomOut,
} from '../components/Icons';
import {
  loadPdfPageStack,
  type RenderedPage,
} from '../utils/pdf-helpers';

interface EditCoreModule {
  openFile: (file: File) => Promise<void>;
  engineReady: Promise<boolean>;
  setZoom: (z: number) => void;
  getZoom: () => number;
  fitZoom: () => void;
  goToPage: (index: number) => void;
  endEdit: (commit?: boolean) => void;
  saveFile: () => Promise<void>;
}

let cachedModule: EditCoreModule | null = null;

const PAGE_GAP = 20;

const TEXT_COLORS = [
  // Linha 1: Escuros e base
  '#000000', '#374151', '#991b1b', '#9a3412', '#854d0e', '#166534', '#1e40af', '#5b21b6',
  // Linha 2: Principais
  '#52525b', '#71717a', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#2563eb', '#7c3aed',
  // Linha 3: Claros e branco
  '#a1a1aa', '#ffffff', '#f87171', '#fb923c', '#facc15', '#4ade80', '#60a5fa', '#c084fc',
];

export function EditTextTool() {
  const [hasDoc, setHasDoc] = createSignal(false);
  const [loading, setLoading] = createSignal(false);
  const [fileName, setFileName] = createSignal('');
  const [thumbsOpen, setThumbsOpen] = createSignal(true);
  const [pages, setPages] = createSignal<RenderedPage[]>([]);
  const [thumbsLoading, setThumbsLoading] = createSignal(false);
  const [activePage, setActivePage] = createSignal(0);
  const [zoom, setZoomSignal] = createSignal(1);
  const [textColor, setTextColor] = createSignal('#111827');
  const [colorMenuOpen, setColorMenuOpen] = createSignal(false);
  const [colorMenuPos, setColorMenuPos] = createSignal({ top: 0, left: 0 });
  let colorTriggerEl: HTMLButtonElement | undefined;
  let stackAbort: AbortController | null = null;
  let suppressScrollSyncUntil = 0;

  // Calcula o deslocamento vertical exato da página ativa dentro da pilha contínua
  const activeSlotTop = createMemo(() => {
    const list = pages();
    const cur = activePage();
    const z = zoom();
    let top = 0;
    for (let i = 0; i < cur && i < list.length; i++) {
      top += Math.round(list[i].height * z) + PAGE_GAP;
    }
    return top;
  });

  function scrollToPageSlot(index: number, smooth = true) {
    const stage = document.getElementById('stage');
    if (!stage) return;
    const list = pages();
    const z = zoom();
    let targetTop = 0;
    for (let i = 0; i < index && i < list.length; i++) {
      targetTop += Math.round(list[i].height * z) + PAGE_GAP;
    }
    suppressScrollSyncUntil = performance.now() + 500;
    stage.scrollTo({
      top: Math.max(0, targetTop),
      behavior: smooth ? 'smooth' : 'instant',
    });
  }

  onSettled(() => {
    if (window.innerWidth < 768) {
      setThumbsOpen(false);
    }

    const onPageChange = (e: Event) => {
      const detail = (e as CustomEvent<{ index: number; count?: number }>).detail;
      if (detail && typeof detail.index === 'number') {
        setActivePage(detail.index);
        window.requestAnimationFrame(() => {
          document
            .querySelector('#text-editor-app .thumbs-rail [aria-current="page"]')
            ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }
    };

    const onZoomChange = (e: Event) => {
      const detail = (e as CustomEvent<{ zoom: number }>).detail;
      if (detail && typeof detail.zoom === 'number' && detail.zoom > 0) {
        setZoomSignal(detail.zoom);
      }
    };

    const onPageSnapshot = (e: Event) => {
      const detail = (e as CustomEvent<{ index: number; dataUrl: string }>).detail;
      if (!detail || typeof detail.index !== 'number' || !detail.dataUrl) return;
      setPages((prev) =>
        prev.map((pg, idx) =>
          idx === detail.index ? { ...pg, dataUrl: detail.dataUrl } : pg
        )
      );
    };

    const onDocLoaded = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          bytes: Uint8Array;
          name: string;
          pageCount?: number;
          index: number;
        }>
      ).detail;
      if (!detail?.bytes) return;
      setFileName(detail.name || '');
      setActivePage(detail.index || 0);
      if (cachedModule) {
        setZoomSignal(cachedModule.getZoom());
      }

      stackAbort?.abort();
      stackAbort = new AbortController();
      const ctrl = stackAbort;
      setThumbsLoading(true);
      void loadPdfPageStack(
        detail.bytes,
        (initialPages) => {
          setPages(initialPages);
          setThumbsLoading(false);
        },
        (idx, dataUrl) => {
          setPages((prev) =>
            prev.map((pg, i) => (i === idx ? { ...pg, dataUrl } : pg))
          );
        },
        680,
        ctrl.signal
      ).catch(() => {
        setThumbsLoading(false);
      });
    };

    // Sincroniza clique nos botões Prev / Next com o scroll da pilha contínua
    const prevBtn = document.getElementById('prev');
    const nextBtn = document.getElementById('next');
    const onPrevClick = () => {
      const target = Math.max(0, activePage() - 1);
      window.requestAnimationFrame(() => scrollToPageSlot(target, true));
    };
    const onNextClick = () => {
      const target = Math.min(Math.max(0, pages().length - 1), activePage() + 1);
      window.requestAnimationFrame(() => scrollToPageSlot(target, true));
    };
    prevBtn?.addEventListener('click', onPrevClick);
    nextBtn?.addEventListener('click', onNextClick);

    let resizeTimer = 0;
    const onResize = () => {
      if (!hasDoc() || !cachedModule) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        cachedModule?.fitZoom();
      }, 160);
    };

    const onColorChange = (e: Event) => {
      const hex = (e as CustomEvent<string>).detail;
      if (typeof hex === 'string' && hex.startsWith('#')) {
        setTextColor(hex);
      }
    };

    const onDocPointerDown = (e: MouseEvent) => {
      if (!colorMenuOpen()) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('.color-popover') || t?.closest('.color-trigger')) return;
      setColorMenuOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && colorMenuOpen()) {
        setColorMenuOpen(false);
        return;
      }
      if (!hasDoc() || !cachedModule) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl?.isContentEditable ||
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'PageDown' && activePage() < pages().length - 1) {
        e.preventDefault();
        const next = activePage() + 1;
        cachedModule.goToPage(next);
        scrollToPageSlot(next, true);
      } else if (e.key === 'PageUp' && activePage() > 0) {
        e.preventDefault();
        const prev = activePage() - 1;
        cachedModule.goToPage(prev);
        scrollToPageSlot(prev, true);
      }
    };

    // Scroll contínuo estilo Word / Google Docs + Pinch-to-Zoom fluido
    const stage = document.getElementById('stage');
    const pagesStack = document.getElementById('pagesStack');
    let scrollSyncTimer = 0;
    let commitTimer = 0;
    let gestureScale = 1;
    let gestureActive = false;
    let focusX = 0;
    let focusY = 0;

    // Detecta qual página está centralizada na tela durante o scroll contínuo
    const syncActivePageFromScroll = () => {
      if (!hasDoc() || !cachedModule || !stage || gestureActive) return;
      if (performance.now() < suppressScrollSyncUntil) return;
      const list = pages();
      if (list.length <= 1) return;

      // Não interrompe enquanto o usuário está digitando dentro de um parágrafo
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.closest?.('#overlay .editor')) return;

      const stageRect = stage.getBoundingClientRect();
      const midY = stageRect.top + stageRect.height * 0.45;
      const slots = stage.querySelectorAll<HTMLElement>('[data-page-slot]');
      let bestIdx = activePage();
      let bestDist = Infinity;

      slots.forEach((slot) => {
        const idx = Number(slot.dataset.pageSlot);
        const r = slot.getBoundingClientRect();
        // Se o ponto central cai diretamente dentro desta página, escolhe imediatamente
        if (r.top <= midY && r.bottom >= midY) {
          bestIdx = idx;
          bestDist = 0;
          return;
        }
        const center = (r.top + r.bottom) / 2;
        const dist = Math.abs(center - midY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      if (bestIdx !== activePage()) {
        cachedModule.goToPage(bestIdx);
      }
    };

    const onStageScroll = () => {
      if (pages().length <= 1) return;
      window.clearTimeout(scrollSyncTimer);
      scrollSyncTimer = window.setTimeout(syncActivePageFromScroll, 90);
    };

    const beginGesture = (clientX: number, clientY: number) => {
      if (!pagesStack) return;
      gestureActive = true;
      gestureScale = 1;
      const rect = pagesStack.getBoundingClientRect();
      focusX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      focusY = Math.max(0, Math.min(rect.height, clientY - rect.top));
      pagesStack.style.transformOrigin = `${focusX}px ${focusY}px`;
      pagesStack.style.willChange = 'transform';
    };

    const commitGesture = () => {
      gestureActive = false;
      if (!stage || !pagesStack || !cachedModule) return;
      const startZoom = cachedModule.getZoom();
      const target = Math.min(5, Math.max(0.25, startZoom * gestureScale));
      const applied = target / startZoom;
      const preLeft = stage.scrollLeft;
      const preTop = stage.scrollTop;
      pagesStack.style.transform = '';
      pagesStack.style.willChange = '';
      cachedModule.setZoom(target);
      window.requestAnimationFrame(() => {
        stage.scrollLeft = Math.max(0, preLeft + focusX * (applied - 1));
        stage.scrollTop = Math.max(0, preTop + focusY * (applied - 1));
      });
      gestureScale = 1;
    };

    const onStageWheel = (e: WheelEvent) => {
      if (!hasDoc() || !cachedModule || !stage || !pagesStack) return;

      // Trackpad pinch-to-zoom (Ctrl+Wheel / Cmd+Wheel)
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (!gestureActive) beginGesture(e.clientX, e.clientY);
        else window.clearTimeout(commitTimer);

        const factor = Math.exp(-e.deltaY * 0.008);
        gestureScale = Math.max(0.2, Math.min(6, gestureScale * factor));
        pagesStack.style.transform = `scale(${gestureScale})`;
        commitTimer = window.setTimeout(commitGesture, 120);
      }
    };

    // Safari trackpad gesture events
    const onSafariGestureStart = (e: Event) => {
      if (!hasDoc() || !cachedModule || !pagesStack) return;
      e.preventDefault();
      const ge = e as unknown as { clientX?: number; clientY?: number };
      const rect = pagesStack.getBoundingClientRect();
      beginGesture(
        ge.clientX ?? rect.left + rect.width / 2,
        ge.clientY ?? rect.top + rect.height / 2
      );
    };
    const onSafariGestureChange = (e: Event) => {
      if (!gestureActive || !pagesStack) return;
      e.preventDefault();
      const ge = e as unknown as { scale?: number };
      if (typeof ge.scale === 'number') {
        gestureScale = Math.max(0.2, Math.min(6, ge.scale));
        pagesStack.style.transform = `scale(${gestureScale})`;
      }
    };
    const onSafariGestureEnd = (e: Event) => {
      if (!gestureActive) return;
      e.preventDefault();
      commitGesture();
    };

    // Touchscreen 2-finger pinch-to-zoom
    let pinchD0 = 0;
    let pinchBase = 1;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !hasDoc() || !cachedModule) return;
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]];
      pinchD0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (!(pinchD0 > 0)) return;
      window.clearTimeout(commitTimer);
      if (!gestureActive) {
        beginGesture(
          (a.clientX + b.clientX) / 2,
          (a.clientY + b.clientY) / 2
        );
      }
      pinchBase = gestureScale;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!gestureActive || e.touches.length !== 2 || !(pinchD0 > 0) || !pagesStack)
        return;
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      gestureScale = Math.max(0.2, Math.min(6, pinchBase * (d / pinchD0)));
      pagesStack.style.transform = `scale(${gestureScale})`;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!gestureActive || !(pinchD0 > 0)) return;
      if (e.touches.length >= 2) return;
      pinchD0 = 0;
      window.clearTimeout(commitTimer);
      commitTimer = window.setTimeout(commitGesture, 60);
    };

    stage?.addEventListener('scroll', onStageScroll, { passive: true });
    stage?.addEventListener('wheel', onStageWheel, { passive: false });
    stage?.addEventListener('gesturestart', onSafariGestureStart, { passive: false });
    stage?.addEventListener('gesturechange', onSafariGestureChange, { passive: false });
    stage?.addEventListener('gestureend', onSafariGestureEnd, { passive: false });
    stage?.addEventListener('touchstart', onTouchStart, { passive: false });
    stage?.addEventListener('touchmove', onTouchMove, { passive: false });
    stage?.addEventListener('touchend', onTouchEnd);
    stage?.addEventListener('touchcancel', onTouchEnd);

    window.addEventListener('editcore:pagechange', onPageChange);
    window.addEventListener('editcore:zoomchange', onZoomChange);
    window.addEventListener('editcore:pagesnapshot', onPageSnapshot);
    window.addEventListener('editcore:docloaded', onDocLoaded);
    window.addEventListener('editcore:colorchange', onColorChange);
    window.addEventListener('mousedown', onDocPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    return () => {
      stackAbort?.abort();
      prevBtn?.removeEventListener('click', onPrevClick);
      nextBtn?.removeEventListener('click', onNextClick);
      stage?.removeEventListener('scroll', onStageScroll);
      stage?.removeEventListener('wheel', onStageWheel);
      stage?.removeEventListener('gesturestart', onSafariGestureStart);
      stage?.removeEventListener('gesturechange', onSafariGestureChange);
      stage?.removeEventListener('gestureend', onSafariGestureEnd);
      stage?.removeEventListener('touchstart', onTouchStart);
      stage?.removeEventListener('touchmove', onTouchMove);
      stage?.removeEventListener('touchend', onTouchEnd);
      stage?.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('editcore:pagechange', onPageChange);
      window.removeEventListener('editcore:zoomchange', onZoomChange);
      window.removeEventListener('editcore:pagesnapshot', onPageSnapshot);
      window.removeEventListener('editcore:docloaded', onDocLoaded);
      window.removeEventListener('editcore:colorchange', onColorChange);
      window.removeEventListener('mousedown', onDocPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
      window.clearTimeout(commitTimer);
      window.clearTimeout(scrollSyncTimer);
    };
  });

  async function ensureEngine(): Promise<EditCoreModule> {
    if (!cachedModule) {
      cachedModule = (await import('../editcore/app.js')) as EditCoreModule;
    }
    const ok = await cachedModule.engineReady;
    if (!ok) {
      throw new Error('Não foi possível inicializar o editor de PDF.');
    }
    return cachedModule;
  }

  async function handleFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    setLoading(true);
    try {
      const mod = await ensureEngine();
      setFileName(file.name);
      setHasDoc(true);
      await mod.openFile(file);
      setZoomSignal(mod.getZoom());
      toast.success('PDF carregado no editor', {
        description: 'Clique em qualquer texto para editar ou formatar.',
      });
    } catch (err) {
      setHasDoc(false);
      toast.error('Erro ao abrir PDF', {
        description: err instanceof Error ? err.message : 'Tente outro arquivo PDF.',
      });
    } finally {
      setLoading(false);
    }
  }

  function jumpToPage(index: number, shouldScroll = true) {
    cachedModule?.goToPage(index);
    setActivePage(index);
    if (shouldScroll) {
      scrollToPageSlot(index, true);
    }
    if (window.innerWidth < 768) {
      setThumbsOpen(false);
    }
  }

  function toggleColorMenu() {
    if (colorMenuOpen()) {
      setColorMenuOpen(false);
      return;
    }
    if (colorTriggerEl) {
      const r = colorTriggerEl.getBoundingClientRect();
      const popW = 230;
      const left = Math.max(8, Math.min(r.left, window.innerWidth - popW - 8));
      setColorMenuPos({ top: r.bottom + 6, left });
    }
    setColorMenuOpen(true);
  }

  function pickTextColor(hex: string, closeAfter = true) {
    setTextColor(hex);
    const input = document.getElementById('fColor') as HTMLInputElement | null;
    if (input) {
      input.value = hex;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (closeAfter) setColorMenuOpen(false);
  }

  function toggleThumbs() {
    setThumbsOpen((v) => !v);
    window.setTimeout(() => {
      if (hasDoc() && window.innerWidth >= 768) {
        cachedModule?.fitZoom();
      }
    }, 60);
  }

  return (
    <div class="space-y-4">
      <Show when={!hasDoc()}>
        <div class="mx-auto max-w-3xl space-y-5">
          <ToolHeader
            eyebrow="01. Editor Direto"
            title="Editar texto do PDF"
            description="Clique em qualquer parágrafo existente para reescrever com quebra de linha automática, mudar cores, fontes ou inserir imagens — direto no navegador."
            badges={
              <TagPill tone="green">
                <IconShield class="w-3 h-3" />
                Sem upload
              </TagPill>
            }
          />

          <PdfDropzone
            title={loading() ? 'Carregando editor...' : 'Arraste seu PDF aqui'}
            description="Edição direta no conteúdo do PDF • Privacidade total no seu dispositivo"
            onFiles={handleFiles}
          />
        </div>
      </Show>

      {/* Container mantido montado para preservar o motor editcore e seus bindings */}
      <div id="text-editor-app" hidden={!hasDoc()}>
        {/* Linha 1: Ações principais */}
        <div id="toolbar">
          <button
            type="button"
            class={thumbsOpen() ? 'btn icon on' : 'btn icon'}
            onClick={toggleThumbs}
            title={thumbsOpen() ? 'Ocultar miniaturas' : 'Mostrar miniaturas das páginas'}
            aria-label="Miniaturas das páginas"
          >
            <IconSidebar class="w-3.5 h-3.5" />
          </button>

          <span class="sep" />

          <div id="tools" class="segmented" role="group" aria-label="Modo de edição">
            <button type="button" data-tool="edit" class="on" title="Selecionar e editar textos, imagens ou formas">
              <IconCursor class="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
            <button type="button" data-tool="addText" title="Inserir nova caixa de texto">
              <IconType class="w-3.5 h-3.5" />
              <span>Texto</span>
            </button>
          </div>

          <button type="button" id="addImage" class="btn" title="Inserir imagem no PDF">
            <IconImage class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Imagem</span>
          </button>

          <span class="sep" />

          <button type="button" id="undo" class="btn icon" title="Desfazer (Ctrl/Cmd+Z)" aria-label="Desfazer">
            <IconUndo class="w-3.5 h-3.5" />
          </button>
          <button type="button" id="redo" class="btn icon" title="Refazer (Ctrl/Cmd+Shift+Z)" aria-label="Refazer">
            <IconRedo class="w-3.5 h-3.5" />
          </button>

          <span class="sep" />

          <button type="button" id="prev" class="btn icon" title="Página anterior" aria-label="Página anterior">
            <IconArrowLeft class="w-3.5 h-3.5" />
          </button>
          <span id="pageLabel" class="label">
            1 / 1
          </span>
          <button type="button" id="next" class="btn icon" title="Próxima página" aria-label="Próxima página">
            <IconArrowRight class="w-3.5 h-3.5" />
          </button>

          <span class="sep" />

          <button type="button" id="zoomOut" class="btn icon" title="Diminuir zoom" aria-label="Diminuir zoom">
            <IconZoomOut class="w-3.5 h-3.5" />
          </button>
          <span id="zoomLabel" class="label">
            100%
          </span>
          <button type="button" id="zoomIn" class="btn icon" title="Aumentar zoom" aria-label="Aumentar zoom">
            <IconZoomIn class="w-3.5 h-3.5" />
          </button>
          <button type="button" id="zoomFit" class="btn icon" title="Ajustar página à tela" aria-label="Ajustar zoom">
            <IconMaximize class="w-3.5 h-3.5" />
          </button>

          <span class="sep" />

          <button type="button" id="find" class="btn icon" title="Localizar e substituir (Ctrl/Cmd+F)" aria-label="Localizar">
            <IconSearch class="w-3.5 h-3.5" />
          </button>

          <span id="docName" class="info" title={fileName()}>
            {fileName()}
          </span>
          <span id="info" class="hidden" />

          <button
            type="button"
            class="btn"
            title="Abrir outro PDF"
            onClick={() => document.getElementById('file')?.click()}
          >
            <IconUpload class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Trocar</span>
          </button>

          <button type="button" id="save" class="btn primary" title="Salvar e baixar PDF editado">
            <IconDownload class="w-3.5 h-3.5" />
            <span>Baixar PDF</span>
          </button>
        </div>

        {/* Linha 2: Barra de formatação horizontal no padrão Google Docs (#inspector) */}
        <div id="inspector" role="toolbar" aria-label="Formatação de texto">
          <div class="fmt-group">
            <div class="select-wrap">
              <select id="fFamily" aria-label="Família da fonte" title="Fonte" />
              <IconArrowDown class="select-chevron" />
            </div>
            <input
              id="fSize"
              type="number"
              min="4"
              max="200"
              step="1"
              value="12"
              title="Tamanho da fonte"
              aria-label="Tamanho da fonte"
            />
          </div>

          <span class="sep" />

          <div class="fmt-group">
            <div id="fToggles" class="segmented small">
              <button type="button" data-t="bold" title="Negrito (Ctrl/Cmd+B)" aria-label="Negrito">
                <IconBold class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-t="italic" title="Itálico (Ctrl/Cmd+I)" aria-label="Itálico">
                <IconItalic class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-t="underline" title="Sublinhado (Ctrl/Cmd+U)" aria-label="Sublinhado">
                <IconUnderline class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-t="strike" title="Tachado" aria-label="Tachado">
                <IconStrike class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-t="sup" title="Sobrescrito" aria-label="Sobrescrito">
                x²
              </button>
              <button type="button" data-t="sub" title="Subscrito" aria-label="Subscrito">
                x₂
              </button>
            </div>
          </div>

          <span class="sep" />

          <div class="fmt-group">
            <button
              ref={(el) => {
                colorTriggerEl = el;
              }}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleColorMenu}
              class={colorMenuOpen() ? 'btn color-trigger on' : 'btn color-trigger'}
              title="Cor do texto"
              aria-label="Cor do texto"
              aria-expanded={colorMenuOpen() ? 'true' : 'false'}
              aria-haspopup="true"
            >
              <span class="color-letter-wrap">
                <span class="color-letter">A</span>
                <span
                  class="color-bar"
                  style={{ background: textColor() }}
                />
              </span>
              <IconArrowDown class="w-3 h-3 opacity-70" />
            </button>
          </div>

          <span class="sep" />

          <div class="fmt-group">
            <div id="fAlign" class="segmented small">
              <button type="button" data-a="0" title="Alinhar à esquerda" aria-label="Esquerda">
                <IconAlignLeft class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-a="1" title="Centralizar" aria-label="Centro">
                <IconAlignCenter class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-a="2" title="Alinhar à direita" aria-label="Direita">
                <IconAlignRight class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-a="3" title="Justificar" aria-label="Justificar">
                <IconAlignJustify class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div class="fmt-group">
            <div id="fList" class="segmented small">
              <button type="button" data-l="bullet" title="Lista com marcadores" aria-label="Lista com marcadores">
                <IconListBullet class="w-3.5 h-3.5" />
              </button>
              <button type="button" data-l="number" title="Lista numerada" aria-label="Lista numerada">
                <IconListNumber class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <span class="sep" />

          <div class="fmt-group">
            <label class="text-[11px] text-zinc-500 whitespace-nowrap" for="fLine" title="Espaçamento entre linhas">
              Linha
            </label>
            <input
              id="fLine"
              type="number"
              step="0.05"
              min="0.5"
              max="4"
              value="1.2"
              title="Espaçamento entre linhas"
            />
          </div>

          <span class="sep" />

          <div class="select-wrap">
            <select id="editScope" aria-label="Escopo de seleção" title="O que pode ser selecionado">
              <option value="all">Tudo</option>
              <option value="text">Só texto</option>
              <option value="image">Só imagens</option>
              <option value="shape">Só formas</option>
            </select>
            <IconArrowDown class="select-chevron" />
          </div>

          <span class="inspector-hint ml-auto text-[11px] text-[var(--muted)] whitespace-nowrap pl-2">
            Clique em um texto para formatar
          </span>
        </div>

        {/* Barra de Localizar e Substituir */}
        <div id="findbar" hidden>
          <IconSearch class="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
          <input id="findText" type="text" placeholder="Localizar texto..." />
          <input id="replText" type="text" placeholder="Substituir por..." />
          <button type="button" id="findPrev" class="btn icon" title="Resultado anterior">
            <IconArrowLeft class="w-3.5 h-3.5" />
          </button>
          <button type="button" id="findNext" class="btn icon" title="Próximo resultado">
            <IconArrowRight class="w-3.5 h-3.5" />
          </button>
          <button type="button" id="replOne" class="btn">
            Substituir
          </button>
          <button type="button" id="replAll" class="btn">
            Todos
          </button>
          <label class="chk">
            <input type="checkbox" id="caseSens" /> Aa
          </label>
          <label class="chk">
            <input type="checkbox" id="wholeWord" /> Palavra
          </label>
          <label class="chk">
            <input type="checkbox" id="noAccents" /> Sem acento
          </label>
          <span id="findStatus" class="label" />
          <button type="button" id="findDone" class="btn icon" title="Fechar busca" aria-label="Fechar busca">
            <IconClose class="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Barra contextual — só aparece quando há objeto/parágrafo selecionado */}
        <div id="contextbar">
          <button type="button" id="rotL" class="btn" hidden title="Girar 90° à esquerda">
            <IconRotateLeft class="w-3.5 h-3.5" />
            90°
          </button>
          <button type="button" id="rotR" class="btn" hidden title="Girar 90° à direita">
            <IconRotateRight class="w-3.5 h-3.5" />
            90°
          </button>
          <button type="button" id="flipH" class="btn icon" hidden title="Espelhar horizontalmente">
            <IconFlipH class="w-3.5 h-3.5" />
          </button>
          <button type="button" id="flipV" class="btn icon" hidden title="Espelhar verticalmente">
            <IconFlipV class="w-3.5 h-3.5" />
          </button>
          <span class="sep objsep" hidden />
          <button type="button" id="replImg" class="btn" hidden>
            <IconImage class="w-3.5 h-3.5" />
            Trocar imagem
          </button>
          <span id="pStrokeRow" class="inline-flex items-center gap-1.5" hidden>
            <span class="text-xs text-[var(--muted)]">Borda:</span>
            <input type="color" id="pStrokeColor" value="#000000" />
            <input type="number" id="pStrokeW" value="1" min="0" max="20" step="0.5" class="w-14" />
          </span>
          <span class="sep objsep" hidden />
          <button type="button" id="front" class="btn" hidden title="Trazer para frente">
            <IconLayers class="w-3.5 h-3.5" />
            Frente
          </button>
          <button type="button" id="back" class="btn" hidden title="Enviar para trás">
            <IconLayers class="w-3.5 h-3.5" />
            Trás
          </button>
          <button type="button" id="dupe" class="btn" hidden title="Duplicar seleção">
            <IconCopy class="w-3.5 h-3.5" />
            Duplicar
          </button>
          <button type="button" id="copyText" class="btn" hidden title="Copiar texto selecionado">
            <IconCopy class="w-3.5 h-3.5" />
            Copiar
          </button>
          <button type="button" id="del" class="btn" hidden title="Excluir seleção">
            <IconTrash class="w-3.5 h-3.5" />
            Excluir
          </button>
        </div>

        {/* Área principal: Miniaturas à esquerda + Pilha contínua de páginas */}
        <div id="main">
          <Show when={thumbsOpen()}>
            <div
              onClick={() => setThumbsOpen(false)}
              class="md:hidden absolute inset-0 z-10 bg-black/40 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <aside class="thumbs-rail" aria-label="Miniaturas das páginas">
              <div class="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)] px-0.5">
                <span class="font-tech">Páginas ({pages().length})</span>
                <button
                  type="button"
                  onClick={toggleThumbs}
                  class="md:hidden rounded p-0.5 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  aria-label="Fechar miniaturas"
                >
                  <IconClose class="w-3.5 h-3.5" />
                </button>
              </div>

              <Show
                when={!thumbsLoading()}
                fallback={
                  <div class="space-y-2.5">
                    <div class="aspect-[3/4] w-full animate-pulse rounded-lg bg-[var(--paper-2)]" />
                    <div class="aspect-[3/4] w-full animate-pulse rounded-lg bg-[var(--paper-2)]" />
                  </div>
                }
              >
                <For each={pages()}>
                  {(thumb, idx) => {
                    const isActive = () => activePage() === idx();
                    return (
                      <button
                        type="button"
                        onClick={() => jumpToPage(idx(), true)}
                        aria-current={isActive() ? 'page' : undefined}
                        class={
                          isActive()
                            ? 'group flex flex-col items-center gap-1.5 rounded-lg p-1.5 border border-[var(--ink)] bg-[var(--green-tile)] cursor-pointer transition'
                            : 'group flex flex-col items-center gap-1.5 rounded-lg p-1.5 border border-transparent hover:border-[var(--line-strong)] hover:bg-[var(--card)] cursor-pointer transition'
                        }
                      >
                        <div class="w-full aspect-[3/4] overflow-hidden rounded bg-white shadow-xs border border-[var(--line)] flex items-center justify-center">
                          <Show
                            when={thumb.dataUrl}
                            fallback={
                              <span class="font-tech text-[10px] text-[var(--muted)]">
                                {thumb.pageNumber}
                              </span>
                            }
                          >
                            <img
                              src={thumb.dataUrl}
                              alt={`Miniatura página ${thumb.pageNumber}`}
                              class="max-h-full max-w-full object-contain"
                            />
                          </Show>
                        </div>
                        <span
                          class={
                            isActive()
                              ? 'font-tech text-[11px] font-semibold text-[var(--ink)]'
                              : 'font-tech text-[11px] font-medium text-[var(--muted)]'
                          }
                        >
                          {thumb.pageNumber}
                        </span>
                      </button>
                    );
                  }}
                </For>
              </Show>
            </aside>
          </Show>

          <div id="stage">
            <div id="empty" hidden>
              <h2>Selecione um PDF para começar</h2>
            </div>

            {/* Pilha vertical contínua de todas as páginas (scroll natural estilo Word/Google Docs) */}
            <div id="pagesStack" class="pages-stack">
              <For each={pages()}>
                {(pg, idx) => {
                  const isActive = () => activePage() === idx();
                  return (
                    <div
                      data-page-slot={idx()}
                      onClick={() => {
                        if (!isActive()) jumpToPage(idx(), false);
                      }}
                      style={{
                        width: `${Math.round(pg.width * zoom())}px`,
                        height: `${Math.round(pg.height * zoom())}px`,
                      }}
                      class={isActive() ? 'page-slot active' : 'page-slot'}
                    >
                      <Show when={!isActive() && pg.dataUrl}>
                        <img
                          src={pg.dataUrl}
                          alt={`Página ${pg.pageNumber}`}
                          draggable={false}
                          class="h-full w-full block select-none pointer-events-none"
                        />
                      </Show>
                      <Show when={!isActive()}>
                        <span class="page-slot-badge font-tech">
                          {pg.pageNumber}
                        </span>
                      </Show>
                    </div>
                  );
                }}
              </For>

              {/* Editor ativo (PDFium WASM) posicionado perfeitamente sobre a página ativa */}
              <div
                id="pageWrap"
                style={{
                  top: `${activeSlotTop()}px`,
                }}
              >
                <canvas id="rulerH" />
                <canvas id="rulerV" />
                <canvas id="page" />
                <div id="overlay" />
              </div>
            </div>
          </div>
        </div>

        {/* Popover de Cor do Texto (estilo Google Docs) */}
        <div
          class="color-popover"
          hidden={!colorMenuOpen()}
          style={{
            top: `${colorMenuPos().top}px`,
            left: `${colorMenuPos().left}px`,
          }}
          role="dialog"
          aria-label="Paleta de cores do texto"
        >
          <div class="color-popover-title">Cor do texto</div>
          <div class="color-grid">
            <For each={TEXT_COLORS}>
              {(hex) => (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickTextColor(hex, true)}
                  style={{ background: hex }}
                  title={hex}
                  aria-label={`Cor ${hex}`}
                  class={
                    textColor().toLowerCase() === hex.toLowerCase()
                      ? 'color-cell active'
                      : 'color-cell'
                  }
                />
              )}
            </For>
          </div>
          <label for="fColor" class="color-custom-row">
            <span class="color-custom-label">Personalizada</span>
            <span class="color-custom-right">
              <span class="color-hex">{textColor().toUpperCase()}</span>
              <span
                class="color-custom-dot"
                style={{ background: textColor() }}
                aria-hidden="true"
              />
              <input
                id="fColor"
                type="color"
                class="color-native-input"
                value={textColor()}
                onInput={(e) => setTextColor(e.currentTarget.value)}
                onChange={(e) => setTextColor(e.currentTarget.value)}
                title="Escolher cor personalizada"
                aria-label="Cor personalizada do texto"
              />
            </span>
          </label>
        </div>

        <div id="toast" hidden />

        {/* Controles internos esperados pelo editcore/app.js */}
        <div hidden aria-hidden="true">
          <div id="fSwatches" />
          <input type="file" id="file" accept=".pdf,application/pdf" />
          <input type="file" id="imgFile" accept="image/*" />
          <input type="file" id="replImgFile" accept="image/*" />
          <button type="button" id="sysFonts" />
          <button type="button" id="altText" />
          <button type="button" id="extEdit" />
          <input type="number" id="fChar" value="0" />
          <input type="number" id="fPara" value="0" />
          <input type="number" id="fStrokeW" value="0" />
          <input type="color" id="fStrokeColor" value="#000000" />
          <input type="number" id="fWordSp" value="0" />
          <input type="number" id="fFirstInd" value="0" />
          <input type="number" id="fHangInd" value="0" />
          <input type="number" id="fHScale" value="100" />
          <select id="fMarkerStyle">
            <option value="1">1. 2. 3.</option>
          </select>
          <div id="fDir">
            <button type="button" data-d="0" />
            <button type="button" data-d="1" />
          </div>
          <div id="fLevel">
            <button type="button" data-lv="-1" />
            <button type="button" data-lv="1" />
          </div>
          <div id="alignTools">
            <button type="button" data-al="left" />
            <button type="button" data-al="hcenter" />
            <button type="button" data-al="right" />
            <button type="button" data-al="top" />
            <button type="button" data-al="vcenter" />
            <button type="button" data-al="bottom" />
            <button type="button" data-al="disth" />
            <button type="button" data-al="distv" />
          </div>
          <input type="checkbox" id="rulersChk" />
          <input type="checkbox" id="spellchk" />
          <select id="spellLang">
            <option value="en_US">en_US</option>
          </select>
          <div id="spellbar" hidden>
            <span id="spellWord" />
            <input id="spellFix" />
            <span id="spellStatus" />
            <button type="button" id="spellPage" />
            <button type="button" id="spellNext" />
            <button type="button" id="spellChange" />
            <button type="button" id="spellIgnore" />
            <button type="button" id="spellAdd" />
            <button type="button" id="spellDone" />
          </div>
        </div>
      </div>
    </div>
  );
}
