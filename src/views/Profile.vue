<template>
  <div class="profile-container">
    <!-- 顶部导航栏 -->
    <el-header class="header">
      <div class="header-left">
        <el-icon class="logo-icon"><VideoPlay /></el-icon>
        <span class="logo-text">视频上传平台</span>
      </div>
      <div class="header-right">
        <el-menu
          :default-active="activeMenu"
          class="header-menu"
          mode="horizontal"
          router
        >
          <el-menu-item index="/videos">
            <el-icon><VideoCamera /></el-icon>
            <span>视频列表</span>
          </el-menu-item>
          <el-menu-item v-if="canUpload" index="/upload">
            <el-icon><Upload /></el-icon>
            <span>上传视频</span>
          </el-menu-item>
          <el-menu-item index="/admin">
            <el-icon><Setting /></el-icon>
            <span>用户管理</span>
          </el-menu-item>
        </el-menu>
        <el-dropdown @command="handleCommand">
          <span class="user-info">
            {{ user?.username || user?.email }}
            <el-icon class="el-icon--right"><arrow-down /></el-icon>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile">个人中心</el-dropdown-item>
              <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-header>

    <!-- 主内容区 -->
    <el-main class="main-content">
      <el-row :gutter="24">
        <!-- 左侧：用户信息卡片 -->
        <el-col :xs="24" :sm="8" :md="6">
          <el-card class="user-card">
            <div class="user-avatar-section">
              <el-avatar :size="80" :icon="UserFilled" class="user-avatar" />
              <h3 class="user-name">{{ user?.username }}</h3>
              <p class="user-email">{{ user?.email }}</p>
              <el-tag :type="getRoleType(user?.role)" class="user-role">
                {{ getRoleText(user?.role) }}
              </el-tag>
            </div>
            
            <el-divider />
            
            <div class="user-stats">
              <div class="stat-item">
                <span class="stat-label">注册时间</span>
                <span class="stat-value">{{ formatDate(user?.createdAt) }}</span>
              </div>
            </div>
          </el-card>
        </el-col>

        <!-- 右侧：存储使用情况和上传记录 -->
        <el-col :xs="24" :sm="16" :md="18">
          <!-- 存储使用情况 -->
          <el-card class="storage-card">
            <template #header>
              <div class="card-header">
                <span><el-icon><DataLine /></el-icon> 存储使用情况</span>
              </div>
            </template>
            
            <div class="storage-info">
              <div class="storage-progress">
                <el-progress
                  :percentage="storagePercent"
                  :color="storageColor"
                  :stroke-width="20"
                  :format="formatProgress"
                />
              </div>
              <div class="storage-detail">
                <span class="used">已使用 {{ formatFileSize(storage.used) }}</span>
                <span class="total">/ 总容量 {{ formatFileSize(storage.total) }}</span>
              </div>
            </div>
          </el-card>

          <!-- 上传记录 -->
          <el-card class="history-card">
            <template #header>
              <div class="card-header">
                <span><el-icon><Timer /></el-icon> 最近上传记录</span>
                <el-button type="primary" link @click="goToVideos">
                  查看全部
                </el-button>
              </div>
            </template>
            
            <el-timeline v-if="uploadHistory.length > 0">
              <el-timeline-item
                v-for="item in uploadHistory"
                :key="item.id"
                :timestamp="formatDate(item.createdAt)"
                :type="getTimelineType(item.status)"
              >
                <div class="history-item">
                  <span class="history-title">{{ item.title || item.filename }}</span>
                  <el-tag :type="getStatusType(item.status)" size="small">
                    {{ getStatusText(item.status) }}
                  </el-tag>
                </div>
              </el-timeline-item>
            </el-timeline>
            
            <el-empty v-else description="暂无上传记录" />
          </el-card>
        </el-col>
      </el-row>
    </el-main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  VideoPlay,
  VideoCamera,
  Upload,
  Setting,
  User,
  UserFilled,
  ArrowDown,
  DataLine,
  Timer
} from '@element-plus/icons-vue'
import request from '../utils/request.js'

const router = useRouter()
const storage = ref({ used: 0, total: 10737418240 }) // 默认10GB
const uploadHistory = ref([])

// 获取用户信息
const user = computed(() => {
  const userStr = localStorage.getItem('user')
  return userStr ? JSON.parse(userStr) : null
})

// 判断角色
const isAdmin = computed(() => user.value?.role === 'admin')
const canUpload = computed(() => isAdmin.value || user.value?.role === 'uploader')

