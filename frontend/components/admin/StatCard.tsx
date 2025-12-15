/**
 * StatCard Component
 * Displays a statistic with label, value, subtext, and optional icon
 */

interface StatCardProps {
  label: string;
  value: number | null | undefined;
  subtext: string;
  icon?: string;
  danger?: boolean;
}

export default function StatCard({
  label,
  value,
  subtext,
  icon,
  danger = false,
}: StatCardProps) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p
            className={`text-3xl font-semibold mt-2 ${danger ? 'text-red-600' : 'text-gray-900'
              }`}
          >
            {value?.toLocaleString() ?? '0'}
          </p>
          <p className="text-sm text-gray-500 mt-1">{subtext}</p>
        </div>
        {icon && <div className="text-4xl">{icon}</div>}
      </div>
    </div >
  );
}
