'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody } from '@/components/Card';
import MobileNav from '@/components/MobileNav';
import { useScrollReveal, useStaggeredReveal, useScrollProgress, useParallax } from '@/hooks/useScrollReveal';
import { isAuthenticated, removeAuthToken } from '@/lib/auth';

const devices = [
  { name: 'Fitbit', type: 'OAuth', logo: '/logos/fitbit-logo.jpg' },
  { name: 'Apple Health', type: 'Upload', logo: '/logos/applehealth-logo.webp' },
  { name: 'Oura Ring', type: 'OAuth', logo: '/logos/oura-logo.png' },
  { name: 'WHOOP', type: 'OAuth', logo: '/logos/whoop-logo.png' },
  { name: 'Garmin', type: 'Upload', logo: '/logos/garmin-logo.png' },
  { name: 'Google Fit', type: 'OAuth', logo: '/logos/googlefit-logo.png' },
  { name: 'Samsung', type: 'Upload', logo: '/logos/samsung-logo.webp' },
  { name: 'Polar', type: 'Upload', logo: '/logos/polar-logo.png' },
];

const metrics = [
  {
    iconType: 'heart',
    title: 'Heart Rate',
    desc: 'Continuous BPM tracking'
  },
  {
    iconType: 'chart',
    title: 'HRV Analysis',
    desc: 'Variability insights'
  },
  {
    iconType: 'moon',
    title: 'Sleep Stages',
    desc: 'Deep, REM, Light cycles'
  },
  {
    iconType: 'activity',
    title: 'Activity',
    desc: 'Steps, calories, zones'
  },
];

const MetricIcon = ({ type, className = '' }: { type: string; className?: string }) => {
  const icons = {
    heart: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
      </svg>
    ),
    chart: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    moon: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
      </svg>
    ),
    activity: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  };
  return icons[type as keyof typeof icons] || null;
};

const PrivacyIcon = ({ type, className = '' }: { type: string; className?: string }) => {
  const icons = {
    lock: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
    clipboard: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    ),
    shield: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
    download: (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
      </svg>
    ),
  };
  return icons[type as keyof typeof icons] || null;
};

