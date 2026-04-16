<template>
  <div class="video-list-container">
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
            <el-icon class="el-icon--right"><ArrowDown /></el-icon>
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
      <div class="page-header">
        <h2>{{ pageTitle }}</h2>
        <p v-if="isAdmin" class="admin-tip">管理员模式 - 可管理所有视频</p>
        <p v-else-if="isUploader" class="uploader-tip">上传者模式 - 管理您上传的视频</p>
      </div>

      <!-- 视频列表 -->
      <el-table
        v-loading="loading"
        :data="videos"
        stripe
        style="width: 100%"
        class="video-table"
      >
        <el-table-column prop="title" label="标题" min-width="200">
          <template #default="{ row }">
            <div class="video-title-cell">
              <el-icon class="video-icon"><VideoPlay /></el-icon>
              <span class="video-title">{{ row.title || row.filename }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="fileSize" label="大小" width="120">
          <template #default="{ row }">
            {{ formatFileSize(row.fileSize) }}
          </template>
        </el-table-column>

        <el-table-column prop="status" label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="createTime" label="上传时间" width="180">
          <template #default="{ row }">
            {{ formatDate(row.createTime) }}
          </template>
        </el-table-column>

        <el-table-column v-if="isAdmin" prop="uploaderName" label="上传者" width="150">
          <template #default="{ row }">
            {{ row.uploaderName || '-' }}
          </template>
        </el-table-column>

        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              size="small"
              @click="playVideo(row)"
            >
              <el-icon><VideoPlay /></el-icon>
              播放
            </el-button>
            <el-button
              v-if="canDelete(row)"
              type="danger"
              size="small"
              @click="deleteVideo(row)"
            >
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 空状态 -->
      <el-empty v-if="!loading && videos.length === 0" description="暂无视频" />
    </el-main>

    <!-- 视频播放对话框 -->
    <el-dialog
      v-model="playerVisible"
      title="视频播放"
      width="800px"
      destroy-on-close
    >
      <VideoPlayer v-if="currentVideo" :video-url="currentVideo.url" />
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  VideoPlay,
  VideoCamera,
  Upload,
  Setting,
  ArrowDown,
  Delete
} from '@element-plus/icons-vue'
import request from '../utils/request.js'
import VideoPlayer from '../components/VideoPlayer.vue'

const router = useRouter()
const loading = ref(false)
const videos = ref([])
const playerVisible = ref(false)
const currentVideo = ref(null)

const user = computed(() => {
  const userStr = localStorage.getItem('user')
  return userStr ? JSON.parse(userStr) : null
})

const isAdmin = computed(() => user.value?.role === 'admin')
const isUploader = computed(() => user.value?.role === 'uploader')
const isViewer = computed(() => user.value?.role === 'viewer')
const canUpload = computed(() => isAdmin.value || isUploader.value)

const activeMenu = computed(() => router.currentRoute.value.path)

const pageTitle = computed(() => {
  if (isAdmin.value) return '全部视频管理'
  if (isUploader.value) return '我的视频'
  return '视频列表'
})

const formatFileSize = (bytes) => {
  if (!bytes) return '-'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN')
}

const getStatusType = (status) => {
  const map = {
    'uploading': 'warning',
    'completed': 'success',
    'failed': 'danger',
    'pending': 'info'
  }
  return map[status] || 'info'
}

const getStatusText = (status) => {
  const map = {
    'uploading': '上传中',
    'completed': '已完成',
    'failed': '失败',
    'pending': '等待中'
  }
  return map[status] || status
}

const canDelete = (video) => {
  if (isAdmin.value) return true
  if (isUploader.value && video.userId === user.value?.id) return true
  return false
}

const fetchVideos = async () => {
  loading.value = true
  try {
    const res = await request.get('/videos')
    videos.value = (res.data?.records && Array.isArray(res.data.records))
      ? res.data.records
      : (Array.isArray(res.data) ? res.data : [])
  } catch (error) {
    ElMessage.error('获取视频列表失败')
  } finally {
    loading.value = false
  }
}

const playVideo = async (video) => {
  try {
    const res = await request.get(`/videos/${video.id}/play`)
    currentVideo.value = {
      ...video,
      url: res.data?.url
    }
    playerVisible.value = true
  } catch (error) {
    ElMessage.error('获取播放链接失败')
  }
}

const deleteVideo = async (video) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除视频"${video.title || video.filename}"吗？`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    await request.delete(`/videos/${video.id}`)
    ElMessage.success('删除成功')
    fetchVideos()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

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
  fetchVideos()
})
</script>

<style scoped>
.video-list-container {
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

.page-header {
  margin-bottom: 24px;
}

.page-header h2 {
  margin: 0 0 8px;
  color: #303133;
}

.admin-tip,
.uploader-tip {
  color: #909399;
  font-size: 14px;
  margin: 0;
}

.video-table {
  background-color: #fff;
  border-radius: 8px;
  overflow: hidden;
}

.video-title-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.video-icon {
  color: #409eff;
  font-size: 18px;
}

.video-title {
  color: #303133;
}
</style>
