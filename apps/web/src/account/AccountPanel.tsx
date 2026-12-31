import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { isADialogOpen } from '#lib/openPopups';

export function AccountPanel({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <Popover
      onOpenChange={(open, details) => {
        if (!open && isADialogOpen()) details.cancel();
      }}
    >
      <PopoverTrigger className={className}>{label}</PopoverTrigger>
      <PopoverContent aria-label={label} className="gap-3">
        {children}
      </PopoverContent>
    </Popover>
  );
}
