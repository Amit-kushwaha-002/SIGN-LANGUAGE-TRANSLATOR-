import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  Cpu,
  GraduationCap,
  Layers,
  MessageSquareText,
  Mic,
  Moon,
  ShieldCheck,
  Sun,
  Volume2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { StatusBadge } from '../components/StatusBadge';
import { useThemeSettings } from '../context/ThemeSettingsContext';

const FAQS = [
  {
    q: 'Is Indian Sign Language (ISL) the same as ASL?',
    a: 'No. ISL has distinct grammar, vocabulary, and two-handed alphabet fingerspelling configurations. SignBridge AI explicitly separates ISL pipelines and never substitutes ASL datasets or media as ISL.',
  },
  {
    q: 'Does the camera feed get recorded or uploaded to a server?',
    a: 'No. Hand landmarks (21 3D points per hand) are extracted directly in your browser using MediaPipe Tasks. Raw video footage and microphone audio are not stored by default.',
  },
  {
    q: 'What happens if a trained ISL recognition model is not loaded yet?',
    a: 'Hand tracking and 21-landmark skeleton visualization still run in real time, and the interface clearly informs you that gesture classification requires a trained ISL model rather than showing arbitrary predictions.',
  },
  {
    q: 'Can I use SignBridge AI without creating an account?',
    a: 'Yes. Guest mode supports live translation, text-to-sign, voice-to-sign, dictionary browsing, learning progress, and session history stored cleanly in an isolated guest session.',
  },
];

