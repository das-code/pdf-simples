import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from '@ui-sdk/solid/toast';
import {
  BrandLogo,
  IconArrowDown,
  IconBack,
  IconCheck,
  IconClose,
  IconEdit,
  IconGrid,
  IconMerge,
  IconMoon,
  IconPen,
  IconShield,
  IconSplit,
  IconSun,
} from './components/Icons';
import { HomePage, type ToolId } from './components/HomePage';
import { EditTextTool } from './tools/EditTextTool';
import { MergeTool } from './tools/MergeTool';
import { SplitTool } from './tools/SplitTool';
import { OrganizeTool } from './tools/OrganizeTool';
import { SignTool } from './tools/SignTool';

type ViewId = 'home' | ToolId;

const TOOL_META: { id: ToolId; slug: string; label: string }[] = [
  { id: 'edit-text', slug: 'editar', label: 'Editar texto' },
  { id: 'merge', slug: 'juntar', label: 'Juntar PDFs' },
  { id: 'split', slug: 'dividir', label: 'Dividir e extrair' },
  { id: 'organize', slug: 'organizar', label: 'Organizar páginas' },
  { id: 'sign', slug: 'assinar', label: 'Assinar e adicionar' },
];

function parseHashView(): ViewId {
  const slug = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  const found = TOOL_META.find((t) => t.slug === slug || t.id === slug);
  return found ? found.id : 'home';
}

function toolIcon(id: ToolId) {
  switch (id) {
    case 'edit-text':
      return <IconEdit class="w-3.5 h-3.5" />;
    case 'merge':
      return <IconMerge class="w-3.5 h-3.5" />;
    case 'split':
      return <IconSplit class="w-3.5 h-3.5" />;
    case 'organize':
      return <IconGrid class="w-3.5 h-3.5" />;
    case 'sign':
      return <IconPen class="w-3.5 h-3.5" />;
  }
}

export function App() {
  const [dark, setDark] = createSignal(false);
  const [view, setView] = createSignal<ViewId>('home');

  function navigate(next: ViewId) {
    setView(next);
    const slug =
      next === 'home'
        ? ''
        : TOOL_META.find((t) => t.id === next)?.slug ?? '';
    const targetHash = slug ? `#/${slug}` : '#/';
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  onSettled(() => {
    const saved = window.localStorage.getItem('pdf-simples-theme');
    if (saved === 'dark') setDark(true);
    setView(parseHashView());

    const onHash = () => setView(parseHashView());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  });

  createEffect(
    () => dark(),
    (isDark) => {
      document.documentElement.classList.toggle('dark', isDark);
      window.localStorage.setItem('pdf-simples-theme', isDark ? 'dark' : 'light');
    }
  );

  const activeToolMeta = createMemo(() =>
    TOOL_META.find((t) => t.id === view()) ?? null
  );

  return (
    <div class="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Header minimalista e limpo — sem barra fixa de abas */}
      <header class="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--sheet)]/92 backdrop-blur-md">
        <div class="mx-auto flex h-13 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-6">
          <div class="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              class="flex items-center gap-2 rounded-lg py-1 pr-1.5 text-left transition hover:opacity-80 cursor-pointer"
              title="Voltar para a página inicial"
            >
              <BrandLogo class="w-7 h-7" />
              <span class="text-sm sm:text-[15px] font-extrabold tracking-[-0.025em] text-[var(--ink)] whitespace-nowrap">
                PDF Simples
              </span>
            </button>

            {/* Seletor rápido de ferramenta quando dentro de uma função */}
            <Show when={activeToolMeta()}>
              {(meta) => (
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-[var(--line-strong)] select-none">/</span>
                  <Menu>
                    <MenuTrigger class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--card-2)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--line-strong)] hover:bg-[var(--card)] cursor-pointer max-w-[180px] sm:max-w-none">
                      {toolIcon(meta().id)}
                      <span class="truncate">{meta().label}</span>
                      <IconArrowDown class="w-3.5 h-3.5 text-[var(--muted)]" />
                    </MenuTrigger>

                    <MenuContent class="z-50 mt-1.5 min-w-[215px] rounded-xl border border-[var(--line-strong)] bg-[var(--sheet)] p-1.5 shadow-xl outline-none">
                      <For each={TOOL_META}>
                        {(item) => {
                          const isCurrent = () => view() === item.id;
                          return (
                            <MenuItem
                              onSelect={() => navigate(item.id)}
                              class="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--ink)] outline-none cursor-pointer data-[highlighted]:bg-[var(--green-tile)]"
                            >
                              <span class="inline-flex items-center gap-2">
                                <span class="text-[var(--muted)]">
                                  {toolIcon(item.id)}
                                </span>
                                <span class={isCurrent() ? 'font-bold' : ''}>
                                  {item.label}
                                </span>
                              </span>
                              <Show when={isCurrent()}>
                                <IconCheck class="w-3.5 h-3.5 text-[var(--ink)]" />
                              </Show>
                            </MenuItem>
                          );
                        }}
                      </For>
                    </MenuContent>
                  </Menu>
                </div>
              )}
            </Show>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <Show
              when={view() !== 'home'}
              fallback={
                <span class="hidden sm:inline-flex items-center gap-1.5 font-tech text-[11px] font-medium text-[var(--muted)]">
                  <IconShield class="w-3.5 h-3.5" />
                  Privado e local
                </span>
              }
            >
              <button
                type="button"
                onClick={() => navigate('home')}
                class="btn-pop btn-pop-cream px-2.5 py-1.5 text-xs"
              >
                <IconBack class="w-3.5 h-3.5" />
                <span class="hidden sm:inline">Início</span>
              </button>
            </Show>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark() ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={dark() ? 'Modo claro' : 'Modo escuro'}
              class="btn-pop btn-pop-cream h-8 w-8 p-0"
            >
              {dark() ? (
                <IconSun class="w-4 h-4" />
              ) : (
                <IconMoon class="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-5">
        <Show when={view() === 'home'}>
          <HomePage onSelectTool={(tool) => navigate(tool)} />
        </Show>

        {/* Mantemos o EditTextTool montado para preservar o motor PDFium WASM */}
        <div
          hidden={view() !== 'edit-text'}
          class="min-w-0 max-w-full"
        >
          <EditTextTool />
        </div>

        <Show when={view() === 'merge'}>
          <MergeTool />
        </Show>

        <Show when={view() === 'split'}>
          <SplitTool />
        </Show>

        <Show when={view() === 'organize'}>
          <OrganizeTool />
        </Show>

        <Show when={view() === 'sign'}>
          <SignTool />
        </Show>
      </main>

      {/* Toasts refinados (Vercel UI SDK Toast) */}
      <ToastRegion>
        {(t) => (
          <Toast class="flex items-start justify-between gap-3 rounded-xl border border-[var(--line-strong)] bg-[var(--sheet)] px-4 py-3 shadow-lg">
            <div class="space-y-0.5 text-xs">
              <ToastTitle class="font-bold text-[var(--ink)]">
                {t.title}
              </ToastTitle>
              {t.description && (
                <ToastDescription class="text-[var(--muted)]">
                  {t.description}
                </ToastDescription>
              )}
            </div>
            <ToastClose
              aria-label="Fechar notificação"
              class="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <IconClose class="w-3.5 h-3.5" />
            </ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </div>
  );
}
