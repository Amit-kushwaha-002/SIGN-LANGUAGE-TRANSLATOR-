import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const { login, continueAsGuest } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = async () => {
    await continueAsGuest();
    navigate('/translator');
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md border border-border rounded-lg bg-surface p-6 space-y-5">
        <div className="space-y-1.5">
          <Logo to="/" />
          <h1 className="text-xl font-semibold text-text-primary pt-2">Sign in to SignBridge AI</h1>
          <p className="text-xs text-text-secondary">
            Access your saved translation history, learning progress, and accessibility settings.
          </p>
        </div>

        {error && (
          <div className="text-xs text-danger bg-red-500/10 border border-red-500/30 rounded-md p-3">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-identifier" className="text-xs font-medium text-text-primary">
              Email or Username
            </label>
            <input
              id="login-identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-xs font-medium text-text-primary">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-3 border-t border-border space-y-3 text-center">
          <button
            type="button"
            onClick={() => void handleGuest()}
            className="w-full py-2 rounded-md border border-border text-xs font-medium text-text-primary hover:bg-surface-subtle"
          >
            Continue in Guest Mode
          </button>
          <p className="text-xs text-text-secondary">
            Need an account?{' '}
            <Link to="/register" className="text-accent font-medium hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
