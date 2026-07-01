// src/components/ui/stat-card.tsx
import { cn, formatNumber } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  color?: 'blue' | 'green' | 'purple' | 'orange' | 'red';
  className?: string;
}

const colorMap = {
  blue:   'bg-blue-50 text-blue-600 dark:bg-blue-900/20',
  green:  'bg-green-50 text-green-600 dark:bg-green-900/20',
  purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20',
  orange: 'bg-orange-50 text-orange-600 dark:bg-orange-900/20',
  red:    'bg-red-50 text-red-600 dark:bg-red-900/20',
};

export function StatCard({ label, value, icon: Icon, change, changeType = 'neutral', color = 'blue', className }: StatCardProps) {
  return (
    <div className={cn('bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow', className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {typeof value === 'number' ? formatNumber(value) : value}
          </p>
          {change && (
            <p className={cn('text-xs mt-1', {
              'text-green-600': changeType === 'positive',
              'text-red-500':   changeType === 'negative',
              'text-gray-400':  changeType === 'neutral',
            })}>
              {change}
            </p>
          )}
        </div>
        <div className={cn('p-3 rounded-xl', colorMap[color])}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
