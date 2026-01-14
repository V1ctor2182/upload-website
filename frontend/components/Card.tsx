import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  accent?: 'blue' | 'burgundy' | 'gold' | 'none';
}

export default function Card({
  children,
  className = '',
  hover = false,
  accent = 'none'
}: CardProps) {
  const accentStyles = {
    blue: 'hover:border-[var(--columbia-blue)]/30',
    burgundy: 'hover:border-[var(--burgundy)]/30',
    gold: 'hover:border-[var(--gold)]/40',
    none: ''
  };

  return (
    <div
      className={`
        bg-white
        border border-[var(--border-light)]
        rounded-lg
        shadow-[var(--shadow-xs)]
        ${hover ? `
          transition-all duration-200 ease-out
          hover:border-[var(--border-medium)]
          hover:translate-y-[-1px]
          hover:shadow-[var(--shadow-md)]
          ${accentStyles[accent]}
        ` : ''}
        ${className}
      `}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = ''
}: {
  children: React.ReactNode;
  className?: string
}) {
  return (
    <div className={`
      px-4 py-4 sm:px-6 sm:py-5
      border-b border-[var(--border-light)]
      ${className}
    `}>
      {children}
    </div>
  );
}

export function CardBody({
  children,
  className = ''
}: {
  children: React.ReactNode;
  className?: string
}) {
  return (
    <div className={`px-4 py-4 sm:px-6 sm:py-5 ${className}`}>
      {children}
    </div>
  );
}

export function CardFooter({
  children,
  className = ''
}: {
  children: React.ReactNode;
  className?: string
}) {
  return (
    <div className={`
      px-4 py-3 sm:px-6 sm:py-4
      border-t border-[var(--border-light)]
      bg-[var(--parchment)]
      rounded-b-lg
      ${className}
    `}>
      {children}
    </div>
  );
}
