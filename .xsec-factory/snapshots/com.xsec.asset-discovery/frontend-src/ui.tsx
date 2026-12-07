import type { ComponentChildren, JSX, Ref } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { collectionBucket, statusLabel } from "./utils";

// The plugin's own small component set. Class names keep the xui-* convention that styles.ts targets,
// and every colour, radius and size comes from the --xui-* variables that styles.ts derives from the
// host's --xsec-* theme values.

const TOKEN_CLASSES = new Set(["danger", "primary", "text", "compact"]);
let idSequence = 0;

function nextId(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${idSequence}`;
}

function joinClasses(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";

/** Maps the legacy class tokens (danger, primary, text, compact) onto variant and size. */
export function Button({ className = "", children, variant, size, loading = false, buttonRef, disabled, type = "button", ...props }: {
  className?: string;
  children?: ComponentChildren;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "icon";
  loading?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
} & Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "size">) {
  const tokens = className.split(/\s+/).filter(Boolean);
  const tokenSet = new Set(tokens);
  const resolvedVariant = variant ?? (tokenSet.has("danger") ? "danger" : tokenSet.has("primary") ? "primary" : tokenSet.has("text") ? "ghost" : "outline");
  const resolvedSize = size ?? (tokenSet.has("compact") ? "sm" : "md");
  return <button
    {...props}
    ref={buttonRef}
    type={type}
    className={joinClasses("xui-button", ...tokens.filter(name => !TOKEN_CLASSES.has(name)))}
    data-variant={resolvedVariant}
    data-size={resolvedSize}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
  >
    {loading ? <span className="xui-spinner" aria-hidden="true" /> : null}
    {children}
  </button>;
}

export type SelectOption = { value: string; label: string };

/** A native select. An option that is not in `options` is a programming error, so it throws. */
export function Select({ options, value, onChange, className = "", ...props }: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
} & Omit<JSX.SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange" | "className">) {
  return <select
    {...props}
    className={joinClasses("xui-select-trigger", className)}
    value={value}
    onChange={(event) => {
      const selected = options.find(option => option.value === event.currentTarget.value);
      if (!selected) throw new Error("Invalid plugin selection");
      onChange(selected.value);
    }}
  >
    {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
  </select>;
}

/** Text fields report every keystroke through onChange, as the React kit did, so it maps to native input. */
export function Input({ className = "", onChange, ...props }: {
  className?: string;
  onChange?: (event: JSX.TargetedEvent<HTMLInputElement, Event>) => void;
} & Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "className" | "onChange">) {
  return <input {...props} className={joinClasses("xui-input", className)} onInput={onChange} />;
}

export function Textarea({ className = "", onChange, ...props }: {
  className?: string;
  onChange?: (event: JSX.TargetedEvent<HTMLTextAreaElement, Event>) => void;
} & Omit<JSX.TextareaHTMLAttributes<HTMLTextAreaElement>, "className" | "onChange">) {
  return <textarea {...props} className={joinClasses("xui-textarea", className)} onInput={onChange} />;
}

export type FieldControl = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/** A label with one control. The control is passed the id and aria attributes that tie it to the label. */
export function Field({ label, hint, error, children }: {
  label: ComponentChildren;
  hint?: string;
  error?: string;
  children: (control: FieldControl) => ComponentChildren;
}) {
  const [id] = useState(() => nextId("xui-field"));
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return <div className="xui-field">
    <label className="xui-label" htmlFor={id}>{label}</label>
    {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
    {hint ? <span className="xui-field-hint" id={`${id}-hint`}>{hint}</span> : null}
    {error ? <span className="xui-field-error" id={`${id}-error`}>{error}</span> : null}
  </div>;
}

export function Checkbox({ label, checked, disabled = false, onCheckedChange, className = "" }: {
  label: ComponentChildren;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
}) {
  return <label className={joinClasses("xui-choice", className)}>
    <input type="checkbox" className="xui-checkbox" checked={checked} disabled={disabled} onChange={(event) => onCheckedChange(event.currentTarget.checked)} />
    <span>{label}</span>
  </label>;
}

export type BadgeTone = "neutral" | "success" | "warning" | "danger";

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ComponentChildren }) {
  return <span className="xui-badge" data-tone={tone}>{children}</span>;
}

export type TabItem<T extends string> = { value: T; label: string; content: ComponentChildren };

/** Tabs render only the selected panel, so an unselected panel's components are not mounted. */
export function Tabs<T extends string>({ label, value, onValueChange, items }: {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  items: TabItem<T>[];
}) {
  const selected = items.find(item => item.value === value) ?? items[0];
  return <div className="xui-tabs">
    <div className="xui-tabs-list" role="tablist" aria-label={label}>
      {items.map(item => {
        const active = item.value === value;
        return <button
          key={item.value}
          type="button"
          role="tab"
          className="xui-tab"
          aria-selected={active}
          data-active={active ? "true" : undefined}
          onClick={() => onValueChange(item.value)}
        >
          {item.label}
          {active ? <span className="xui-tab-indicator" aria-hidden="true" /> : null}
        </button>;
      })}
    </div>
    <div className="xui-tab-panel" role="tabpanel">{selected?.content}</div>
  </div>;
}

export function Table({ "aria-label": label, className = "", children }: {
  "aria-label": string;
  className?: string;
  children: ComponentChildren;
}) {
  return <div className="xui-table-scroll"><table className={joinClasses("xui-table", className)} aria-label={label}>{children}</table></div>;
}

export function TableHead({ children }: { children: ComponentChildren }) {
  return <thead className="xui-table-head">{children}</thead>;
}

export function TableBody({ children }: { children: ComponentChildren }) {
  return <tbody>{children}</tbody>;
}

export function TableRow({ children, selected = false }: { children: ComponentChildren; selected?: boolean }) {
  return <tr className="xui-table-row" data-selected={selected ? "true" : undefined}>{children}</tr>;
}

export function TableHeader({ className = "", children }: { className?: string; children: ComponentChildren }) {
  return <th scope="col" className={joinClasses("xui-table-cell", className)}>{children}</th>;
}

export function TableCell({ className = "", title, children }: { className?: string; title?: string; children: ComponentChildren }) {
  // 浏览器忽略 td 上的 max-width，省略号必须落在块级子元素上才会生效。
  const ellipsis = className.split(" ").includes("ellipsis");
  return <td className={joinClasses("xui-table-cell", className)} title={title}>{ellipsis ? <span className="xui-ellipsis">{children}</span> : children}</td>;
}

export function Modal({ title, children, onClose, footer, busy = false }: {
  title: string;
  children: ComponentChildren;
  onClose: () => void;
  footer: ComponentChildren;
  busy?: boolean;
}) {
  const [titleId] = useState(() => nextId("xui-dialog-title"));
  const dialog = useRef<HTMLDivElement>(null);
  const latest = useRef({ busy, onClose });
  latest.current = { busy, onClose };

  useEffect(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const finePointer = window.matchMedia?.("(pointer: fine)").matches ?? true;
    const first = finePointer ? dialog.current?.querySelector<HTMLElement>("input:not([disabled]),textarea:not([disabled]),select:not([disabled])") : null;
    (first ?? dialog.current)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !latest.current.busy) latest.current.onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      returnFocus?.focus();
    };
  }, []);

  const close = () => { if (!busy) onClose(); };
  return <div className="xui-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div ref={dialog} className="xui-dialog ad-shared-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <div className="xui-dialog-header">
        <h2 className="xui-dialog-title" id={titleId}>{title}</h2>
        <button type="button" className="xui-button" data-variant="ghost" data-size="icon" aria-label="关闭" disabled={busy} onClick={close}>
          <Icon><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Icon>
        </button>
      </div>
      <div className="xui-dialog-content">{children}</div>
      <div className="xui-dialog-footer">{footer}</div>
    </div>
  </div>;
}

export function ConfirmModal({
  title,
  detail,
  confirmLabel,
  danger = false,
  busy = false,
  onClose,
  onConfirm,
}: {
  title: string;
  detail: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const close = () => { if (!busy) onClose(); };
  return <Modal
    title={title}
    busy={busy}
    onClose={close}
    footer={<>
      <Button disabled={busy} onClick={close}>取消</Button>
      <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
    </>}
  >
    <p className="ad-confirm-detail">{detail}</p>
  </Modal>;
}

export function StatusBadge({ status }: { status: string }) {
  const bucket = collectionBucket(status);
  return <Badge tone={bucket === "completed" ? "success" : bucket === "failed" ? "danger" : bucket === "running" ? "warning" : "neutral"}>{statusLabel(status)}</Badge>;
}

export function EmptyState({ children }: { children: ComponentChildren }) {
  return typeof children === "string"
    ? <div className="xui-empty"><strong>{children}</strong></div>
    : <div className="xui-empty"><strong>收集任务</strong><div>{children}</div></div>;
}

export function ErrorState({ error, onRetry }: { error: string; onRetry: () => void }) {
  return <div className="xui-error" role="alert">
    <div><strong>读取失败</strong><p>{error}</p></div>
    <Button size="sm" onClick={onRetry}>重新读取</Button>
  </div>;
}

export function Notice({ children, action }: { children: ComponentChildren; action?: ComponentChildren }) {
  return <div className="ad-notice"><span>{children}</span>{action}</div>;
}

export function Section({ title, actions, children }: { title: string; actions?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section className="ad-section">
      <div className="ad-section-title"><strong>{title}</strong><span>{actions}</span></div>
      <div className="ad-section-body">{children}</div>
    </section>
  );
}

function Icon({ children }: { children: ComponentChildren }) {
  return <svg className="ad-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export function RefreshIcon() {
  return <Icon><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></Icon>;
}

export function PlusIcon() {
  return <Icon><path d="M5 12h14" /><path d="M12 5v14" /></Icon>;
}

/** The mark of one collection stage: done, active, failed, skipped or pending. */
export function StageMark({ state }: { state: string }) {
  return <span className="ad-stage-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    {state === "done" ? <path d="M20 6 9 17l-5-5" /> : null}
    {state === "failed" ? <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></> : null}
    {state === "skipped" ? <path d="M6 12h12" /> : null}
  </svg></span>;
}
