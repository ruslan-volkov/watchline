import { useEffect, useId, useRef } from 'react';

export function Dialog({
  open,
  title,
  busy = false,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  busy?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={onClose}
      className="m-auto w-[calc(100vw-2rem)] max-w-[28rem] rounded border border-border bg-card p-5 text-foreground shadow-lg backdrop:bg-overlay"
    >
      {open ? (
        <>
          <h2 id={titleId} className="mb-2 text-lg font-bold">
            {title}
          </h2>
          {children}
        </>
      ) : null}
    </dialog>
  );
}

export function DialogActions({ children }: { children: React.ReactNode }) {
  return <div className="mt-5 flex flex-wrap justify-end gap-2">{children}</div>;
}

const buttonClasses = {
  primary: 'border border-primary-edge bg-primary text-primary-foreground',
  secondary: 'border border-border text-foreground',
  danger: 'border border-destructive text-destructive',
} as const;

export function DialogButton({
  variant = 'secondary',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClasses }) {
  return (
    <button
      type="button"
      {...props}
      className={`rounded px-3 py-2 font-semibold disabled:opacity-50 aria-disabled:opacity-50 ${buttonClasses[variant]}`}
    />
  );
}
