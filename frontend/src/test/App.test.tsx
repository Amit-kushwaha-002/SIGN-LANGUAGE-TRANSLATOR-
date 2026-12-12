import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ThemeSettingsProvider } from '../context/ThemeSettingsContext';
import { AuthProvider } from '../context/AuthContext';
import { LandingPage } from '../pages/LandingPage';
import { TextToSignPage } from '../pages/TextToSignPage';
import { SettingsPage } from '../pages/SettingsPage';
import { LoginPage } from '../pages/LoginPage';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            authenticated: false,
            mode: 'guest',
            user: null,
          }),
      }),
    ),
  );
});

describe('SignBridge AI Frontend Core', () => {
  it('renders landing page headline and navigation CTAs', () => {
    render(
      <ThemeSettingsProvider>
        <AuthProvider>
          <MemoryRouter>
            <LandingPage />
          </MemoryRouter>
        </AuthProvider>
      </ThemeSettingsProvider>,
    );

    expect(screen.getByText('Communication Without Barriers.')).toBeInTheDocument();
    expect(screen.getByText('Start Translating')).toBeInTheDocument();
    expect(screen.getByText('Learn Sign Language')).toBeInTheDocument();
    expect(screen.getByText('Interface Preview (Not Live Recognition)')).toBeInTheDocument();
  });

  it('switches light and dark theme on click', () => {
    render(
      <ThemeSettingsProvider>
        <AuthProvider>
          <MemoryRouter>
            <LandingPage />
          </MemoryRouter>
        </AuthProvider>
      </ThemeSettingsProvider>,
    );

    const toggleBtn = screen.getByRole('button', { name: /switch to/i });
    fireEvent.click(toggleBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('updates character count and translates text-to-sign form', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/api/translate/text')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                input_text: 'Hello',
                note: 'Word-by-word lookup',
                total_tokens: 1,
                available_assets_count: 0,
                steps: [
                  {
                    token: 'Hello',
                    matched_sign_id: 1,
                    word: 'Hello',
                    category: 'greetings',
                    match_type: 'verified_sign',
                    asset_type: 'none',
                    asset_path: null,
                    verification_status: 'unavailable',
                    source: 'SignBridge AI',
                    license: '',
                    notes: 'No verified video bundled yet.',
                  },
                ],
              }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ authenticated: false, mode: 'guest' }),
        });
      }),
    );

    render(
      <ThemeSettingsProvider>
        <MemoryRouter>
          <TextToSignPage />
        </MemoryRouter>
      </ThemeSettingsProvider>,
    );

    const textarea = screen.getByLabelText('Enter Text to Translate');
    fireEvent.change(textarea, { target: { value: 'Hello' } });
    expect(screen.getByText('5 / 1000')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Translate to Signs/i }));
    expect(await screen.findByText(/Current Sign \(1 of 1\)/i)).toBeInTheDocument();
  });

  it('renders settings controls and login guest option', () => {
    render(
      <ThemeSettingsProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeSettingsProvider>,
    );

    expect(screen.getByText('Sign in to SignBridge AI')).toBeInTheDocument();
    expect(screen.getByText('Continue in Guest Mode')).toBeInTheDocument();
  });
});
