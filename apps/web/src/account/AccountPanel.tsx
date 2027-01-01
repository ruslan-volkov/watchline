import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { isADialogOpen } from '#lib/openPopups';
import { Icon, type IconName } from '../icons/Icon';

export function AccountPanel({
  label,
  icon,
  className,
  children,
}: {
  label: string;
  icon?: IconName;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <Popover
      onOpenChange={(open, details) => {
        if (!open && isADialogOpen()) details.cancel();
      }}
    >
      <PopoverTrigger className={className}>
        {icon ? (
          <>
            <Icon name={icon} />
            <span className="sr-only">{label}</span>
          </>
        ) : (
          label
        )}
      </PopoverTrigger>
      <PopoverContent aria-label={label} className="w-80 gap-1.5">
        {children}
      </PopoverContent>
    </Popover>
  );
}
