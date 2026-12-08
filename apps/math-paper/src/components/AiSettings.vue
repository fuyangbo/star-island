<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { request } from '../api/client';
import { useAuth } from '../stores/auth';
import SkeletonBlock from './SkeletonBlock.vue';
import { showToast } from '../utils/toast';

type Config = {
  enabled: boolean;
  baseUrl: string;
  model: string;
  apiMode: string;
  dailyBudget: number;
  monthlyBudget: number;
  pageReserveUsd: number;
  hasKey: boolean;
  queueAvailable: boolean;
  usage: {
    monthReserved: number;
    dayReserved: number;
    inputTokens: number;
    outputTokens: number;
  };
};

const auth = useAuth();
const config = ref<Config>(),
  apiKey = ref(''),
  error = ref(''),
  message = ref(''),
  busy = ref(false);

function openInvalidSection(event: Event) {
  const field = event.target;
  if (field instanceof HTMLElement) {
    const section = field.closest('details');
    if (section) section.open = true;
  }
}

async function load() {
  config.value = await request<Config>('/math/ai/settings');
}

onMounted(() => void load().catch((e) => (error.value = e.message)));

async function save() {
  if (!config.value || !auth.isFamilyOwner) return;
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    const {
      enabled,
      baseUrl,
      model,
      apiMode,
      dailyBudget,
      monthlyBudget,
      pageReserveUsd,
    } = config.value;
    await request('/math/ai/settings', {
      method: 'PUT',
      body: JSON.stringify({
        enabled,
        baseUrl,
        model,
        apiMode,
        dailyBudget,
        monthlyBudget,
        pageReserveUsd,
        ...(apiKey.value ? { apiKey: apiKey.value } : {}),
      }),
    });
    apiKey.value = '';
    await load();
    message.value = 'AI设置已保存';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = (e as Error).message;
    showToast(error.value, 'error');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="editor-panel settings-card">
    <div class="settings-card-heading">
      <h2>AI 服务与预算</h2>
      <span v-if="config" class="settings-badge">{{
        config.hasKey ? '密钥已保存' : '待配置密钥'
      }}</span>
    </div>
    <p class="small">识别后逐题核对，只有家长确认的错题才会入库。</p>
    <p v-if="!auth.isFamilyOwner" class="quality-note" role="status">
      当前为家庭家长账号（只读预览），仅家庭创建者可修改 AI 服务与 API 密钥。
    </p>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="message" role="status" class="success-banner">{{ message }}</p>
    <SkeletonBlock
      v-if="!config && !error"
      variant="form"
      label="正在加载 AI 设置…"
    />
    <form
      v-if="config"
      @submit.prevent="save"
      @invalid.capture="openInvalidSection"
    >
      <fieldset :disabled="!auth.isFamilyOwner">
        <label class="settings-switch" for="ai-enabled"
          ><span
            ><strong>启用云端 AI</strong
            ><small>每份试卷仍需你确认后发送</small></span
          ><input
            id="ai-enabled"
            v-model="config.enabled"
            type="checkbox"
            role="switch"
        /></label>
        <label for="ai-model">视觉模型 ID</label>
        <input
          id="ai-model"
          v-model="config.model"
          required
          maxlength="100"
          placeholder="例如 Deepseek-v4-flash"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
        />
        <label for="ai-key">API 密钥</label>
        <input
          id="ai-key"
          v-model="apiKey"
          type="password"
          autocomplete="new-password"
          maxlength="500"
          :placeholder="
            config.hasKey
              ? '已安全保存，留空保留原密钥'
              : '粘贴平台提供的 API 密钥'
          "
          autocapitalize="none"
          spellcheck="false"
        />
        <p class="small settings-hint">密钥加密保存在后端，不会在页面显示。</p>
        <details class="settings-details">
          <summary>连接设置<span>服务地址与接口方式</span></summary>
          <label for="ai-url">服务地址</label>
          <input
            id="ai-url"
            v-model="config.baseUrl"
            type="url"
            inputmode="url"
            required
            maxlength="250"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
          />
          <p class="small settings-hint">
            填写基础地址，不要包含 /chat/completions。
          </p>
          <label for="ai-mode">接口方式</label>
          <select id="ai-mode" v-model="config.apiMode">
            <option value="responses">OpenAI Responses</option>
            <option value="chat">兼容 Chat Completions</option>
          </select>
        </details>
        <details class="settings-details">
          <summary>
            预算与用量<span
              >今日 ${{ config.usage.dayReserved.toFixed(2) }} · 本月 ${{
                config.usage.monthReserved.toFixed(2)
              }}</span
            >
          </summary>
          <div class="settings-budget-grid">
            <div>
              <label for="ai-day">每日额度（USD）</label>
              <input
                id="ai-day"
                v-model.number="config.dailyBudget"
                type="number"
                inputmode="decimal"
                min="0.01"
                max="100"
                step="0.01"
                required
              />
            </div>
            <div>
              <label for="ai-month">每月额度（USD）</label>
              <input
                id="ai-month"
                v-model.number="config.monthlyBudget"
                type="number"
                inputmode="decimal"
                min="0.01"
                max="1000"
                step="0.01"
                required
              />
            </div>
          </div>
          <label for="ai-page">每页预留额度（USD）</label>
          <input
            id="ai-page"
            v-model.number="config.pageReserveUsd"
            type="number"
            inputmode="decimal"
            min="0.01"
            max="10"
            step="0.01"
            required
          />
          <p class="small">
            按页预留用于限制提交次数，不代表实际账单。失败任务也保留额度，避免超时重复扣费；统计以
            UTC 自然日/月计。
          </p>
          <p class="small">
            已返回用量：输入 {{ config.usage.inputTokens }} / 输出
            {{ config.usage.outputTokens }} tokens
          </p>
        </details>
      </fieldset>
      <button
        v-if="auth.isFamilyOwner"
        :disabled="busy"
        class="primary-link settings-submit"
      >
        {{ busy ? '正在保存…' : '保存AI设置' }}
      </button>
    </form>
  </section>
</template>
