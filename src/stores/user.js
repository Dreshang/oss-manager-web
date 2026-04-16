import { defineStore } from 'pinia'
import { login, logout, getUserInfo } from '@/api/auth'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    user: JSON.parse(localStorage.getItem('user') || 'null')
  }),

  getters: {
    isLoggedIn: (state) => !!state.token,
    isAdmin: (state) => state.user?.role === 'ADMIN',
    isUploader: (state) => state.user?.role === 'UPLOADER' || state.user?.role === 'ADMIN',
    isViewer: (state) => ['VIEWER', 'UPLOADER', 'ADMIN'].includes(state.user?.role),
    storageUsed: (state) => state.user?.storageUsed || 0,
    storageQuota: (state) => state.user?.storageQuota || 0,
    storagePercent: (state) => {
      const used = state.user?.storageUsed || 0
      const quota = state.user?.storageQuota || 1
      return Math.min((used / quota) * 100, 100)
    }
  },

  actions: {
    // 登录
    async loginAction(username, password) {
      const res = await login(username, password)
      if (res.code === 200) {
        this.token = res.data.token
        this.user = res.data.user
        localStorage.setItem('token', this.token)
        localStorage.setItem('user', JSON.stringify(this.user))
      }
      return res
    },

    // 登出
    async logoutAction() {
      try {
        await logout()
      } catch (e) {
        // 忽略错误
      }
      this.token = ''
      this.user = null
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },

    // 获取用户信息
    async fetchUserInfo() {
      try {
        const res = await getUserInfo()
        if (res.code === 200) {
          this.user = res.data
          localStorage.setItem('user', JSON.stringify(this.user))
        }
      } catch (e) {
        // 忽略错误
      }
    },

    // 更新存储信息
    updateStorage(used, quota) {
      if (this.user) {
        this.user.storageUsed = used
        this.user.storageQuota = quota
        localStorage.setItem('user', JSON.stringify(this.user))
      }
    },

    // 清除登录状态
    clearAuth() {
      this.token = ''
      this.user = null
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    }
  }
})
