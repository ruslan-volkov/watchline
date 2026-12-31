import { cn } from 'cn';

export function Poster({
  title,
  posterPath,
  className,
}: {
  title: string;
  posterPath: string | null;
  className?: string;
}) {
  const shape = 'block aspect-[2/3] w-full bg-muted';
  return posterPath ? (
    <img src={posterPath} alt="" loading="lazy" className={cn(shape, 'object-cover', className)} />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        shape,
        'flex items-center justify-center overflow-hidden p-1 text-center font-heading text-xs font-extrabold text-muted-foreground',
        className,
      )}
    >
      {title}
    </span>
  );
}
