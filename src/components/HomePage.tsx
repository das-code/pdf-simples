import { For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  IconEdit,
  IconGrid,
  IconMerge,
  IconMoveRight,
  IconPen,
  IconShield,
  IconSparkles,
  IconSplit,
} from './Icons';
import { TagPill } from './DesignPrimitives';

export type ToolId = 'edit-text' | 'merge' | 'split' | 'organize' | 'sign';

interface SecondaryTool {
  id: ToolId;
  title: string;
  description: string;
  tag: string;
  iconBg: string;
  icon: () => JSX.Element;
}

const SECONDARY_TOOLS: SecondaryTool[] = [
  {
    id: 'merge',
    title: 'Juntar PDFs',
    description:
      'Combine vários documentos em um único arquivo, visualize miniaturas e arraste para definir a ordem exata.',
    tag: 'Múltiplos arquivos',
    iconBg: 'bg-[var(--sky)]',
    icon: () => <IconMerge class="w-5 h-5" />,
  },
  {
    id: 'split',
    title: 'Dividir e extrair',
    description:
      'Escolha páginas clicando nas miniaturas ou digite um intervalo (ex.: 1-3, 5) para gerar um novo PDF.',
    tag: 'Por clique ou intervalo',
    iconBg: 'bg-[var(--violet)]',
    icon: () => <IconSplit class="w-5 h-5" />,
  },
  {
    id: 'organize',
    title: 'Organizar páginas',
    description:
      'Reordene páginas arrastando os cartões, gire em 90° individualmente ou em lote e remova o que sobrou.',
    tag: 'Girar e reordenar',
    iconBg: 'bg-[var(--green)]',
    icon: () => <IconGrid class="w-5 h-5" />,
  },
  {
    id: 'sign',
    title: 'Assinar e adicionar',
    description:
      'Desenhe ou digite sua assinatura, posicione textos coloridos ou carimbos em imagem sobre qualquer página.',
    tag: 'Assinatura e texto',
    iconBg: 'bg-[var(--orange)]',
    icon: () => <IconPen class="w-5 h-5" />,
  },
];

interface HomePageProps {
  onSelectTool: (tool: ToolId) => void;
}

export function HomePage(props: HomePageProps) {
  return (
    <div class="mx-auto max-w-4xl py-4 sm:py-8 space-y-8">
      {/* Hero conciso e acolhedor */}
      <section class="text-center space-y-3.5 max-w-2xl mx-auto">
        <div class="inline-flex items-center justify-center">
          <TagPill tone="green">
            <IconShield class="w-3.5 h-3.5" />
            100% no navegador • Seus PDFs nunca saem do dispositivo
          </TagPill>
        </div>

        <h1 class="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[var(--ink)] leading-[1.15]">
          O essencial para seus PDFs, simples e direto.
        </h1>

        <p class="text-sm sm:text-[15px] leading-relaxed text-[var(--muted)]">
          Edite textos existentes, junte, divida, organize e assine documentos sem criar conta, sem anúncios e sem enviar arquivos para servidores.
        </p>
      </section>

      {/* Card principal em destaque: Editar texto do PDF */}
      <section class="space-y-4">
        <button
          type="button"
          onClick={() => props.onSelectTool('edit-text')}
          class="tool-card grid-canvas group relative w-full p-5 sm:p-7 text-left cursor-pointer"
        >
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div class="flex items-start gap-4">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--ink)] bg-[var(--green)] text-[var(--ink)] shadow-[1.5px_2px_0_var(--ink)]">
                <IconEdit class="w-5 h-5" />
              </div>

              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-base sm:text-lg font-bold tracking-[-0.02em] text-[var(--ink)]">
                    Editar texto do PDF
                  </h2>
                  <TagPill tone="violet" soft>
                    <IconSparkles class="w-3 h-3" />
                    Destaque
                  </TagPill>
                </div>

                <p class="text-xs sm:text-[13.5px] leading-relaxed text-[var(--muted)] max-w-xl">
                  Clique diretamente em qualquer parágrafo do documento para alterar textos com quebra de linha automática, mudar cores, fontes, alinhamento e inserir imagens.
                </p>
              </div>
            </div>

            <span class="btn-pop btn-pop-green px-4 py-2 text-xs self-start sm:self-center shrink-0">
              Abrir editor
              <IconMoveRight class="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </button>

        {/* Grade com as outras 4 ferramentas essenciais */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <For each={SECONDARY_TOOLS}>
            {(tool) => (
              <button
                type="button"
                onClick={() => props.onSelectTool(tool.id)}
                class="tool-card group flex flex-col justify-between gap-4 p-5 text-left cursor-pointer"
              >
                <div class="space-y-3">
                  <div class="flex items-center justify-between gap-3">
                    <div
                      class={`flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line-strong)] ${tool.iconBg} text-[var(--ink)] transition-colors group-hover:border-[var(--ink)]`}
                    >
                      {tool.icon()}
                    </div>
                    <span class="font-tech text-[11px] font-medium text-[var(--muted)]">
                      {tool.tag}
                    </span>
                  </div>

                  <div class="space-y-1">
                    <h3 class="text-[15px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                      {tool.title}
                    </h3>
                    <p class="text-xs leading-relaxed text-[var(--muted)]">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                  <span>Abrir ferramenta</span>
                  <IconMoveRight class="w-3.5 h-3.5 text-[var(--muted)] transition-all group-hover:translate-x-1 group-hover:text-[var(--ink)]" />
                </div>
              </button>
            )}
          </For>
        </div>
      </section>

      {/* Rodapé discreto de confiança */}
      <footer class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[var(--line)] pt-5 text-xs text-[var(--muted)]">
        <span class="font-tech">Processamento 100% local</span>
        <span class="text-[var(--line-strong)]">•</span>
        <span class="font-tech">Sem limite de arquivos</span>
        <span class="text-[var(--line-strong)]">•</span>
        <span class="font-tech">Open source AGPL-3.0</span>
      </footer>
    </div>
  );
}
