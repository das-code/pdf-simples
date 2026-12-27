import {
  FileInput,
  FileInputDropzone,
  FileInputTrigger,
} from '@ui-sdk/solid/file-input';
import { toast } from '@ui-sdk/solid/toast';
import { IconUpload } from './Icons';

interface PdfDropzoneProps {
  title: string;
  description: string;
  multiple?: boolean;
  compact?: boolean;
  onFiles: (files: File[]) => void;
}

export function PdfDropzone(props: PdfDropzoneProps) {
  return (
    <FileInput
      accept=".pdf,application/pdf"
      multiple={props.multiple ?? false}
      value={[]}
      onValueChange={(files) => {
        if (files.length > 0) {
          props.onFiles(files);
        }
      }}
      onReject={() => {
        toast.error('Arquivo inválido', {
          description: 'Selecione apenas arquivos no formato PDF.',
        });
      }}
      class="w-full"
    >
      <FileInputDropzone
        class={
          props.compact
            ? 'paper-card group flex flex-wrap items-center justify-between gap-4 border-dashed border-[var(--line-strong)] px-4 py-3.5 transition-all hover:border-[var(--ink)] data-[dragging]:border-[var(--ink)] data-[dragging]:bg-[var(--green-tile)]'
            : 'paper-card grid-canvas group flex flex-col items-center justify-center gap-4 border-[1.5px] border-dashed border-[var(--line-strong)] px-6 py-14 text-center transition-all hover:border-[var(--ink)] data-[dragging]:border-[var(--ink)] data-[dragging]:bg-[var(--green-tile)]'
        }
      >
        <div
          class={
            props.compact
              ? 'flex items-center gap-3 text-left'
              : 'flex flex-col items-center gap-3'
          }
        >
          <div class="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-strong)] bg-[var(--orange-tile)] text-[var(--ink)] transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--ink)]">
            <IconUpload class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <p class="text-sm font-bold tracking-[-0.015em] text-[var(--ink)]">
              {props.title}
            </p>
            <p class="text-xs text-[var(--muted)]">{props.description}</p>
          </div>
        </div>

        <FileInputTrigger class="btn-pop btn-pop-green px-4 py-2 text-xs">
          <IconUpload class="w-3.5 h-3.5" />
          {props.multiple ? 'Selecionar PDFs' : 'Selecionar PDF'}
        </FileInputTrigger>
      </FileInputDropzone>
    </FileInput>
  );
}
