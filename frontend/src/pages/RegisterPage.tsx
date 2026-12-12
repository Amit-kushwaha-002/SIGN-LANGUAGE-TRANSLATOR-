import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, continueAsGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ email, username, full_name: fullName, password });
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md border border-border rounded-lg bg-surface p-6 space-y-5">
        <div className="space-y-1.5">
          <Logo to="/" />
          <h1 className="text-xl font-semibold text-text-primary pt-2">Create an account</h1>
          <p className="text-xs text-text-secondary">
            Save your ISL learning progress, bookmarks, and translation history across sessions.
          </p>
        </div>

        {error && (
          <div className="text-xs text-danger bg-red-500/10 border border-red-500/30 rounded-md p-3">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="reg-email" className="text-xs font-medium text-text-primary">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-username" className="text-xs font-medium text-text-primary">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              pattern="^[a-zA-Z0-9_.-]+$"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-fullname" className="text-xs font-medium text-text-primary">
              Full Name (optional)
            </label>
            <input
              id="reg-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-password" className="text-xs font-medium text-text-primary">
              Password (8+ chars, letters &amp; numbers)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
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
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-3 border-t border-border space-y-2.5 text-center">
          <button
            type="button"
            onClick={() => void continueAsGuest().then(() => navigate('/translator'))}
            className="w-full py-2 rounded-md border border-border text-xs font-medium text-text-primary hover:bg-surface-subtle"
          >
            Continue Without Account (Guest Mode)
          </button>
          <p className="text-xs text-text-secondary">
            Already have an account?{' '}
            <Link to="/login" className="text-accent font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
