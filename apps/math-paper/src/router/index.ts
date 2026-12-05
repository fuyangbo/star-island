import { createRouter, createWebHashHistory } from 'vue-router';
import { redirectToPortalLogin } from '../api/client';
import { useAuth } from '../stores/auth';
import Login from '../pages/Login.vue';
import Home from '../pages/Home.vue';
import Upload from '../pages/Upload.vue';
import PaperReview from '../pages/PaperReview.vue';
import QuestionReview from '../pages/QuestionReview.vue';
import Mistakes from '../pages/Mistakes.vue';
import Progress from '../pages/Progress.vue';
import Reviews from '../pages/Reviews.vue';
import Print from '../pages/Print.vue';
import MistakeDetail from '../pages/MistakeDetail.vue';
import Settings from '../pages/Settings.vue';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: Login },
    { path: '/', component: Home },
    {
      path: '/papers/new',
      component: Upload,
      meta: {
        title: '上传试卷',
        description: '支持已批改、未批改及混合试卷。',
      },
    },
    {
      path: '/papers/:id/progress',
      component: Progress,
      meta: {
        title: '分析进度',
        description: '查看整卷自动识别进度。',
      },
    },
    {
      path: '/papers/:id/review',
      component: PaperReview,
      meta: {
        title: '整卷核对',
        description: '家长可逐题确认，并检查整卷是否漏题。',
      },
    },
    {
      path: '/papers/:id/questions/:qid',
      component: QuestionReview,
      meta: {
        title: '单题核对',
        description: '题干、老师标记、AI 建议与家长决定分别展示。',
      },
    },
    {
      path: '/mistakes',
      component: Mistakes,
      meta: {
        title: '错题库',
        description: '只有家长确认为错的题目才会进入这里。',
      },
    },
    {
      path: '/mistakes/:id',
      component: MistakeDetail,
      meta: {
        title: '错题详情',
        description: '题干、旧解法和正确解析分开展示。',
      },
    },
    {
      path: '/reviews/today',
      component: Reviews,
      meta: {
        title: '今日复习',
        description: '先由孩子独立作答，再由家长核验。',
      },
    },
    {
      path: '/print',
      component: Print,
      meta: {
        title: 'A4 打印',
        description:
          '只打印经过确认的清洁题面，孩子练习卷与家长答案页分别生成。',
      },
    },
    { path: '/settings', component: Settings },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach(async (to) => {
  if (to.path === '/login') {
    if (typeof window !== 'undefined') {
      window.location.replace('/');
    }
    return false;
  }

  const auth = useAuth();
  if (!auth.loaded || !auth.user) {
    const basePath =
      typeof window !== 'undefined'
        ? window.location.pathname + window.location.search
        : '/math-paper/';
    const targetNext =
      to.fullPath && to.fullPath !== '/' ? `${basePath}#${to.fullPath}` : basePath;
    try {
      const ok = await auth.load();
      if (!ok) {
        redirectToPortalLogin(targetNext);
        return false;
      }
    } catch {
      redirectToPortalLogin(targetNext);
      return false;
    }
  }
  return true;
});
