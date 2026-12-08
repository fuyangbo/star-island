import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIVE_CHILD_KEY, useAuth } from '../src/stores/auth';
import { getCsrfToken, setCsrfToken } from '../src/api/client';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe('math-paper auth store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('sessionStorage', createMemoryStorage());
  });

  afterEach(() => {
    setCsrfToken('');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('hydrates family owner status, respects stored active child, and stores CSRF token', async () => {
    localStorage.setItem(ACTIVE_CHILD_KEY, 'child-2');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            authenticated: true,
            csrfToken: 'csrf-xyz',
            user: { id: 'u1', email: 'dad@example.com', nickname: '爸爸' },
            families: [
              { id: 'f1', name: '小米家', role: 'owner', members: [] },
              { id: 'f2', name: '外婆家', role: 'member', members: [] },
            ],
            children: [
              { id: 'child-1', familyId: 'f1', nickname: '小米', grade: 4 },
              { id: 'child-2', familyId: 'f2', nickname: '表弟', grade: 5 },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const auth = useAuth();
    const ok = await auth.load();
    expect(ok).toBe(true);
    expect(getCsrfToken()).toBe('csrf-xyz');
    expect(auth.selectedId).toBe('child-2');
    expect(auth.isFamilyOwner).toBe(false);

    auth.selectedId = 'child-1';
    expect(auth.isFamilyOwner).toBe(true);
  });

  it('returns false and clears state when unauthenticated', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ authenticated: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const auth = useAuth();
    expect(await auth.load()).toBe(false);
    expect(auth.loaded).toBe(true);
    expect(auth.user).toBeNull();
    expect(auth.children).toEqual([]);
  });
});
