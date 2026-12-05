import { computed, ref } from 'vue';
import { apiUrl } from './paths';

export interface Family { id: string; name: string; role: 'owner' | 'parent' }
export interface Child { id: string; name: string; familyId: string }
export interface Member { id: string; nickname: string; role: 'owner' | 'parent' }
interface Identity { kind: 'guest' | 'parent' | 'child'; user: { id: string; username: string; nickname: string } | null; families: Family[]; csrf: string; child?: Child | null }
interface FamilyDetail { id: string; name: string; children: { id: string; name: string }[]; members: Member[] }
export class RequestError extends Error { constructor(public status: number, message: string) { super(message); } }
const identity = ref<Identity>({ kind: 'guest', user: null, families: [], csrf: '' });
const family = ref<FamilyDetail | null>(null);
const child = ref<Child | null>(null);
const ready = ref(false);
const loading = ref(false);
const serviceError = ref('');
let selection = 0;
let initialization: Promise<void> | undefined;
export async function api<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Island-Request': '1', 'X-CSRF-Token': identity.value.csrf },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({ message: '服务暂时不可用，请稍后重试。' }));
  if (!response.ok) throw new RequestError(response.status, result.message ?? '请求未能完成。');
  return result as T;
}
function preference(key: string): string { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } }
function remember(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ } }
async function selectFamily(id: string) {
  const version = ++selection; child.value = null; family.value = null;
  if (!identity.value.families.some(item => item.id === id)) return;
  loading.value = true;
  try {
    const value = await api<FamilyDetail>('/families/' + id);
    if (version !== selection) return;
    family.value = value;
    if (identity.value.user) remember('island-family:' + identity.value.user.id, id);
    const chosen = preference('island-child:' + id);
    const next = value.children.find(entry => entry.id === chosen) ?? value.children[0];
    child.value = next ? { ...next, familyId: id } : null;
  } finally { if (version === selection) loading.value = false; }
}
function selectChild(id: string) {
  const chosen = family.value?.children.find(entry => entry.id === id);
  child.value = chosen && family.value ? { ...chosen, familyId: family.value.id } : null;
  if (family.value && chosen) remember('island-child:' + family.value.id, id);
}
async function refresh(preferredFamily?: string) {
  ++selection; child.value = null; family.value = null; loading.value = true; serviceError.value = '';
  try {
    const value = await api<Identity>('/auth/me'); identity.value = value;
    if (value.kind === 'child') { child.value = value.child ?? null; return; }
    if (value.user && value.families.length) {
      const preferred = preferredFamily ?? preference('island-family:' + value.user.id);
      await selectFamily(value.families.find(entry => entry.id === preferred)?.id ?? value.families[0]!.id);
    }
  } catch (error) {
    serviceError.value = error instanceof Error ? error.message : '登录服务暂时不可用。';
    throw error;
  } finally { ready.value = true; loading.value = false; }
}
async function initialize() {
  initialization ??= refresh().catch(() => { /* Demo remains usable if API is temporarily unavailable. */ });
  await initialization;
}
async function logout() {
  await api('/auth/logout', 'POST', {});
  ++selection; child.value = null; family.value = null;
  identity.value = { kind: 'guest', user: null, families: [], csrf: '' };
  try { for (const key of Object.keys(sessionStorage)) if (key.startsWith('island-words-draft:') && !key.startsWith('island-words-draft:demo:')) sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
}
export const account = {
  identity, family, child, ready, loading, serviceError,
  authenticated: computed(() => identity.value.kind !== 'guest'),
  parent: computed(() => identity.value.kind === 'parent'),
  owner: computed(() => identity.value.families.find(entry => entry.id === family.value?.id)?.role === 'owner'),
  initialize, refresh, selectFamily, selectChild, logout,
};
