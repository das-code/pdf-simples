import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { Button, type ButtonProps } from '@ui-sdk/solid/button';

export type PopVariant = 'cream' | 'green' | 'orange' | 'violet';

interface PopButtonProps extends Omit<ButtonProps, 'class'> {
  variant?: PopVariant;
  size?: 'sm' | 'md';
  class?: string;
}

export function PopButton(props: PopButtonProps) {
  const variantClass = () => {
    switch (props.variant) {
      case 'green':
        return 'btn-pop-green';
      case 'orange':
        return 'btn-pop-orange';
      case 'violet':
        return 'btn-pop-violet';
      default:
        return 'btn-pop-cream';
    }
  };

  const sizeClass = () =>
    props.size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs';

  return (
    <Button
      disabled={props.disabled}
      onClick={props.onClick}
      aria-label={props['aria-label']}
      class={`btn-pop ${variantClass()} ${sizeClass()} ${props.class ?? ''}`}
    >
      {props.children}
    </Button>
  );
}

export type PillTone = 'cream' | 'green' | 'orange' | 'violet' | 'sky';

export function TagPill(props: {
  tone?: PillTone;
  soft?: boolean;
  class?: string;
  children: JSX.Element;
}) {
  const toneClass = () => `tag-pill-${props.tone ?? 'cream'}`;
  return (
    <span
      class={`tag-pill ${props.soft ? 'tag-pill-soft' : ''} ${toneClass()} ${props.class ?? ''}`}
    >
      {props.children}
    </span>
  );
}

export function ToolHeader(props: {
  eyebrow: string;
  title: string;
  description: string;
  badges?: JSX.Element;
}) {
  return (
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <p class="eyebrow">{props.eyebrow}</p>
        <h2 class="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-[var(--ink)]">
          {props.title}
        </h2>
        <p class="text-xs sm:text-[13px] leading-relaxed text-[var(--muted)] max-w-2xl">
          {props.description}
        </p>
      </div>
      <Show when={props.badges}>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          {props.badges}
        </div>
      </Show>
    </div>
  );
}

export function CalloutBox(props: {
  tone?: 'green' | 'violet' | 'orange';
  label: string;
  children: JSX.Element;
}) {
  const tone = () => props.tone ?? 'green';
  return (
    <div class={`callout callout-${tone()}`}>
      <span class="callout-label">{props.label}</span>
      <div class="text-xs leading-relaxed text-[var(--ink-2)]">
        {props.children}
      </div>
    </div>
  );
}
