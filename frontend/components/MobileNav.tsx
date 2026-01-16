'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import Image from 'next/image';
import Button from './Button';

interface MobileNavProps {
  isLoggedIn: boolean;
  onSignOut?: () => void;
  currentPath?: string;
}

const navLinks = [
  { href: '/', label: 'Home', icon: 'home' },
  { href: '/devices', label: 'Devices', icon: 'devices' },
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/upload', label: 'Upload', icon: 'upload' },
  { href: '/history', label: 'History', icon: 'history' },
];

function NavIcon({ type, className }: { type: string; className?: string }) {
  const icons: Record<string, React.ReactElement> = {
    home: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
    devices: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    ),
    dashboard: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
      </svg>
    ),
    upload: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
      </svg>
    ),
    history: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  };
  return icons[type] || null;
}

function MobileNavOverlay({
  isOpen,
  onClose,
  isLoggedIn,
  onSignOut,
  currentPath
}: {
  isOpen: boolean;
  onClose: () => void;
  isLoggedIn: boolean;
  onSignOut?: () => void;
  currentPath?: string;
}) {
  const isActive = (href: string) => currentPath === href;

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop with blur - covers entire screen */}
      <div
        className="fixed inset-0 bg-black/60 lg:hidden"
        style={{
          zIndex: 99998,
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)'
        }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div
        className="fixed top-0 right-0 bottom-0 w-[300px] max-w-[85vw] bg-white shadow-2xl lg:hidden flex flex-col"
        style={{
          zIndex: 99999,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-light)]"
          style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}
        >
          <Link href="/" className="flex items-center gap-3" onClick={onClose}>
            <div className="w-9 h-9 rounded-lg overflow-hidden shadow-sm">
              <Image
                src="/logos/sea-logo.jpg"
                alt="SEA Lab"
                width={36}
                height={36}
                className="object-cover w-full h-full"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base text-[var(--ink)] leading-tight">SEA Lab</span>
              <span className="text-[10px] text-[var(--ink-tertiary)]">Columbia University</span>
            </div>
          </Link>
          <button
            onClick={onClose}
            className="p-2.5 -mr-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--parchment)] transition-colors"
            aria-label="Close menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onClose}
              className={`flex items-center gap-4 px-5 py-4 text-base transition-colors ${
                isActive(link.href)
                  ? 'text-[var(--columbia-blue)] bg-[var(--columbia-blue)]/5 border-r-[3px] border-[var(--columbia-blue)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] hover:bg-[var(--parchment)] active:bg-[var(--linen)]'
              }`}
            >
              <NavIcon type={link.icon} className="w-5 h-5 flex-shrink-0" />
              <span className="font-medium">{link.label}</span>
            </Link>
          ))}
        </nav>

        {/* Auth Section - always at bottom */}
        <div
          className="border-t border-[var(--border-light)] p-5 bg-[var(--parchment)]"
          style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
        >
          {isLoggedIn ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 px-3 py-3 rounded-xl bg-white border border-[var(--border-light)]">
                <div className="w-10 h-10 rounded-full bg-[var(--columbia-blue)] flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[var(--ink)] text-sm font-medium block">Welcome back</span>
                  <span className="text-[var(--ink-tertiary)] text-xs">You are logged in</span>
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  onClose();
                  onSignOut?.();
                }}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Link href="/auth/register" onClick={onClose} className="block">
                <Button className="w-full">
                  Get Started
                </Button>
              </Link>
              <Link href="/auth/login" onClick={onClose} className="block">
                <Button variant="outline" className="w-full">
                  Sign In
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function MobileNav({ isLoggedIn, onSignOut, currentPath }: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Only render portal after mount (client-side only)
  useEffect(() => {
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  // Close menu on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <>
      {/* Hamburger Button - visible only on mobile/tablet */}
      <button
        onClick={() => setIsOpen(true)}
        className="lg:hidden p-2 -mr-2 text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors"
        aria-label="Open menu"
        aria-expanded={isOpen}
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Portal the overlay to document.body to escape stacking contexts */}
      {mounted && createPortal(
        <MobileNavOverlay
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          isLoggedIn={isLoggedIn}
          onSignOut={onSignOut}
          currentPath={currentPath}
        />,
        document.body
      )}
    </>
  );
}
