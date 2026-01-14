import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  ...props
}: ButtonProps) {
  const baseStyles = `
    font-semibold tracking-wide
    rounded-md transition-all duration-200 ease-out
    disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
    focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ivory)]
    active:scale-[0.98]
  `;

  const variants = {
    primary: `
      bg-[var(--columbia-blue)]
      text-white
      hover:bg-[var(--columbia-blue-light)]
      hover:shadow-[var(--shadow-md)]
      focus-visible:ring-[var(--columbia-blue)]
    `,
    secondary: `
      bg-[var(--burgundy)]
      text-white
      hover:bg-[var(--burgundy-light)]
      hover:shadow-[var(--shadow-md)]
      focus-visible:ring-[var(--burgundy)]
    `,
    outline: `
      border border-[var(--border-dark)]
      text-[var(--ink)]
      bg-transparent
      hover:border-[var(--columbia-blue)] hover:text-[var(--columbia-blue)] hover:bg-[var(--columbia-blue)]/5
      focus-visible:ring-[var(--columbia-blue)]
    `,
    ghost: `
      text-[var(--ink-secondary)]
      bg-transparent
      hover:text-[var(--columbia-blue)] hover:bg-[var(--linen)]
      focus-visible:ring-[var(--columbia-blue)]
    `,
  };

  const sizes = {
    sm: 'px-4 py-2 text-sm min-h-[44px]',
    md: 'px-5 py-2.5 text-sm min-h-[44px]',
    lg: 'px-6 py-3 text-base min-h-[48px]',
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
