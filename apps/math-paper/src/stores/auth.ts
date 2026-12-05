import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import type { Parent, Child } from '@math/shared';
import { request } from '../api/client';

const SHARED_MATH_AUTH_KEY = 'star-os:math-auth';

function setMathAuthMarker(loggedIn: boolean) {
  try {
    if (loggedIn) {
      localStorage.setItem(SHARED_MATH_AUTH_KEY, '1');
    } else {
      localStorage.removeItem(SHARED_MATH_AUTH_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export const useAuth = defineStore('auth', () => {
  const user = ref<Parent | null>(null);
  const children = ref<Child[]>([]);
  const selectedId = ref('');
  watch(selectedId, (id) => {
    if (user.value) sessionStorage.setItem('math-child-' + user.value.id, id);
  });
  async function load() {
    try {
      user.value = (await request<{ user: Parent }>('/auth/me')).user;
      setMathAuthMarker(true);
    } catch (error) {
      setMathAuthMarker(false);
      throw error;
    }
  }
  async function login(email: string, password: string) {
    user.value = (
      await request<{ user: Parent }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
    ).user;
    setMathAuthMarker(true);
  }
  async function logout() {
    await request('/auth/logout', { method: 'POST' });
    setMathAuthMarker(false);
    if (user.value) sessionStorage.removeItem('math-child-' + user.value.id);
    user.value = null;
    children.value = [];
    selectedId.value = '';
  }
  async function loadChildren() {
    children.value = (
      await request<{ children: Child[] }>('/children')
    ).children;
    if (!selectedId.value && user.value)
      selectedId.value =
        sessionStorage.getItem('math-child-' + user.value.id) ?? '';
    if (!children.value.some((c) => c.id === selectedId.value))
      selectedId.value = children.value[0]?.id ?? '';
  }
  return { user, children, selectedId, load, login, logout, loadChildren };
});
