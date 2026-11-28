// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

// ── controllable mock of the Supabase client ─────────────────────────────
// Variables prefixed `mock` are visible inside the vi.mock factory.
const mockState = {
  session: null as { user: { id: string; email: string; user_metadata?: Record<string, unknown> } } | null,
  access: [] as unknown[],
  accessError: null as string | null,
  requestCalls: [] as Array<{ args: unknown }>,
  rpcError: null as string | null,
};

const signUp = vi.fn();
const signInWithPassword = vi.fn();

vi.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: mockState.session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: async () => ({ error: null }),
      signUp: (...a: unknown[]) => signUp(...a),
      signInWithPassword: (...a: unknown[]) => signInWithPassword(...a),
      resend: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
    rpc: (name: string, args?: unknown) => {
      if (name === 'my_access') {
        if (mockState.accessError) return Promise.resolve({ data: null, error: { message: mockState.accessError } });
        return Promise.resolve({ data: mockState.access, error: null });
      }
      if (name === 'request_access') {
        mockState.requestCalls.push({ args });
        if (mockState.rpcError) return Promise.resolve({ data: null, error: { message: mockState.rpcError } });
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve({ data: null, error: { message: `unexpected rpc ${name}` } });
    },
  },
  supabaseConfigured: true,
  authEmailRedirectTo: () => 'http://localhost:3000/',
}));

import { AuthProvider } from '../src/auth/AuthContext';
import { SignUpPage } from '../src/auth/AuthPages';
import { AccessGate } from '../src/access/AccessGate';
import { AccountPage } from '../src/access/AccountPage';
import { requestSiteAccess } from '../src/access/access';

const SESSION = { user: { id: 'u1', email: 'aisha@example.com', user_metadata: { full_name: 'Aisha' } } };

const PENDING_ROWS = [
  { site: 'somali-reading', site_name: 'SomaliReading', status: 'pending', request_status: 'pending', plan_id: 'sr-website-access', approved: false, granted_at: null, expires_at: null, reason: null },
  { site: 'jolly-phonetic', site_name: 'JollyPhonetic', status: 'none', request_status: null, plan_id: null, approved: false, granted_at: null, expires_at: null, reason: null },
];

const APPROVED_ROWS = [
  { site: 'somali-reading', site_name: 'SomaliReading', status: 'active', request_status: 'approved', plan_id: 'sr-website-lessons', approved: true, granted_at: '2026-01-15', expires_at: null, reason: null },
  { site: 'jolly-phonetic', site_name: 'JollyPhonetic', status: 'active', request_status: 'approved', plan_id: 'jp-website-access', approved: true, granted_at: '2025-12-01', expires_at: '2026-12-01', reason: null },
];

function GateProbe() {
  return (
    <AuthProvider>
      <AccessGate>
        <div data-testid="learning-content">MADASHA</div>
      </AccessGate>
    </AuthProvider>
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  mockState.session = null;
  mockState.access = [];
  mockState.accessError = null;
  mockState.rpcError = null;
  mockState.requestCalls = [];
});

beforeEach(() => {
  signUp.mockReset();
  signInWithPassword.mockReset();
  window.location.hash = '#/dugsi';
});

describe('AccessGate', () => {
  it('shows a sign-in prompt and hides content for signed-out visitors', async () => {
    render(<GateProbe />);
    const link = await screen.findByRole('link', { name: /Soo gal · Sign in/ });
    expect(link.getAttribute('href')).toContain('#/signin');
    expect(screen.queryByTestId('learning-content')).toBeNull();
    expect(screen.getByRole('link', { name: /Samee akoon · Create account/ })).toBeTruthy();
  });

  it('shows "awaiting approval" for a signed-in pending customer', async () => {
    mockState.session = SESSION;
    mockState.access = PENDING_ROWS;
    render(<GateProbe />);
    expect(await screen.findByText('Akoonkaaga waa la sugayaa ogolaansho.')).toBeTruthy();
    expect(screen.getByText('Your account is awaiting approval.')).toBeTruthy();
    expect(screen.queryByTestId('learning-content')).toBeNull();
  });

  it('renders the content only when the server row says approved', async () => {
    mockState.session = SESSION;
    mockState.access = APPROVED_ROWS;
    render(<GateProbe />);
    await waitFor(() => expect(screen.getByTestId('learning-content')).toBeTruthy());
  });

  it('shows the reason when access is suspended, with the help page for getting in touch', async () => {
    mockState.session = SESSION;
    mockState.access = [{ ...PENDING_ROWS[0], status: 'suspended', approved: false, reason: 'Payment not verified' }];
    render(<GateProbe />);
    expect(await screen.findByText(/waa la joojiyay/)).toBeTruthy();
    expect(screen.getByText('Payment not verified')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Bogga caawinta · Help page/ })).toBeTruthy();
    expect(screen.queryByTestId('learning-content')).toBeNull();
  });

  it('treats an active-but-unapproved row as expired (server evaluates expiry)', async () => {
    mockState.session = SESSION;
    mockState.access = [{ ...APPROVED_ROWS[0], approved: false }];
    render(<GateProbe />);
    expect(await screen.findByText(/wuu dhamaayay/)).toBeTruthy();
    expect(screen.queryByTestId('learning-content')).toBeNull();
  });

  it('tells the truth about a rejected request and offers a new one', async () => {
    mockState.session = SESSION;
    mockState.access = [{ ...PENDING_ROWS[0], status: 'none', request_status: 'rejected', reason: 'No recorded payment' }];
    render(<GateProbe />);
    expect(await screen.findByText(/waa la diidiyay/)).toBeTruthy();
    expect(screen.getByText(/person reviewed the request and did not approve it/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /File a new request/ }));
    await waitFor(() => {
      const call = mockState.requestCalls.at(-1);
      expect((call!.args as { p_site: string }).p_site).toBe('somali-reading');
    });
  });

  it('files a request for this site when none exists', async () => {
    mockState.session = SESSION;
    mockState.access = [{ ...PENDING_ROWS[0], status: 'none', request_status: null }];
    render(<GateProbe />);
    const button = await screen.findByRole('button', { name: /Soo gudbi codsiga · Request access/ });
    fireEvent.click(button);
    await waitFor(() => {
      const call = mockState.requestCalls.at(-1);
      expect(call).toBeTruthy();
      expect((call!.args as { p_site: string }).p_site).toBe('somali-reading');
    });
  });
});

