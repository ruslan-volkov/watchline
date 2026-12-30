import { useMenu } from '../lib/useMenu';

export function MenuPanel({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  const { open, menu, panelId, toggle } = useMenu();

  return (
    <div ref={menu} className="sm:relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className={className}
      >
        {label}
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute right-screenPadding z-40 mt-sm flex max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] flex-col gap-md overflow-y-auto overscroll-contain rounded border border-border bg-surface p-md shadow-lg sm:right-0"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
