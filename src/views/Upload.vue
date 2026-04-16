<template>
  <div class="upload-container">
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
          <el-menu-item index="/upload">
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
      <UploadPanel @upload-success="onUploadSuccess" />
    </el-main>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  VideoPlay,
  VideoCamera,
  Upload,
  Setting,
  User,
  ArrowDown
} from '@element-plus/icons-vue'
import UploadPanel from '../components/UploadPanel.vue'

const router = useRouter()

// 获取用户信息
const user = computed(() => {
  const userStr = localStorage.getItem('user')
  return userStr ? JSON.parse(userStr) : null
})

// 判断是否为管理员
const isAdmin = computed(() => user.value?.role === 'admin')

// 当前激活的菜单
const activeMenu = computed(() => router.currentRoute.value.path)

// 上传成功回调
const onUploadSuccess = () => {
  ElMessage.success('视频上传成功')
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
</script>

<style scoped>
.upload-container {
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
  max-width: 1000px;
  margin: 0 auto;
  padding: 24px;
}
</style>
