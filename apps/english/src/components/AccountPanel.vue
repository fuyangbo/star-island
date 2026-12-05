<script setup lang="ts">
import { computed, ref } from 'vue';
import { account, api, type Family, type Child } from '../account';
import { rewriteAppLink } from '../paths';
const props = defineProps<{ importDemo: () => Promise<{ imported: number; skipped: number }>; demoCount: number; inviteToken: string; bindingCode: string }>();
const emit = defineEmits<{ selected: []; demo: [] }>();
const mode = ref<'login' | 'register' | 'recover'>('login');
const username = ref(''); const nickname = ref(''); const password = ref(''); const recoveryInput = ref('');
const recoveryCode = ref(''); const recoverySaved = ref(false);
const familyName = ref(''); const childName = ref(''); const invitationInput = ref(props.inviteToken);
const bindingInput = ref(props.bindingCode); const inviteLink = ref(''); const bindingLink = ref('');
const invitationPreview = ref<{ id: string; name: string } | null>(null);
const managePassword = ref(''); const newPassword = ref(''); const targetMember = ref(''); const importConfirmed = ref(false);
const busy = ref(false); const message = ref(''); const error = ref('');
const currentRole = computed(() => account.identity.value.families.find(item => item.id === account.family.value?.id)?.role);
const eligibleMembers = computed(() => account.family.value?.members.filter(item => item.id !== account.identity.value.user?.id) ?? []);
async function perform(work: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true; message.value = ''; error.value = '';
  try { await work(); } catch (failure) { error.value = failure instanceof Error ? failure.message : '操作未能完成，请重试。'; }
  finally { busy.value = false; }
}
async function authenticate() {
  await perform(async () => {
    const result = await api<{ recoveryCode?: string }>('/auth/' + mode.value, 'POST', { username: username.value, nickname: nickname.value, password: password.value, recoveryCode: recoveryInput.value });
    password.value = ''; recoveryInput.value = ''; recoveryCode.value = result.recoveryCode ?? ''; recoverySaved.value = false;
    await account.refresh(); message.value = mode.value === 'register' ? '注册成功。先保存恢复码，然后创建或加入家庭。' : '已登录。';
  });
}
function extractCode(input: string, name: string) {
  try { return new URLSearchParams(new URL(input).hash.split('?')[1]).get(name) ?? input.trim(); } catch { return input.trim(); }
}
function saveRecovery() {
  const file = new Blob(['英语成长岛账号恢复码\n账号：' + username.value + '\n恢复码：' + recoveryCode.value + '\n请妥善保存，不要分享给其他人。'], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file); const link = document.createElement('a'); link.href = url; link.download = '英语成长岛-恢复码.txt'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); recoverySaved.value = true;
}
async function createFamily() { await perform(async () => { const value = await api<Family>('/families', 'POST', { name: familyName.value }); familyName.value = ''; await account.refresh(value.id); message.value = '家庭已创建，接下来添加孩子。'; }); }
async function addChild() { await perform(async () => { const value = await api<Child>('/families/' + account.family.value!.id + '/children', 'POST', { name: childName.value }); childName.value = ''; await account.refresh(account.family.value!.id); account.selectChild(value.id); message.value = '孩子档案已创建。'; }); }
async function previewInvite() { await perform(async () => { invitationPreview.value = await api('/invites/preview', 'POST', { token: extractCode(invitationInput.value, 'token') }); }); }
async function acceptInvite() { await perform(async () => { const result = await api<{ familyId: string }>('/invites/accept', 'POST', { token: extractCode(invitationInput.value, 'token') }); invitationPreview.value = null; invitationInput.value = ''; await account.refresh(result.familyId); message.value = '已加入家庭，可以共同管理孩子。'; }); }
async function invite() { await perform(async () => { inviteLink.value = rewriteAppLink((await api<{ link: string }>('/families/' + account.family.value!.id + '/invites', 'POST', {})).link); }); }
async function revokeInvites() { await perform(async () => { await api('/families/' + account.family.value!.id + '/invites/revoke', 'POST', {}); inviteLink.value = ''; message.value = '未使用的邀请均已撤销。'; }); }
async function pairDevice() { await perform(async () => { bindingLink.value = rewriteAppLink((await api<{ link: string }>('/children/' + account.child.value!.id + '/pairings', 'POST', {})).link); }); }
async function bindDevice() { await perform(async () => { await api('/devices/redeem', 'POST', { code: extractCode(bindingInput.value, 'code') }); await account.refresh(); emit('selected'); }); }
async function logout() { await perform(async () => { await account.logout(); recoveryCode.value = ''; inviteLink.value = ''; bindingLink.value = ''; managePassword.value = ''; familyName.value = ''; childName.value = ''; invitationInput.value = ''; invitationPreview.value = null; bindingInput.value = ''; targetMember.value = ''; newPassword.value = ''; message.value = '已退出登录。'; }); }
async function selectFamily(event: Event) { await perform(async () => { inviteLink.value = ''; bindingLink.value = ''; targetMember.value = ''; invitationPreview.value = null; await account.selectFamily((event.target as HTMLSelectElement).value); }); }
async function memberAction(action: 'remove' | 'transfer') {
  await perform(async () => {
    const id = account.family.value!.id;
    const path = action === 'remove' ? '/families/' + id + '/members/' + targetMember.value + '/remove' : '/families/' + id + '/transfer-owner';
    await api(path, 'POST', { password: managePassword.value, userId: targetMember.value }); managePassword.value = ''; targetMember.value = ''; await account.refresh(id); message.value = action === 'remove' ? '已移除该家长。' : '管理权已转移。';
  });
}
async function leave() { await perform(async () => { await api('/families/' + account.family.value!.id + '/leave', 'POST', {}); await account.refresh(); message.value = '已退出该家庭。'; }); }
async function revokeDevices() { await perform(async () => { await api('/children/' + account.child.value!.id + '/devices/revoke', 'POST', { password: managePassword.value }); managePassword.value = ''; bindingLink.value = ''; message.value = '该孩子的所有学习设备绑定已解除。'; }); }
async function changePassword() { await perform(async () => { await api('/auth/password', 'POST', { password: managePassword.value, newPassword: newPassword.value }); managePassword.value = ''; newPassword.value = ''; await account.refresh(); message.value = '密码已修改，其他设备的家长登录已退出。'; }); }
async function importRecords() { await perform(async () => { const result = await props.importDemo(); importConfirmed.value = false; message.value = `已导入 ${result.imported} 项任务，跳过 ${result.skipped} 项已有任务。`; }); }
async function copy(value: string) { await perform(async () => { try { await navigator.clipboard.writeText(value); message.value = '链接已复制，请手动分享。'; } catch { message.value = '请选中下面的链接手动复制。'; } }); }
</script>
<template>
  <section class="account-area">
    <p v-if="!account.ready.value || account.loading.value" class="muted" role="status">正在加载账号和家庭…</p>
    <p v-if="error || account.serviceError.value" class="error-message" role="alert">{{ error || account.serviceError.value }}</p>
    <p v-if="message" class="account-notice" role="status">{{ message }}</p>
    <section v-if="recoveryCode" class="panel recovery-panel"><h2>保存你的账号恢复码</h2><p>忘记密码时可用它找回账号。只在这里显示，请保存在你自己的设备上。</p><code class="secret-code">{{ recoveryCode }}</code><div class="account-actions"><button class="button" @click="saveRecovery">下载恢复码</button><label><input v-model="recoverySaved" type="checkbox">我已妥善保存</label><button class="button secondary" :disabled="!recoverySaved" @click="recoveryCode = ''">继续</button></div></section>
    <template v-if="!recoveryCode">
      <section v-if="!account.parent.value && !bindingCode" class="panel auth-panel"><h2>{{ mode === 'register' ? '注册家长账号' : mode === 'recover' ? '找回账号' : '家长登录' }}</h2><p class="muted">家长各自登录，通过家庭邀请共同管理孩子。</p><div class="auth-tabs"><button :class="{ active: mode === 'login' }" @click="mode = 'login'">登录</button><button :class="{ active: mode === 'register' }" @click="mode = 'register'">注册</button><button :class="{ active: mode === 'recover' }" @click="mode = 'recover'">找回密码</button></div><form class="account-form" @submit.prevent="authenticate"><label class="field"><span>账号名</span><input v-model="username" required minlength="3" maxlength="32" autocomplete="username" placeholder="以字母开头，如 island_parent"></label><label v-if="mode === 'register'" class="field"><span>家长昵称</span><input v-model="nickname" required maxlength="40" autocomplete="nickname" placeholder="如：妈妈"></label><label v-if="mode === 'recover'" class="field"><span>账号恢复码</span><input v-model="recoveryInput" required autocomplete="off"></label><label class="field"><span>{{ mode === 'recover' ? '设置新密码' : '密码' }}</span><input v-model="password" type="password" required :minlength="mode === 'login' ? 1 : 12" maxlength="128" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" placeholder="至少 12 个字符"></label><button class="button" :disabled="busy" type="submit">{{ busy ? '正在处理…' : mode === 'register' ? '注册并登录' : mode === 'recover' ? '重置密码' : '登录账号' }}</button></form></section>
      <section v-if="bindingCode || !account.authenticated.value || account.identity.value.kind === 'child'" class="panel device-entry"><h2>孩子设备绑定</h2><p class="muted">在家长账号中生成绑定链接，再在孩子的平板或手机上打开。孩子设备只能学习和打卡。</p><form class="account-form" @submit.prevent="bindDevice"><label class="field"><span>孩子设备绑定链接或绑定码</span><input v-model="bindingInput" required autocomplete="off"></label><button class="button secondary" :disabled="busy">绑定并开始学习</button></form><button v-if="account.identity.value.kind === 'child'" class="text-button" @click="logout">退出学习设备</button></section>
      <template v-if="account.parent.value">
        <div class="account-summary"><span>{{ account.identity.value.user?.nickname }} · {{ account.identity.value.user?.username }}</span><button class="text-button" :disabled="busy" @click="logout">退出登录</button></div>
        <section class="panel"><h2>我的家庭</h2><div v-if="account.identity.value.families.length" class="account-selectors"><label class="field"><span>当前家庭</span><select :value="account.family.value?.id" :disabled="busy || account.loading.value" @change="selectFamily"><option v-for="item in account.identity.value.families" :key="item.id" :value="item.id">{{ item.name }}</option></select></label><label v-if="account.family.value?.children.length" class="field"><span>当前孩子</span><select :value="account.child.value?.id" :disabled="busy" @change="account.selectChild(($event.target as HTMLSelectElement).value)"><option v-for="item in account.family.value.children" :key="item.id" :value="item.id">{{ item.name }}</option></select></label></div><form class="account-form" @submit.prevent="createFamily"><label class="field"><span>新家庭名称</span><input v-model="familyName" required maxlength="40" placeholder="如：小岛之家"></label><button class="button secondary" :disabled="busy">创建家庭</button></form><form v-if="account.family.value" class="account-form" @submit.prevent="addChild"><label class="field"><span>孩子昵称</span><input v-model="childName" required maxlength="40" placeholder="不必填写真实姓名"></label><button class="button secondary" :disabled="busy">添加孩子</button></form><button v-if="account.child.value" class="button account-start" @click="emit('selected')">进入 {{ account.child.value.name }} 的学习页面</button></section>
        <div class="content-grid account-grid">