// 当前激活的菜单
const activeMenu = computed(() => router.currentRoute.value.path)

// 存储使用百分比
const storagePercent = computed(() => {
  if (!storage.value.total) return 0
  return Math.round((storage.value.used / storage.value.total) * 100)
})

// 存储进度条颜色
const storageColor = computed(() => {
  const percent = storagePercent.value
  if (percent < 50) return '#67c23a'
  if (percent < 80) return '#e6a23c'
  return '#f56c6c'
})

// 格式化进度显示
const formatProgress = (percentage) => {
  return `${percentage}%`
}

// 获取角色类型
const getRoleType = (role) => {
  const map = {
    'admin': 'danger',
    'uploader': 'success',
    'viewer': 'info'
  }
  return map[role] || 'info'
}

// 获取角色文本
const getRoleText = (role) => {
  const map = {
    'admin': '管理员',
    'uploader': '上传者',
    'viewer': '观看者'
  }
  return map[role] || role
}

// 获取状态类型
const getStatusType = (status) => {
  const map = {
    'pending': 'warning',
    'processing': 'primary',
    'completed': 'success',
    'failed': 'danger'
  }
  return map[status] || 'info'
}

// 获取状态文本
const getStatusText = (status) => {
  const map = {
    'pending': '等待中',
    'processing': '处理中',
    'completed': '已完成',
    'failed': '失败'
  }
  return map[status] || status
}

// 获取时间线类型
const getTimelineType = (status) => {
  const map = {
    'completed': 'success',
    'failed': 'danger',
    'processing': 'primary',
    'pending': 'warning'
  }
  return map[status] || 'info'
}

// 格式化文件大小
const formatFileSize = (bytes) => {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 格式化日期
const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN')
}

// 获取存储使用情况
const fetchStorage = async () => {
  try {
    const res = await request.get('/users/storage')
    storage.value = res.storage || { used: 0, total: 10737418240 }
  } catch (error) {
    console.error('获取存储信息失败', error)
  }
}

// 获取上传历史
const fetchUploadHistory = async () => {
  try {
    const res = await request.get('/videos/history?limit=10')
    uploadHistory.value = res.data || []
  } catch (error) {
    console.error('获取上传历史失败', error)
  }
}

// 跳转到视频列表
const goToVideos = () => {
  router.push('/videos')
}

// 下拉菜单命令处理
const handleCommand = (command) => {
  if (command === 'profile') {
    router.push('/profile')
  } else if (command === 'logout') {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    router.push('/login')
    ElMessage.success('已退出登录')
  }
}

onMounted(() => {
  fetchStorage()
  fetchUploadHistory()
})
</script>

<style scoped>
.profile-container {
  min-height: 100vh;
  background-color: #f5f7fa;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #fff;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  padding: 0 24px;
  height: 60px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-icon {
  font-size: 28px;
  color: #409eff;
}

.logo-text {
  font-size: 20px;
  font-weight: bold;
  color: #303133;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

.header-menu {
  border-bottom: none;
}

.user-info {
  cursor: pointer;
  color: #606266;
  display: flex;
  align-items: center;
  gap: 5px;
}

.main-content {
  max-width: 1400px;
  margin: 0 auto;
  padding: 24px;
}

.user-card {
  border-radius: 8px;
  margin-bottom: 24px;
}

.user-avatar-section {
  text-align: center;
  padding: 20px 0;
}

.user-avatar {
  background-color: #409eff;
  font-size: 40px;
}

.user-name {
  margin: 16px 0 8px;
  color: #303133;
}

.user-email {
  margin: 0 0 12px;
  color: #909399;
  font-size: 14px;
}

.user-role {
  font-size: 14px;
}

.user-stats {
  padding: 10px 0;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
}

.stat-label {
  color: #909399;
}

.stat-value {
  color: #303133;
  font-weight: 500;
}

.storage-card,
.history-card {
  border-radius: 8px;
  margin-bottom: 24px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header span {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
}

.storage-info {
  padding: 20px 0;
}

.storage-progress {
  margin-bottom: 16px;
}

.storage-detail {
  text-align: center;
  color: #606266;
}

.storage-detail .used {
  font-weight: 500;
  color: #303133;
}

.storage-detail .total {
  color: #909399;
}

.history-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.history-title {
  color: #303133;
  font-size: 14px;
  margin-right: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
