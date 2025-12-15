/**
 * EmptyState Component
 * Displays a message when no data is available
 */

interface EmptyStateProps {
  message: string;
  icon?: string;
}

export default function EmptyState({ message, icon = '📭' }: EmptyStateProps) {
  return (
    <div className="text-center py-12">
      <div className="text-6xl mb-4">{icon}</div>
      <p className="text-gray-500">{message}</p>
    </div>
  );
}
