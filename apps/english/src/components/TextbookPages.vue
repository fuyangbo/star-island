<script setup lang="ts">
import { computed, ref } from 'vue';
import { account } from '../account';
import { apiUrl } from '../paths';
const props=defineProps<{lessonId:string}>();
const starts: Record<string,number>=Object.fromEntries(Array.from({length:16},(_,i)=>[`4a-u${Math.floor(i/4)+1}-l${i%4+1}`,i<8?4+i*2:22+(i-8)*2]));
const page=ref(starts[props.lessonId]??2);const zoom=ref('100');const error=ref('');const loading=ref(true);
const base=computed(()=>account.child.value?apiUrl('/english/children/'+account.child.value.id+'/textbook/4a'):'');
function move(delta:number){page.value+=delta;error.value='';loading.value=true;zoom.value='100';}
</script>
<template>
  <section class="original-pages" aria-label="原课本阅读区">
    <h3>4A 课本原页</h3><p class="footnote">来自你提供的原 PDF。可放大阅读，并在上方播放本课 CD；原页不显示逐词高亮。</p>
    <div v-if="!base" class="account-notice">请先在学习机家庭中心选择孩子档案，即可查看原课本。<a href="/">前往家庭中心</a></div>
    <template v-else>
      <div class="page-reader-controls"><button class="button secondary" :disabled="page<=starts[lessonId]!" @click="move(-1)">上一页</button><strong>课本第 {{ page }} 页</strong><button class="button secondary" :disabled="page>=starts[lessonId]!+1" @click="move(1)">下一页</button><label class="field"><span>课本缩放</span><select v-model="zoom"><option value="100">适合屏幕</option><option value="150">放大 150%</option><option value="200">放大 200%</option></select></label><a :href="base+'/pdf'" target="_blank" rel="noopener">打开整本 PDF</a></div>
      <div v-if="loading" class="star-skeleton textbook-page-skeleton" role="status" aria-live="polite"><span class="star-sr-only">正在打开课本原页…</span></div><div class="page-image-scroll"><img :key="page" :style="{width:zoom+'%'}" :src="base+'/pages/'+page" :alt="'4A课本原页，第'+page+'页'" @load="error='';loading=false" @error="loading=false;error='原课本加载失败，请检查登录和网络后重试。'"></div>
      <p v-if="Number(zoom)>100" class="footnote">左右滑动查看放大后的页面。</p><div v-if="error" role="alert" class="star-error-state"><strong>网络打了个盹，课本原页暂时没打开</strong><p>{{ error }}</p><button type="button" class="button" @click="move(0)">重试</button></div>
    </template>
  </section>
</template>