<section class="panel"><h2>加入已有家庭</h2><form class="account-form" @submit.prevent="previewInvite"><label class="field"><span>家庭邀请链接或邀请码</span><input v-model="invitationInput" required autocomplete="off" @input="invitationPreview = null"></label><button class="button secondary" :disabled="busy">查看邀请</button></form><div v-if="invitationPreview" class="invitation-confirm"><p>将以家长身份加入「{{ invitationPreview.name }}」。</p><button class="button" :disabled="busy" @click="acceptInvite">确认加入家庭</button></div></section>
          <section v-if="account.family.value" class="panel"><h2>家庭成员</h2><ul class="member-list"><li v-for="item in account.family.value.members" :key="item.id"><span>{{ item.nickname }}</span><span class="muted">{{ item.role === 'owner' ? '管理员' : '家长' }}</span></li></ul><template v-if="currentRole === 'owner'"><div class="account-actions"><button class="button" :disabled="busy" @click="invite">生成家长邀请</button><button class="button secondary" :disabled="busy" @click="revokeInvites">撤销未使用邀请</button></div><div v-if="inviteLink" class="share-link"><label class="field"><span>家长邀请链接 · 24 小时内有效，一次使用</span><input :value="inviteLink" readonly autocomplete="off"></label><button class="text-button" @click="copy(inviteLink)">复制邀请链接</button></div></template><button v-else class="text-button" :disabled="busy" @click="leave">退出这个家庭</button></section>