// Scroll Reveal Component
const ScrollReveal = ({
  children,
  className = '',
  variant = 'up',
  delay = 0
}: {
  children: React.ReactNode;
  className?: string;
  variant?: 'up' | 'scale' | 'left' | 'right';
  delay?: number;
}) => {
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>({ delay });

  const variantClasses = {
    up: 'scroll-reveal',
    scale: 'scroll-reveal-scale',
    left: 'scroll-reveal-left',
    right: 'scroll-reveal-right',
  };

  return (
    <div
      ref={ref}
      className={`${variantClasses[variant]} ${isVisible ? 'visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

// Section Title with animated underline
const SectionTitle = ({
  children,
  subtitle
}: {
  children: React.ReactNode;
  subtitle?: string;
}) => {
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>();

  return (
    <div ref={ref} className={`text-center mb-14 scroll-reveal ${isVisible ? 'visible' : ''}`}>
      <h2 className={`font-display text-3xl md:text-4xl text-[var(--ink)] mb-3 section-title-reveal ${isVisible ? 'visible' : ''}`}>
        {children}
      </h2>
      {subtitle && (
        <p className="text-[var(--ink-secondary)] text-lg">{subtitle}</p>
      )}
    </div>
  );
};

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const scrollProgress = useScrollProgress();
  const { ref: parallaxRef, offset: parallaxOffset } = useParallax(0.3);
  const { containerRef: devicesRef, getItemStyle } = useStaggeredReveal(devices.length, 100, 60);
  const { containerRef: stepsRef, isContainerVisible: stepsVisible } = useStaggeredReveal(3, 0, 120);
  const { containerRef: metricsRef, isContainerVisible: metricsVisible } = useStaggeredReveal(metrics.length, 0, 100);
  const { containerRef: privacyRef, isContainerVisible: privacyVisible } = useStaggeredReveal(4, 200, 80);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoggedIn(isAuthenticated());
  }, []);

  const handleSignOut = () => {
    removeAuthToken();
    setIsLoggedIn(false);
    window.location.href = '/';
  };

  return (
    <main className="min-h-screen bg-[var(--ivory)]">
      {/* Scroll Progress Indicator */}
      <div
        className="scroll-progress"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />

      {/* Subtle Background Pattern */}
      <div className="fixed inset-0 pointer-events-none gradient-mesh" />

      {/* Navigation */}
      <nav className="relative z-10 border-b border-[var(--border-light)] bg-white/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden shadow-[var(--shadow-md)] group-hover:shadow-[var(--shadow-lg)] transition-shadow">
              <Image
                src="/logos/sea-logo.jpg"
                alt="SEA Lab"
                width={40}
                height={40}
                className="object-cover w-full h-full"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base sm:text-lg text-[var(--ink)] leading-tight">SEA Lab</span>
              <span className="text-[10px] sm:text-[11px] text-[var(--ink-tertiary)] tracking-wide">Columbia University</span>
            </div>
          </Link>
          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-6">
            <Link href="/devices" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
              Devices
            </Link>
            {isLoggedIn ? (
              <>
                <Link href="/dashboard" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
                  Dashboard
                </Link>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--columbia-blue)]/10 border border-[var(--columbia-blue)]/20">
                    <div className="w-6 h-6 rounded-full bg-[var(--columbia-blue)] flex items-center justify-center">
                      <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <span className="text-[var(--ink-secondary)] text-xs font-medium">Logged In</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleSignOut}>
                    Sign Out
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Link href="/auth/login" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
                  Sign In
                </Link>
                <Link href="/auth/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
          {/* Mobile Nav */}
          <MobileNav isLoggedIn={isLoggedIn} onSignOut={handleSignOut} currentPath="/" />
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative z-10 pt-12 sm:pt-16 md:pt-20 pb-16 sm:pb-20 md:pb-24 gradient-hero overflow-hidden">
        <div
          ref={parallaxRef}
          className="max-w-6xl mx-auto px-4 sm:px-6"
          style={{ transform: `translateY(${parallaxOffset}px)` }}
        >
          <div className="max-w-3xl mx-auto text-center">
            {/* Lab Badge */}
            <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white border border-[var(--border-light)] shadow-[var(--shadow-sm)] mb-6 sm:mb-8 animate-fade-in">
              <div className="w-2 h-2 rounded-full bg-[var(--columbia-blue)] float-animation" />
              <span className="text-xs sm:text-sm text-[var(--ink-secondary)] font-medium">
                Sense · Empower · Augment
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-[var(--ink)] mb-4 sm:mb-6 leading-[1.15] tracking-tight animate-fade-in-up text-balance">
              Health Data Collection
              <br />
              <span className="text-[var(--columbia-blue)] relative">
                for Research
                <svg
                  className="absolute -bottom-2 left-0 w-full h-3 text-[var(--gold)] opacity-40"
                  viewBox="0 0 200 12"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M0,8 Q50,0 100,8 T200,8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    className="animate-fade-in delay-400"
                    style={{
                      strokeDasharray: 200,
                      strokeDashoffset: 200,
                      animation: 'drawLine 1s ease-out 0.5s forwards'
                    }}
                  />
                </svg>
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-[var(--ink-secondary)] mb-8 sm:mb-10 max-w-2xl mx-auto leading-relaxed animate-fade-in-up delay-100 px-2 sm:px-0">
              The SEA Lab at Columbia University studies human-computer interaction and AI/ML techniques to advance human health and well-being. Contribute your wearable data to support our research.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center animate-fade-in-up delay-200 px-4 sm:px-0">
              <Link href={isLoggedIn ? "/devices" : "/auth/register"} className="w-full sm:w-auto">
                <Button size="lg" className="pulse-glow w-full sm:w-auto">
                  Participate in Research
                </Button>
              </Link>
              <Link href="/devices" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  View Supported Devices
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Decorative floating elements */}
        <div className="absolute top-20 left-10 w-20 h-20 rounded-full bg-[var(--columbia-blue)]/5 float-animation" />
        <div className="absolute bottom-20 right-10 w-32 h-32 rounded-full bg-[var(--gold)]/5 float-animation-delayed" />
        <div className="absolute top-40 right-20 w-16 h-16 rounded-full bg-[var(--burgundy)]/5 float-animation" style={{ animationDelay: '0.5s' }} />
      </section>

      {/* Devices Section */}
      <section className="relative z-10 py-12 sm:py-16 bg-white border-y border-[var(--border-light)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <ScrollReveal>
            <p className="text-center text-[var(--ink-tertiary)] uppercase tracking-widest text-xs mb-8 sm:mb-10 font-semibold">
              Supports 11+ Wearable Platforms
            </p>
          </ScrollReveal>
          <div
            ref={devicesRef}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-3"
          >
            {devices.map((device, index) => (
              <div
                key={device.name}
                style={getItemStyle(index)}
                className="group flex flex-col items-center p-3 sm:p-4 rounded-lg border border-transparent hover:border-[var(--border-light)] hover:bg-[var(--parchment)] transition-all duration-200 cursor-default"
              >
                <div className="w-10 h-10 sm:w-12 sm:h-12 mb-1.5 sm:mb-2 rounded-lg bg-[var(--linen)] flex items-center justify-center overflow-hidden p-1.5 sm:p-2 group-hover:scale-110 transition-transform duration-300">
                  <Image
                    src={device.logo}
                    alt={device.name}
                    width={48}
                    height={48}
                    className="object-contain w-full h-full"
                  />
                </div>
                <span className="text-[var(--ink)] text-sm font-medium">{device.name}</span>
                <span className={`text-xs mt-0.5 font-medium ${device.type === 'OAuth' ? 'text-[var(--columbia-blue)]' : 'text-[var(--burgundy)]'}`}>
                  {device.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="relative z-10 py-14 sm:py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <SectionTitle subtitle="Three simple steps to contribute your data">
            How It Works
          </SectionTitle>

          <div
            ref={stepsRef}
            className="grid gap-4 sm:gap-6 md:grid-cols-3"
          >
            {[
              {
                step: '01',
                title: 'Connect',
                desc: 'Link devices via OAuth or upload your health data exports. We support all major formats.',
                accent: 'burgundy'
              },
              {
                step: '02',
                title: 'Process',
                desc: 'Our system normalizes data from different sources into a unified, research-ready format.',
                accent: 'blue'
              },
              {
                step: '03',
                title: 'Contribute',
                desc: 'Your anonymized data helps advance research in health technology and well-being.',
                accent: 'gold'
              }
            ].map((item, index) => (
              <div
                key={item.step}
                style={{
                  opacity: stepsVisible ? 1 : 0,
                  transform: stepsVisible ? 'translateY(0) rotate(0deg)' : 'translateY(40px) rotate(-1deg)',
                  transition: 'opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1), transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                  transitionDelay: `${index * 150}ms`,
                }}
              >
                <Card hover className="relative overflow-hidden h-full group">
                  <CardBody className="p-8">
                    <span className={`font-display text-6xl font-bold absolute -top-2 -right-2 transition-transform duration-500 group-hover:scale-110 ${
                      item.accent === 'burgundy' ? 'text-[var(--burgundy)]/10' :
                      item.accent === 'blue' ? 'text-[var(--columbia-blue)]/10' :
                      'text-[var(--gold)]/15'
                    }`}>
                      {item.step}
                    </span>
                    <div className={`w-10 h-10 rounded-lg mb-5 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 ${
                      item.accent === 'burgundy' ? 'bg-[var(--burgundy-pale)]' :
                      item.accent === 'blue' ? 'bg-[var(--columbia-blue)]/10' :
                      'bg-[var(--gold-pale)]'
                    }`}>
                      <div className={`w-2.5 h-2.5 rounded-full ${
                        item.accent === 'burgundy' ? 'bg-[var(--burgundy)]' :
                        item.accent === 'blue' ? 'bg-[var(--columbia-blue)]' :
                        'bg-[var(--gold)]'
                      }`} />
                    </div>
                    <h3 className="font-display text-xl text-[var(--ink)] mb-2">{item.title}</h3>
                    <p className="text-[var(--ink-secondary)] leading-relaxed text-sm">{item.desc}</p>
                  </CardBody>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Metrics Section */}
      <section className="relative z-10 py-14 sm:py-16 md:py-20 bg-[var(--parchment)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <SectionTitle subtitle="Comprehensive health metrics from your wearables">
            Data We Collect
          </SectionTitle>

          <div
            ref={metricsRef}
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5"
          >
            {metrics.map((metric, i) => (
              <div
                key={metric.title}
                style={{
                  opacity: metricsVisible ? 1 : 0,
                  transform: metricsVisible ? 'translateY(0) scale(1)' : 'translateY(30px) scale(0.95)',
                  transition: 'opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1), transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
                  transitionDelay: `${i * 100}ms`,
                }}
                className="group p-4 sm:p-6 rounded-lg bg-white border border-[var(--border-light)] hover:border-[var(--border-medium)] hover:shadow-[var(--shadow-md)] transition-all duration-200 text-center"
              >
                <div className={`w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-3 sm:mb-4 rounded-lg flex items-center justify-center ${
                  i % 2 === 0 ? 'bg-[var(--burgundy-pale)] text-[var(--burgundy)]' : 'bg-[var(--columbia-blue)]/10 text-[var(--columbia-blue)]'
                } group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}>
                  <MetricIcon type={metric.iconType} className="w-6 h-6 sm:w-7 sm:h-7" />
                </div>
                <h3 className="font-display text-base sm:text-lg text-[var(--ink)] mb-1">{metric.title}</h3>
                <p className="text-[var(--ink-tertiary)] text-xs sm:text-sm">{metric.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy Section */}
      <section className="relative z-10 py-14 sm:py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <ScrollReveal variant="scale">
            <Card className="overflow-hidden border-[var(--columbia-blue)]/20">
              <div className="relative p-6 sm:p-10 md:p-14">
                <div className="absolute inset-0 bg-[var(--columbia-blue)]/5" />

                <div className="relative text-center">
                  <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[var(--columbia-blue)]/10 flex items-center justify-center float-animation">
                    <svg className="w-8 h-8 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>

                  <h2 className="font-display text-2xl md:text-3xl text-[var(--ink)] mb-3">
                    Your Privacy Matters
                  </h2>
                  <p className="text-[var(--ink-secondary)] text-lg mb-8 max-w-xl mx-auto">
                    All data is encrypted and handled according to Columbia University&apos;s IRB protocols. Your privacy and data security are our top priorities.
                  </p>

                  <div
                    ref={privacyRef}
                    className="grid grid-cols-2 md:grid-cols-4 gap-6"
                  >
                    {[
                      { iconType: 'lock', label: 'Encrypted' },
                      { iconType: 'clipboard', label: 'IRB Approved' },
                      { iconType: 'shield', label: 'Secure Storage' },
                      { iconType: 'download', label: 'Data Export' },
                    ].map((item, index) => (
                      <div
                        key={item.label}
                        className="flex flex-col items-center group"
                        style={{
                          opacity: privacyVisible ? 1 : 0,
                          transform: privacyVisible ? 'translateY(0)' : 'translateY(20px)',
                          transition: 'opacity 0.5s cubic-bezier(0.22, 1, 0.36, 1), transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
                          transitionDelay: `${200 + index * 80}ms`,
                        }}
                      >
                        <div className="w-10 h-10 mb-2 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center text-[var(--columbia-blue)] group-hover:scale-110 group-hover:bg-[var(--columbia-blue)]/20 transition-all duration-300">
                          <PrivacyIcon type={item.iconType} className="w-5 h-5" />
                        </div>
                        <span className="text-[var(--ink-secondary)] text-sm font-medium">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </ScrollReveal>
        </div>
      </section>

      {/* CTA Section - Scientific Elegance */}
      <section className="relative z-10 py-16 sm:py-20 md:py-24 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <ScrollReveal>
            <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0d2847] via-[var(--columbia-blue)] to-[#1a3a5c] shadow-2xl">
              {/* Animated Pulse Grid Background */}
              <div className="absolute inset-0 overflow-hidden">
                {/* Base gradient overlay */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(184,134,11,0.15),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(139,41,66,0.1),transparent_50%)]" />

                {/* Animated pulse lines - EKG inspired */}
                <svg className="absolute inset-0 w-full h-full opacity-20" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="pulseGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                      <stop offset="50%" stopColor="rgba(255,255,255,0.8)" />
                      <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                    </linearGradient>
                    <linearGradient id="pulseGradientGold" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="rgba(184,134,11,0)" />
                      <stop offset="50%" stopColor="rgba(184,134,11,0.6)" />
                      <stop offset="100%" stopColor="rgba(184,134,11,0)" />
                    </linearGradient>
                  </defs>
                  {/* Horizontal pulse lines */}
                  <path
                    d="M0,40 L60,40 L70,20 L80,60 L90,30 L100,50 L110,40 L200,40 L210,15 L220,65 L230,35 L240,55 L250,40 L400,40"
                    fill="none"
                    stroke="url(#pulseGradient)"
                    strokeWidth="1.5"
                    className="cta-pulse-line"
                    style={{ transform: 'translateY(30%)' }}
                  />
                  <path
                    d="M-100,60 L0,60 L10,35 L20,85 L30,50 L40,70 L50,60 L150,60 L160,30 L170,90 L180,55 L190,75 L200,60 L350,60"
                    fill="none"
                    stroke="url(#pulseGradientGold)"
                    strokeWidth="1"
                    className="cta-pulse-line-delayed"
                    style={{ transform: 'translateY(60%)' }}
                  />
                </svg>

                {/* Floating data points */}
                <div className="absolute top-[20%] left-[15%] w-2 h-2 rounded-full bg-white/30 cta-float-dot" />
                <div className="absolute top-[60%] left-[25%] w-1.5 h-1.5 rounded-full bg-[var(--gold)]/40 cta-float-dot-delayed" />
                <div className="absolute top-[30%] right-[20%] w-2.5 h-2.5 rounded-full bg-white/20 cta-float-dot" style={{ animationDelay: '1s' }} />
                <div className="absolute top-[70%] right-[30%] w-1.5 h-1.5 rounded-full bg-[var(--gold)]/30 cta-float-dot-delayed" style={{ animationDelay: '0.5s' }} />
                <div className="absolute top-[45%] left-[8%] w-1 h-1 rounded-full bg-white/40 cta-float-dot" style={{ animationDelay: '1.5s' }} />
                <div className="absolute top-[55%] right-[12%] w-2 h-2 rounded-full bg-white/25 cta-float-dot-delayed" style={{ animationDelay: '0.8s' }} />

                {/* Subtle grid pattern */}
                <div
                  className="absolute inset-0 opacity-[0.03]"
                  style={{
                    backgroundImage: `
                      linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
                    `,
                    backgroundSize: '40px 40px'
                  }}
                />
              </div>

              {/* Content */}
              <div className="relative px-4 sm:px-8 py-12 sm:py-16 md:py-20 lg:py-24">
                <div className="max-w-2xl mx-auto text-center">
                  {/* Decorative top accent */}
                  <div className="flex items-center justify-center gap-3 mb-8">
                    <div className="h-px w-12 bg-gradient-to-r from-transparent to-white/40" />
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)] cta-heartbeat" />
                      <span className="text-white/60 text-xs uppercase tracking-[0.2em] font-medium">Research Opportunity</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--gold)] cta-heartbeat" style={{ animationDelay: '0.5s' }} />
                    </div>
                    <div className="h-px w-12 bg-gradient-to-l from-transparent to-white/40" />
                  </div>

                  {/* Main heading with flourish */}
                  <h2 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-white mb-4 leading-[1.1] tracking-tight">
                    Ready to
                    <span className="block mt-1 relative">
                      <span className="relative z-10 bg-gradient-to-r from-white via-[var(--gold)] to-white bg-clip-text text-transparent bg-[length:200%_auto] cta-shimmer-text">
                        Contribute?
                      </span>
                    </span>
                  </h2>

                  {/* Subtext with better hierarchy */}
                  <p className="text-white/70 text-base sm:text-lg md:text-xl mb-8 sm:mb-10 max-w-lg mx-auto leading-relaxed px-2">
                    Join our research study at <span className="text-white/90 font-medium">Columbia University</span> and help advance the future of health technology.
                  </p>

                  {/* CTA Button Group */}
                  <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center px-2">
                    <Link href={isLoggedIn ? "/devices" : "/auth/register"} className="group w-full sm:w-auto">
                      <button className="relative w-full sm:w-auto px-6 sm:px-8 py-3 sm:py-4 bg-white text-[var(--columbia-blue)] font-bold rounded-lg overflow-hidden transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.2)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.3)] hover:scale-[1.02] active:scale-[0.98]">
                        {/* Button shimmer effect */}
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-[var(--columbia-blue)]/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                        <span className="relative flex items-center justify-center gap-2">
                          Start Participation
                          <svg className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                          </svg>
                        </span>
                      </button>
                    </Link>

                    <Link href="/devices" className="group w-full sm:w-auto">
                      <button className="w-full sm:w-auto px-5 sm:px-6 py-3 sm:py-4 text-white/80 font-medium rounded-lg border border-white/20 hover:border-white/40 hover:bg-white/5 hover:text-white transition-all duration-300 flex items-center justify-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                        </svg>
                        View Compatible Devices
                      </button>
                    </Link>
                  </div>

                  {/* Trust indicators */}
                  <div className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t border-white/10">
                    <div className="flex flex-wrap justify-center items-center gap-4 sm:gap-6 md:gap-10 text-white/50 text-xs sm:text-sm">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-green-400/70" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span>IRB Approved</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-[var(--gold)]/70" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                        </svg>
                        <span>256-bit Encryption</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>~5 min setup</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom decorative wave */}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[var(--gold)]/50 to-transparent" />
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[var(--border-light)] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <ScrollReveal>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 sm:gap-10">
              <div className="md:col-span-2">
                <Link href="/" className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-lg overflow-hidden">
                    <Image
                      src="/logos/sea-logo.jpg"
                      alt="SEA Lab"
                      width={36}
                      height={36}
                      className="object-cover w-full h-full"
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-display text-[var(--ink)]">SEA Lab</span>
                    <span className="text-[11px] text-[var(--ink-tertiary)]">Columbia University</span>
                  </div>
                </Link>
                <p className="text-[var(--ink-tertiary)] text-sm leading-relaxed max-w-sm">
                  The SEA (Sense, Empower, Augment) Lab focuses on designing, developing, and deploying innovative HCI and AI/ML techniques to advance human health and well-being.
                </p>
              </div>

              <div>
                <h4 className="font-display text-[var(--ink)] mb-4 text-sm">Platform</h4>
                <ul className="space-y-2.5 text-sm">
                  <li><Link href="/devices" className="text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors">Supported Devices</Link></li>
                  <li><Link href="/upload" className="text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors">Upload Data</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="font-display text-[var(--ink)] mb-4 text-sm">Resources</h4>
                <ul className="space-y-2.5 text-sm">
                  <li><a href="https://orsonxu.com/sea-lab" target="_blank" rel="noopener noreferrer" className="text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors">Lab Website</a></li>
                  <li><a href="#" className="text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors">Privacy Policy</a></li>
                  <li><a href="#" className="text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors">Contact</a></li>
                </ul>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-[var(--border-light)] flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-[var(--ink-muted)] text-sm">
                &copy; 2025 SEA Lab, Columbia University. All rights reserved.
              </p>
              <p className="text-[var(--ink-muted)] text-xs">
                Led by Dr. Xuhai &quot;Orson&quot; Xu
              </p>
            </div>
          </ScrollReveal>
        </div>
      </footer>
    </main>
  );
}
