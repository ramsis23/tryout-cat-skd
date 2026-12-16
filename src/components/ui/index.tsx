"use client";

import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button-styles";

export { buttonClass, type ButtonSize, type ButtonVariant } from "./button-styles";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  return (
    <button {...rest} type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

const alertStyles = {
  error: { box: "bg-red-50 text-red-800 ring-red-200", Icon: AlertCircle },
  warning: { box: "bg-amber-50 text-amber-900 ring-amber-200", Icon: TriangleAlert },
  success: { box: "bg-emerald-50 text-emerald-800 ring-emerald-200", Icon: CheckCircle2 },
  info: { box: "bg-blue-50 text-blue-800 ring-blue-200", Icon: Info },
};

export function Alert({
  tone = "info",
  children,
  className = "",
}: {
  tone?: keyof typeof alertStyles;
  children: ReactNode;
  className?: string;
}) {
  const { box, Icon } = alertStyles[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-2 rounded-md p-3 text-sm ring-1 ${box} ${className}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Spinner({ label = "Memuat..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-500" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function FullPageSpinner({ label }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-100">
      <Spinner label={label} />
    </div>
  );
}

const modalSizes = {
  md: "w-[min(32rem,calc(100vw-2rem))]",
  lg: "w-[min(46rem,calc(100vw-2rem))]",
  xl: "w-[min(64rem,calc(100vw-2rem))]",
} as const;

/**
 * Dialog modal berbasis <dialog> (fokus & tombol Esc ditangani browser).
 * Kepala & `footer` tetap terlihat; hanya isi yang bergulir bila tinggi.
 * Tombol submit di `footer` memakai atribut `form="<id form>"`.
 */
export function Modal({
  open,
  title,
  description,
  children,
  footer,
  onClose,
  dismissible = true,
  size = "md",
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
  dismissible?: boolean;
  size?: keyof typeof modalSizes;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const closable = dismissible && onClose !== undefined;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissible) onClose?.();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] overflow-hidden rounded-xl bg-white p-0 shadow-2xl ring-1 ring-slate-900/5 backdrop:bg-slate-900/50 backdrop:backdrop-blur-[2px] open:flex open:flex-col ${modalSizes[size]}`}
    >
      <div className="flex shrink-0 items-start gap-3 border-b border-slate-100 px-6 py-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-bold text-slate-900">
            {title}
          </h2>
          {description && <div className="mt-0.5 text-sm text-slate-600">{description}</div>}
        </div>
        {closable && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="-mr-2 rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-slate-500"
          >
            <X className="size-5" aria-hidden />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 text-sm text-slate-700">{children}</div>
      {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-3">{footer}</div>}
    </dialog>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "block w-full rounded-md border-0 px-3 py-2 text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-600 focus:outline-none aria-[invalid=true]:ring-red-500";
