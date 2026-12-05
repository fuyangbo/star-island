<script setup lang="ts">
import { ref } from 'vue';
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
    <p v-if="!account.ready.value || account.loading.value" class="muted" role="status">
      正在同步星屿家庭账号…
    </p>
    <p v-if="error || account.serviceError.value" class="error-message" role="alert">
      {{ error || account.serviceError.value }}
    </p>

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

        <p v-else class="muted">
          当前家庭尚未添加孩子档案，请前往星屿学习机主界面的「家庭与账号中心」添加孩子。
        </p>

        <div class="account-actions">
          <button
            v-if="account.child.value"
            class="button account-start"
            @click="emit('selected')"
          >
            继续 {{ account.child.value.name }} 的英语学习
          </button>
          <a class="button secondary" href="/">
            前往学习机「家庭与账号中心」管理成员与孩子 →
          </a>
        </div>
      </section>
    </template>
  </section>
</template>
