/**
 * StatusBadge Component
 * Displays a colored badge for various status values
 */

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const colors: Record<string, string> = {
    // Connection status
    connected: 'bg-green-100 text-green-800',
    disconnected: 'bg-gray-100 text-gray-800',
    error: 'bg-red-100 text-red-800',

    // Sync status
    success: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    running: 'bg-blue-100 text-blue-800',
    partial_success: 'bg-yellow-100 text-yellow-800',

    // Error status
    active: 'bg-red-100 text-red-800',
    acknowledged: 'bg-yellow-100 text-yellow-800',
    resolved: 'bg-green-100 text-green-800',

    // Sync run item status
    skipped: 'bg-gray-100 text-gray-800',
  };

  const colorClass = colors[status.toLowerCase()] || 'bg-gray-100 text-gray-800';

  return (
    <span className={`px-2 py-1 text-xs font-medium rounded ${colorClass}`}>
      {status}
    </span>
  );
}