</div>
        <section v-if="account.child.value" class="panel"><h2>孩子设备与旧记录</h2><p class="muted">当前孩子：{{ account.child.value.name }}</p><button class="button secondary" :disabled="busy" @click="pairDevice">生成孩子设备绑定链接</button><div v-if="bindingLink" class="share-link"><label class="field"><span>孩子绑定链接 · 10 分钟内有效，一次使用</span><input :value="bindingLink" readonly autocomplete="off"></label><button class="text-button" @click="copy(bindingLink)">复制孩子绑定链接</button></div><div v-if="demoCount" class="import-section"><p>本机有 {{ demoCount }} 天演示记录，可导入「{{ account.child.value.name }}」。仅导入任务，不修改教材与计划；已有任务不会重复加星。</p><label><input v-model="importConfirmed" type="checkbox">确认导入到这个孩子</label><button class="button secondary" :disabled="busy || !importConfirmed" @click="importRecords">导入本机记录</button></div></section>
        <details class="panel account-security"><summary>账号与家庭管理</summary><label class="field"><span>当前密码（操作前验证）</span><input v-model="managePassword" type="password" autocomplete="current-password"></label><label class="field"><span>新密码</span><input v-model="newPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password"></label><button class="button secondary" :disabled="busy || !managePassword || newPassword.length < 12" @click="changePassword">修改密码并退出其他家长设备</button><button v-if="account.child.value" class="button secondary" :disabled="busy || !managePassword" @click="revokeDevices">解除当前孩子的全部设备绑定</button><template v-if="currentRole === 'owner' && eligibleMembers.length"><label class="field"><span>选择需要管理的家长</span><select v-model="targetMember"><option value="">请选择</option><option v-for="item in eligibleMembers" :key="item.id" :value="item.id">{{ item.nickname }}</option></select></label><div class="account-actions"><button class="button secondary" :disabled="busy || !managePassword || !targetMember" @click="memberAction('remove')">移除该家长</button><button class="button secondary" :disabled="busy || !managePassword || !targetMember" @click="memberAction('transfer')">将管理权转移给该家长</button></div></template></details>
      </template>
      <button v-if="!account.authenticated.value" class="demo-link" @click="emit('demo')">继续体验家长演示</button>
    </template>
  </section>
</template>
