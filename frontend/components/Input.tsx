import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export default function Input({
  label,
  error,
  helperText,
  className = '',
  ...props
}: InputProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-[var(--ink-secondary)] mb-1.5">
          {label}
        </label>
      )}
      <input
        className={`
          w-full px-4 py-3 sm:py-2.5 min-h-[44px]
          bg-white
          border rounded-md
          text-[var(--ink)] text-base sm:text-sm
          placeholder:text-[var(--ink-muted)]
          focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[var(--ivory)]
          transition-all duration-200
          ${error
            ? 'border-[var(--error)] focus:ring-[var(--error)]'
            : 'border-[var(--border-medium)] hover:border-[var(--border-dark)] focus:border-[var(--columbia-blue)] focus:ring-[var(--columbia-blue)]'
          }
          ${className}
        `}
        {...props}
      />
      {error && (
        <p className="mt-1.5 text-sm text-[var(--error)] flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {error}
        </p>
      )}
      {helperText && !error && (
        <p className="mt-1.5 text-sm text-[var(--ink-tertiary)]">{helperText}</p>
      )}
    </div>
  );
}
