<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { TOTAL_LEVEL_COUNT } from '../data/levelsCatalog';
import {
  acceptInviteAuthenticated,
  acceptInviteRegister,
  loginWithPassword,
  previewInvite
} from '../utils/authClient';
import TabletIcons from './TabletIcons.vue';

const totalMathLevels = TOTAL_LEVEL_COUNT;

const props = defineProps<{
  inviteToken: string;
  authenticated?: boolean;
  userEmail?: string;
  userNickname?: string;
  eyeCareMode: boolean;
  offlineNoCache: boolean;
  nextPath?: string | null;
}>();

const emit = defineEmits<{
  authenticated: [];
  retry: [];
  toggleEyeCare: [];
  cancelInvite: [];
}>();

const email = ref('');
const password = ref('');
const nickname = ref('');
const showPassword = ref(false);
const inviteModeTab = ref<'new' | 'existing'>('new');
const busy = ref(false);
const errorMsg = ref('');
const inviteLoading = ref(false);
const inviteError = ref('');
const invitePreview = ref<{ familyId: string; familyName: string; expiresAt: string } | null>(
  null
);

const nextHintLabel = computed(() => {
  if (!props.nextPath) return '';
  if (props.nextPath.startsWith('/english')) return '羊驼英语';
  if (props.nextPath.startsWith('/math-paper')) return '数学整卷错题本';
  return '';
});

async function loadInvitePreview(token: string) {
  invitePreview.value = null;
  inviteError.value = '';
  if (!token) return;
  inviteLoading.value = true;
  try {
    invitePreview.value = await previewInvite(token);
  } catch (err) {
    inviteError.value =
      err instanceof Error ? err.message : '邀请链接已失效或过期，请重新向家庭创建者索取';
  } finally {
    inviteLoading.value = false;
  }
}

watch(
  () => props.inviteToken,
  (token) => {
    errorMsg.value = '';
    password.value = '';
    if (token) {
      void loadInvitePreview(token);
    } else {
      invitePreview.value = null;
      inviteError.value = '';
    }
  },
  { immediate: true }
);

async function submitLogin() {
  if (busy.value) return;
  busy.value = true;
  errorMsg.value = '';
  try {
    await loginWithPassword(email.value, password.value);
    password.value = '';
    emit('authenticated');
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : '登录失败，请检查邮箱与密码';
  } finally {
    busy.value = false;
  }
}

async function submitInviteRegister() {
  if (busy.value || !props.inviteToken) return;
  busy.value = true;
  errorMsg.value = '';
  try {
    await acceptInviteRegister({
      token: props.inviteToken,
      email: email.value,
      nickname: nickname.value,
      password: password.value
    });
    password.value = '';
    emit('authenticated');
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : '接受邀请失败，请核对填写信息';
  } finally {
    busy.value = false;
  }
}

async function submitInviteExistingLogin() {
  if (busy.value || !props.inviteToken) return;
  busy.value = true;
  errorMsg.value = '';
  try {
    await loginWithPassword(email.value, password.value);
    password.value = '';
    await acceptInviteAuthenticated(props.inviteToken);
    emit('authenticated');
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : '登录并加入家庭失败，请重试';
  } finally {
    busy.value = false;
  }
}

