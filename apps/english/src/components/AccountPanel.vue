<script setup lang="ts">
import { ref } from 'vue';
import { Home, Users } from 'lucide-vue-next';
import { account } from '../account';

const emit = defineEmits<{ selected: [] }>();
const busy = ref(false);
const error = ref('');

function onChildChange(event: Event) {
  const id = (event.target as HTMLSelectElement).value;
  account.selectChild(id);
}

async function handleLogout() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await account.logout();
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : '退出失败，请稍后重试。';
    busy.value = false;
  }
}
</script>

<template>
  <section class="account-area">
    <div v-if="!account.ready.value || account.loading.value" class="panel async-view-skeleton" role="status" aria-live="polite">
      <span class="star-sr-only">正在同步羊驼学习机家庭账号…</span>
      <div class="star-skeleton async-skeleton-title" />
      <div class="star-skeleton async-skeleton-line" />
    </div>
    <div v-if="error || account.serviceError.value" class="star-error-state" role="alert">
      <strong>网络打了个盹，账号信息还没同步好</strong>
      <p>{{ error || account.serviceError.value }}</p>
      <div class="star-error-actions">
        <button type="button" class="button" :disabled="account.loading.value" @click="account.refresh().catch(() => {})">重试</button>
        <a class="star-home-btn" href="/?tab=english" aria-label="回到羊驼桌面"><Home :size="18" aria-hidden="true" /><span>羊驼桌面</span></a>
      </div>
    </div>

    <template v-if="account.authenticated.value">
      <div class="account-summary">
        <span>
          {{ account.identity.value.user?.nickname }} · {{ account.identity.value.user?.email }}
          <template v-if="account.family.value">
            · {{ account.family.value.name }}（{{ account.owner.value ? '家庭创建者' : '家长' }}）
          </template>
        </span>
        <button class="text-button" :disabled="busy" @click="handleLogout">退出登录</button>
      </div>

      <section class="panel">
        <h2>当前学习孩子与家庭中心</h2>
        <div v-if="account.children.value.length" class="account-selectors">
          <label class="field">
            <span>当前学习孩子</span>
            <select
              :value="account.child.value?.id"
              :disabled="busy"
              @change="onChildChange"
            >
              <option
                v-for="item in account.children.value"
                :key="item.id"
                :value="item.id"
              >
                {{ item.nickname }}（{{ item.grade }} 年级）
              </option>
            </select>
          </label>
        </div>

        <div v-else class="star-empty-state">
          <Users :size="44" class="star-empty-icon" aria-hidden="true" />
          <p>当前家庭还没有孩子档案，前往羊驼学习机「家庭与账号中心」添加后就能开始记录啦。</p>
          <a class="button" href="/">前往羊驼学习机添加孩子</a>
        </div>

        <div class="account-actions">
          <button
            v-if="account.child.value"
            class="button account-start"
            @click="emit('selected')"
          >
            继续 {{ account.child.value.name }} 的英语学习
          </button>
          <a class="button secondary" href="/">
            前往羊驼学习机「家庭与账号中心」管理成员与孩子 →
          </a>
        </div>
      </section>
    </template>
  </section>
</template>