export function LandingPage() {
  const { resolvedTheme, cycleTheme } = useThemeSettings();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-canvas text-text-primary">
      {/* Top Navigation */}
      <header className="border-b border-border bg-surface sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo to="/" />

          <nav className="hidden md:flex items-center gap-6 text-sm text-text-secondary">
            <a href="#home" className="hover:text-text-primary transition-colors">
              Home
            </a>
            <a href="#features" className="hover:text-text-primary transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-text-primary transition-colors">
              How It Works
            </a>
            <Link to="/learn" className="hover:text-text-primary transition-colors">
              Learn ISL
            </Link>
            <Link to="/about" className="hover:text-text-primary transition-colors">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={cycleTheme}
              className="p-2 rounded-md border border-border bg-surface hover:bg-surface-subtle text-text-secondary hover:text-text-primary"
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <Link
              to="/translator"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
            >
              Launch Translator
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section id="home" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:col-span-6 space-y-5"
            >
              <StatusBadge tone="accent">Indian Sign Language · Accessibility Platform</StatusBadge>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-primary leading-tight">
                Communication Without Barriers.
              </h1>
              <p className="text-base text-text-secondary leading-relaxed max-w-xl">
                Translate Indian Sign Language into text and speech, and make everyday conversations
                more accessible with AI-powered communication tools.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/translator"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
                >
                  Start Translating
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/learn"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-border bg-surface text-text-primary text-sm font-medium hover:bg-surface-subtle transition-colors"
                >
                  Learn Sign Language
                </Link>
              </div>
              <p className="text-xs text-text-secondary">
                SignBridge AI — Breaking Barriers, Connecting People.
              </p>
            </motion.div>

            {/* Product Preview (Explicitly labeled as preview, not live recognition) */}
            <div className="lg:col-span-6">
              <div className="border border-border rounded-lg bg-surface shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-surface-subtle flex items-center justify-between">
                  <span className="text-xs font-medium text-text-primary">
                    Live Translator Workspace
                  </span>
                  <StatusBadge tone="neutral">Interface Preview (Not Live Recognition)</StatusBadge>
                </div>
                <div className="p-4 grid sm:grid-cols-5 gap-4">
                  <div className="sm:col-span-3 border border-border rounded-md bg-canvas aspect-video flex flex-col items-center justify-center p-4 text-center">
                    <Camera className="w-7 h-7 text-accent mb-2" />
                    <div className="text-xs font-medium text-text-primary">
                      Browser Webcam + 21-Landmark Overlay
                    </div>
                    <div className="text-[11px] text-text-secondary mt-1">
                      MediaPipe HandLandmarker (1–2 hands) · Real-time FPS &amp; handedness
                    </div>
                  </div>
                  <div className="sm:col-span-2 flex flex-col justify-between gap-3">
                    <div className="border border-border rounded-md p-3 bg-surface-subtle/40 space-y-2">
                      <div className="text-[11px] uppercase tracking-wider text-text-secondary">
                        Sample Output Flow
                      </div>
                      <div className="text-sm font-semibold text-text-primary">
                        Hello, Welcome
                      </div>
                      <div className="text-[11px] text-text-secondary">
                        Raw tokens: [&ldquo;Hello&rdquo;, &ldquo;Welcome&rdquo;]
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-text-secondary">
                      <Volume2 className="w-3.5 h-3.5 text-accent" />
                      <span>Web Speech Synthesis · Transcript Export</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem & Solution */}
        <section className="border-t border-border bg-surface">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-text-primary">The Communication Gap</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                Sign language users routinely encounter friction in hospitals, classrooms, workplaces,
                and public services where most non-signers cannot understand Indian Sign Language.
                Existing demos often conflate ASL with ISL or hide missing model readiness behind
                simulated output.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-text-primary">Our Engineering Approach</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                SignBridge AI combines browser-side MediaPipe Hand Landmarker tracking with a modular
                FastAPI backend, Scikit-learn static gesture classifiers, TensorFlow/Keras LSTM/GRU
                temporal models, Web Speech synthesis/recognition, and a verified ISL dictionary.
              </p>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="features" className="border-t border-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-text-primary">
                Core Translation Capabilities
              </h2>
              <p className="text-sm text-text-secondary mt-1">
                Two-way communication tools built on real browser APIs and modular ML pipelines.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  icon: Camera,
                  title: 'Sign to Text & Speech',
                  desc: 'Two-hand 21-point landmark extraction streamed over WebSocket for static and temporal ISL inference.',
                  to: '/translator',
                },
                {
                  icon: MessageSquareText,
                  title: 'Text to Sign',
                  desc: 'Tokenizes English phrases against verified ISL sign assets with transparent availability indicators.',
                  to: '/text-to-sign',
                },
                {
                  icon: Mic,
                  title: 'Voice to Sign',
                  desc: 'Live English and Hindi speech recognition converted to editable text and sign sequence playback.',
                  to: '/voice-to-sign',
                },
                {
                  icon: GraduationCap,
                  title: 'Learn ISL & Dictionary',
                  desc: 'Structured ISL vocabulary across alphabets, numbers, greetings, daily communication, and emergency signs.',
                  to: '/learn',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.title}
                    to={card.to}
                    className="border border-border rounded-lg bg-surface p-5 hover:border-accent/60 transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="w-9 h-9 rounded-md bg-surface-subtle border border-border flex items-center justify-center">
                        <Icon className="w-4 h-4 text-accent" />
                      </div>
                      <h3 className="text-sm font-semibold text-text-primary">{card.title}</h3>
                      <p className="text-xs text-text-secondary leading-relaxed">{card.desc}</p>
                    </div>
                    <span className="text-xs font-medium text-accent inline-flex items-center gap-1">
                      Open tool <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-border bg-surface">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-text-primary">How the Technology Works</h2>
              <p className="text-sm text-text-secondary mt-1">
                End-to-end landmark extraction, handedness-aware normalization, and temporal smoothing.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {[
                {
                  step: '01',
                  title: 'Browser Landmark Tracking',
                  desc: 'MediaDevices API captures webcam frames locally; MediaPipe HandLandmarker extracts 21 3D points per hand plus Left/Right handedness.',
                },
                {
                  step: '02',
                  title: 'Feature Normalization & ML',
                  desc: 'Wrist-centered, palm-scaled 128-dim vectors feed Scikit-learn static classifiers or 30–60 frame TensorFlow LSTM/GRU temporal models.',
                },
                {
                  step: '03',
                  title: 'Deterministic Assembly & Speech',
                  desc: 'Sliding-window smoothing and cooldown filters confirm signs into editable sentences, ready for Web Speech synthesis and history export.',
                },
              ].map((item) => (
                <div key={item.step} className="border border-border rounded-lg p-5 bg-canvas">
                  <div className="text-xs font-mono text-accent font-semibold mb-2">
                    STEP {item.step}
                  </div>
                  <h3 className="text-sm font-semibold text-text-primary mb-1.5">{item.title}</h3>
                  <p className="text-xs text-text-secondary leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Accessibility & Tech Stack */}
        <section className="border-t border-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-6">
            <div className="border border-border rounded-lg bg-surface p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                <ShieldCheck className="w-4 h-4 text-accent" />
                Accessibility & Privacy by Design
              </div>
              <ul className="text-xs text-text-secondary space-y-2 list-disc list-inside">
                <li>WCAG 2.2 AA contrast, keyboard navigation, and screen reader labels</li>
                <li>Light, dark, system, high-contrast, font-size, and reduced-motion modes</li>
                <li>No raw video or microphone audio stored by default</li>
                <li>Full guest mode access without mandatory account creation</li>
              </ul>
            </div>

            <div className="border border-border rounded-lg bg-surface p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                <Layers className="w-4 h-4 text-accent" />
                Project Technology Stack
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="border border-border rounded p-2.5 bg-canvas">
                  <div className="font-medium text-text-primary flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-accent" /> Frontend
                  </div>
                  <div className="text-text-secondary mt-1">
                    React, TypeScript, Vite, Tailwind, Recharts, MediaPipe Tasks
                  </div>
                </div>
                <div className="border border-border rounded p-2.5 bg-canvas">
                  <div className="font-medium text-text-primary flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-accent" /> Backend &amp; AI
                  </div>
                  <div className="text-text-secondary mt-1">
                    FastAPI, WebSockets, SQLAlchemy, SQLite, Scikit-learn, TensorFlow LSTM/GRU
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-border bg-surface">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-5">
            <h2 className="text-xl font-semibold text-text-primary">Frequently Asked Questions</h2>
            <div className="divide-y divide-border border border-border rounded-lg bg-canvas">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-medium text-text-primary hover:bg-surface-subtle/50"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-text-secondary shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-xs text-text-secondary leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-canvas">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Logo to="/" />
            <p className="text-xs text-text-secondary">
              Breaking Barriers, Connecting People. Final-year engineering project.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-text-secondary">
            <Link to="/dashboard" className="hover:text-text-primary">
              Dashboard
            </Link>
            <Link to="/translator" className="hover:text-text-primary">
              Translator
            </Link>
            <Link to="/dictionary" className="hover:text-text-primary">
              Dictionary
            </Link>
            <Link to="/about" className="hover:text-text-primary">
              About
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