async function submitAuthedInviteAccept() {
  if (busy.value || !props.inviteToken) return;
  busy.value = true;
  errorMsg.value = '';
  try {
    await acceptInviteAuthenticated(props.inviteToken);
    emit('authenticated');
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : '加入家庭失败，请重试';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="auth-gate-screen">
    <header class="auth-gate-topbar">
      <div class="auth-brand-chip">
        <TabletIcons name="ai-buddy" :size="44" />
        <div>
          <strong>羊驼学习机</strong>
          <small>star.7niao.top · 语数外全科学习小平板</small>
        </div>
      </div>

      <button
        type="button"
        class="os1-eye-pill"
        :class="{ active: eyeCareMode }"
        :aria-pressed="eyeCareMode"
        @click="emit('toggleEyeCare')"
      >
        <span aria-hidden="true">🌿</span>
        <span>护眼</span>
      </button>
    </header>

    <main class="auth-gate-main" aria-label="家庭账号登录区域">
      <section class="auth-hero-card">
        <div class="auth-hero-buddy">
          <TabletIcons name="ai-buddy" :size="96" />
        </div>
        <span class="auth-trust-pill">🔒 本设备 30 天免登录 · 家庭私有空间</span>
        <h1>陪孩子稳步成长的<br />全科学习小平板</h1>
        <p>
          一次登录即可使用语文精读与词句作品集、每日口算营与数学思维 {{ totalMathLevels }} 关、羊驼英语 4A/4B 听读拼词，以及家长数学整卷错题本与 A4 打印。
        </p>
        <ul class="auth-feature-list">
          <li>📖 语文笔记、古诗闯关与词句作品集跨设备云端同步</li>
          <li>⚖️ 每日口算营与数学思维工坊离线照常可用，联网自动合并</li>
          <li>🎧 4A + 4B 英语原版课本、生词拼词与错题复习全通</li>
        </ul>
      </section>

      <section class="auth-form-card" aria-labelledby="auth-card-title">
        <div v-if="offlineNoCache" class="star-error-state" role="alert">
          <strong>网络打了个盹，暂时连不上</strong>
          <p>可能正在短暂维护或网络断开；本机暂无已登录的离线缓存，请稍后重试。</p>
          <button type="button" class="btn btn-sky" @click="emit('retry')">重试</button>
        </div>

        <!-- 家庭邀请加入模式 -->
        <template v-if="inviteToken">
          <div class="auth-card-head">
            <h2 id="auth-card-title"><span aria-hidden="true">💌</span> 家庭邀请加入</h2>
            <div v-if="inviteLoading" role="status" aria-live="polite" style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
              <div class="star-skeleton" style="height:18px;width:72%;"></div>
              <div class="star-skeleton" style="height:14px;width:54%;"></div>
              <span class="star-sr-only">正在核验邀请链接</span>
            </div>
            <p v-else-if="invitePreview">
              「<strong>{{ invitePreview.familyName }}</strong>」邀请您共同陪伴孩子学习。
            </p>
          </div>

          <div v-if="inviteError" class="star-error-state" role="alert">
            <strong>邀请链接暂时打不开</strong>
            <p>{{ inviteError }}</p>
            <button type="button" class="btn btn-soft" @click="emit('cancelInvite')">
              {{ authenticated ? '回到羊驼桌面' : '返回普通登录' }}
            </button>
          </div>

          <template v-else-if="invitePreview">
            <div v-if="authenticated" class="auth-authed-invite">
              <p class="auth-hint-box">
                当前已登录家长：<strong>{{ userNickname || '家长' }}</strong>（{{ userEmail }}）
              </p>
              <p v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</p>
              <div class="auth-invite-actions">
                <button
                  type="button"
                  class="btn btn-sky auth-submit-btn"
                  :disabled="busy"
                  @click="submitAuthedInviteAccept"
                >
                  {{ busy ? '正在加入…' : `确认加入「${invitePreview.familyName}」` }}
                </button>
                <button type="button" class="btn btn-soft" :disabled="busy" @click="emit('cancelInvite')">
                  返回羊驼桌面
                </button>
              </div>
            </div>

            <template v-else>
              <div class="auth-mode-tabs" role="tablist" aria-label="选择加入家庭方式">
                <button
                  type="button"
                  role="tab"
                  class="auth-mode-tab"
                  :class="{ active: inviteModeTab === 'new' }"
                  :aria-selected="inviteModeTab === 'new'"
                  @click="inviteModeTab = 'new'; errorMsg = ''"
                >
                  新家长设置邮箱和密码并加入
                </button>
                <button
                  type="button"
                  role="tab"
                  class="auth-mode-tab"
                  :class="{ active: inviteModeTab === 'existing' }"
                  :aria-selected="inviteModeTab === 'existing'"
                  @click="inviteModeTab = 'existing'; errorMsg = ''"
                >
                  已有账号直接登录并加入
                </button>
              </div>

              <form
                v-if="inviteModeTab === 'new'"
                class="auth-form"
                @submit.prevent="submitInviteRegister"
              >
                <div class="field-row">
                  <label for="invite-nickname">家长称呼 / 昵称</label>
                  <input
                    id="invite-nickname"
                    v-model="nickname"
                    class="text-input"
                    name="nickname"
                    type="text"
                    autocomplete="name"
                    maxlength="40"
                    required
                    placeholder="如：妈妈"
                  />
                </div>

                <div class="field-row">
                  <label for="invite-register-email">家长邮箱</label>
                  <input
                    id="invite-register-email"
                    v-model="email"
                    class="text-input"
                    name="email"
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    enterkeyhint="next"
                    maxlength="254"
                    required
                    placeholder="mom@example.com"
                  />
                </div>

                <div class="field-row">
                  <label for="invite-register-password">设置登录密码</label>
                  <div class="auth-pwd-wrap">
                    <input
                      id="invite-register-password"
                      v-model="password"
                      class="text-input"
                      name="new-password"
                      :type="showPassword ? 'text' : 'password'"
                      autocomplete="new-password"
                      enterkeyhint="done"
                      minlength="8"
                      maxlength="128"
                      aria-describedby="invite-pwd-help"
                      required
                      placeholder="至少 8 位字符"
                    />
                    <button
                      type="button"
                      class="auth-pwd-toggle"
                      :aria-pressed="showPassword"
                      :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                      @click="showPassword = !showPassword"
                    >
                      {{ showPassword ? '隐藏' : '显示' }}
                    </button>
                  </div>
                  <small id="invite-pwd-help" class="auth-field-help">密码长度需为 8–128 位</small>
                </div>

                <p v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</p>

                <button type="submit" class="btn btn-sky auth-submit-btn" :disabled="busy">
                  {{ busy ? '正在加入…' : '创建家长账号并加入家庭' }}
                </button>
              </form>

              <form v-else class="auth-form" @submit.prevent="submitInviteExistingLogin">
                <div class="field-row">
                  <label for="invite-login-email">已有账号邮箱</label>
                  <input
                    id="invite-login-email"
                    v-model="email"
                    class="text-input"
                    name="email"
                    type="email"
                    autocomplete="username"
                    inputmode="email"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    enterkeyhint="next"
                    maxlength="254"
                    required
                    placeholder="parent@example.com"
                  />
                </div>

                <div class="field-row">
                  <label for="invite-login-password">登录密码</label>
                  <div class="auth-pwd-wrap">
                    <input
                      id="invite-login-password"
                      v-model="password"
                      class="text-input"
                      name="password"
                      :type="showPassword ? 'text' : 'password'"
                      autocomplete="current-password"
                      enterkeyhint="done"
                      minlength="8"
                      maxlength="128"
                      required
                      placeholder="请输入密码"
                    />
                    <button
                      type="button"
                      class="auth-pwd-toggle"
                      :aria-pressed="showPassword"
                      :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                      @click="showPassword = !showPassword"
                    >
                      {{ showPassword ? '隐藏' : '显示' }}
                    </button>
                  </div>
                </div>

                <p v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</p>

                <button type="submit" class="btn btn-sky auth-submit-btn" :disabled="busy">
                  {{ busy ? '正在加入…' : '登录并加入家庭' }}
                </button>
              </form>

              <div class="auth-invite-footer">
                <button type="button" class="btn btn-subtle" @click="emit('cancelInvite')">
                  返回普通登录
                </button>
              </div>
            </template>
          </template>
        </template>

        <!-- 标准家庭家长统一登录模式 -->
        <template v-else>
          <div class="auth-card-head">
            <h2 id="auth-card-title">家长登录羊驼学习机</h2>
            <p>使用家庭家长邮箱与密码登录，全科免二次验证。</p>
            <span v-if="nextHintLabel" class="auth-next-chip">
              登录后将直达：{{ nextHintLabel }}
            </span>
          </div>

          <form class="auth-form" @submit.prevent="submitLogin">
            <div class="field-row">
              <label for="login-email">家长邮箱</label>
              <input
                id="login-email"
                v-model="email"
                class="text-input"
                name="email"
                type="email"
                autocomplete="username"
                inputmode="email"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                enterkeyhint="next"
                maxlength="254"
                required
                placeholder="请输入家长邮箱"
              />
            </div>

            <div class="field-row">
              <label for="login-password">密码</label>
              <div class="auth-pwd-wrap">
                <input
                  id="login-password"
                  v-model="password"
                  class="text-input"
                  name="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  enterkeyhint="done"
                  minlength="8"
                  maxlength="128"
                  required
                  placeholder="请输入 8–128 位密码"
                />
                <button
                  type="button"
                  class="auth-pwd-toggle"
                  :aria-pressed="showPassword"
                  :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? '隐藏' : '显示' }}
                </button>
              </div>
            </div>

            <p v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</p>

            <button type="submit" class="btn btn-sky auth-submit-btn" :disabled="busy">
              {{ busy ? '正在登录…' : '登录并进入学习机' }}
            </button>
          </form>

          <p class="auth-footer-note">
            仅限家庭内部成员登录，不开放陌生人公开注册。若需另一位家长加入，请由家庭创建者在「家庭与账号中心」生成 24 小时一次性邀请链接。
          </p>
        </template>
      </section>
    </main>
  </div>
</template>
