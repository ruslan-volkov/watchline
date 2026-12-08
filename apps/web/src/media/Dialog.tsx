import { useEffect, useId, useRef } from 'react';

/**
 * A modal dialog on the browser's own `<dialog>`: it traps the focus, closes on Escape and
 * hands the focus back when it closes. `onClose` runs however it was closed.
 */
export function Dialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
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
      onClose={onClose}
      className="m-auto w-[calc(100vw-2rem)] max-w-[28rem] rounded border border-border bg-surface p-lg text-textPrimary shadow-lg backdrop:bg-overlay"
    >
      {open ? (
        <>
          <h2 id={titleId} className="mb-sm text-lg font-bold">
            {title}
          </h2>
          {children}
        </>
      ) : null}
    </dialog>
  );
}

/** The row of buttons at the bottom of a dialog. */
export function DialogActions({ children }: { children: React.ReactNode }) {
  return <div className="mt-lg flex flex-wrap justify-end gap-sm">{children}</div>;
}

const buttonClasses = {
  primary: 'bg-accent text-accentText',
  secondary: 'border border-border text-textPrimary',
  danger: 'border border-danger text-danger',
} as const;

/** A dialog's button. */
export function DialogButton({
  variant = 'secondary',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClasses }) {
  return (
    <button
      type="button"
      {...props}
      className={`rounded px-md py-sm font-semibold disabled:opacity-50 ${buttonClasses[variant]}`}
    />
  );
}
