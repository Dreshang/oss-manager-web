import { createRouter, createWebHistory } from 'vue-router'

// 路由配置
const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('../views/Register.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/videos',
    name: 'VideoList',
    component: () => import('../views/VideoList.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/upload',
    name: 'Upload',
    component: () => import('../views/Upload.vue'),
    meta: { requiresAuth: true, requiresUploader: true }
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('../views/Admin.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('../views/Profile.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/',
    redirect: '/videos'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫 - 权限控制
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token')
  const userStr = localStorage.getItem('user')
  const user = userStr ? JSON.parse(userStr) : null
  
  // 需要登录但未登录
  if (to.meta.requiresAuth && !token) {
    next('/login')
    return
  }
  
  // 需要上传者权限
  if (to.meta.requiresUploader && user?.role !== 'uploader' && user?.role !== 'admin') {
    next('/videos')
    return
  }
  
  // 需要管理员权限
  if (to.meta.requiresAdmin && user?.role !== 'admin') {
    next('/videos')
    return
  }
  
  // 已登录用户访问登录/注册页，跳转到视频列表
  if ((to.path === '/login' || to.path === '/register') && token) {
    next('/videos')
    return
  }
  
  next()
})

export default router
