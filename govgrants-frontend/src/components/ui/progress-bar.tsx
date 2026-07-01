// src/components/ui/progress-bar.tsx
import { cn, percentageToColor } from '@/lib/utils';

export function ProgressBar({ value, showLabel = true, size = 'md' }: {
  value: number;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const h = size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-4' : 'h-2.5';
  return (
    <div className="flex items-center gap-2">
      <div className={cn('flex-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden', h)}>
        <div
          className={cn('h-full rounded-full transition-all duration-500', {
            'bg-green-500': value >= 75,
            'bg-yellow-500': value >= 50 && value < 75,
            'bg-orange-500': value >= 25 && value < 50,
            'bg-red-500': value < 25,
          })}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
      {showLabel && (
        <span className={cn('text-xs font-medium w-10 text-right', percentageToColor(value))}>
          {value.toFixed(0)}%
        </span>
      )}
    </div>
  );
}