describe('requestSiteAccess', () => {
  it('always targets somali-reading and passes plan, name and phone', async () => {
    await requestSiteAccess({ planId: 'sr-website-lessons', fullName: 'Aisha', phone: '+252 63 000 0000' });
    expect(mockState.requestCalls).toHaveLength(1);
    expect(mockState.requestCalls[0].args).toEqual({
      p_site: 'somali-reading',
      p_plan: 'sr-website-lessons',
      p_full_name: 'Aisha',
      p_phone: '+252 63 000 0000',
    });
  });
});

describe('remembered registration', () => {
  it('files the request automatically once a session appears', async () => {
    localStorage.setItem('sr-pending-registration', JSON.stringify({
      email: 'aisha@example.com', fullName: 'Aisha', phone: '+252 63 111 1111', planId: 'sr-website-access', at: '2026-01-01',
    }));
    mockState.session = SESSION;
    mockState.access = [];
    render(<GateProbe />);
    await waitFor(() => {
      expect(mockState.requestCalls).toHaveLength(1);
      expect((mockState.requestCalls[0].args as { p_full_name?: string }).p_full_name).toBe('Aisha');
      expect((mockState.requestCalls[0].args as { p_plan?: string }).p_plan).toBe('sr-website-access');
    });
    await waitFor(() => expect(localStorage.getItem('sr-pending-registration')).toBeNull());
  });
});

describe('AccountPage (#/account)', () => {
  it('prompts signed-out visitors to sign in', async () => {
    render(<AuthProvider><AccountPage /></AuthProvider>);
    expect(await screen.findByRole('link', { name: /Soo gal · Sign in/ })).toBeTruthy();
  });

  it('shows the status of both websites and the approved plan details', async () => {
    mockState.session = SESSION;
    mockState.access = APPROVED_ROWS;
    render(<AuthProvider><AccountPage /></AuthProvider>);
    expect(await screen.findByText('aisha@example.com')).toBeTruthy();
    expect(screen.getByText('Website Access + Lessons')).toBeTruthy();
    expect(screen.getByText('JollyPhonetic')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Enter the site/ })).toBeTruthy();
  });

  it('shows both a pending SomaliReading row and the other site\u2019s state', async () => {
    mockState.session = SESSION;
    mockState.access = PENDING_ROWS;
    render(<AuthProvider><AccountPage /></AuthProvider>);
    expect(await screen.findByText('Your account is awaiting approval.')).toBeTruthy();
    expect(screen.getByText('Sugitaan · Pending')).toBeTruthy();
    expect(screen.getByText('Codsiga ma jiro · No request')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Fur JollyPhonetic/ })).toBeTruthy();
  });
});

describe('SignUpPage files the access request', () => {
  it('requests access with the typed name, phone and plan after an immediate session', async () => {
    mockState.session = null;
    signUp.mockResolvedValue({ data: { user: { email: 'aisha@example.com' }, session: SESSION }, error: null });
    window.location.hash = '#/signup?plan=sr-website-lessons';
    render(<AuthProvider><SignUpPage /></AuthProvider>);
    const fill = (label: RegExp, value: string) => fireEvent.change(
      (screen.getAllByLabelText(label) as HTMLInputElement[])[0], { target: { value } });
    fill(/Magaca/, 'Aisha');
    fill(/Imeel/, 'aisha@example.com');
    fill(/Taleefan/, '+252 63 000 0000');
    fill(/^Fure siri/, 'abcdef');
    fireEvent.click(screen.getAllByLabelText(/^Fure siri/)[1]);
    fireEvent.change(screen.getAllByLabelText(/^Fure siri/)[1], { target: { value: 'abcdef' } });
    fireEvent.click(screen.getByRole('button', { name: /Abuur akoon/ }));
    await waitFor(() => {
      expect(mockState.requestCalls).toHaveLength(1);
      expect(mockState.requestCalls[0].args).toEqual({
        p_site: 'somali-reading',
        p_plan: 'sr-website-lessons',
        p_full_name: 'Aisha',
        p_phone: '+252 63 000 0000',
      });
    });
    await waitFor(() => expect(window.location.hash).toBe('#/account'));
  }, 15000);
});
