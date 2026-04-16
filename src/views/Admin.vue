<template>
  <div class="admin-container">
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
      <h2 class="page-title">用户管理</h2>
      
      <el-card class="user-table-card">
        <el-table
          v-loading="loading"
          :data="users"
          stripe
          style="width: 100%"
        >
          <el-table-column prop="id" label="ID" width="80" />
          
          <el-table-column prop="username" label="用户名" min-width="150">
            <template #default="{ row }">
              <div class="user-cell">
                <el-avatar :size="32" :icon="UserFilled" />
                <span>{{ row.username }}</span>
              </div>
            </template>
          </el-table-column>
          
          <el-table-column prop="email" label="邮箱" min-width="200" />
          
          <el-table-column prop="role" label="角色" width="120">
            <template #default="{ row }">
              <el-tag :type="getRoleType(row.role)">
                {{ getRoleText(row.role) }}
              </el-tag>
            </template>
          </el-table-column>
          
          <el-table-column prop="createdAt" label="注册时间" width="180">
            <template #default="{ row }">
              {{ formatDate(row.createdAt) }}
            </template>
          </el-table-column>
          
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button
                type="primary"
                size="small"
                @click="editRole(row)"
              >
                修改角色
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </el-main>

    <!-- 修改角色对话框 -->
    <el-dialog
      v-model="dialogVisible"
      title="修改用户角色"
      width="400px"
    >
      <el-form :model="editForm" label-width="80px">
        <el-form-item label="用户名">
          <el-input v-model="editForm.username" disabled />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="editForm.role" placeholder="请选择角色" style="width: 100%">
            <el-option label="管理员" value="admin" />
            <el-option label="上传者" value="uploader" />
            <el-option label="观看者" value="viewer" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveRole">
          保存
        </el-button>
      </template>
    </el-dialog>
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
  ArrowDown
} from '@element-plus/icons-vue'
import request from '../utils/request.js'

const router = useRouter()
const loading = ref(false)
const users = ref([])
const dialogVisible = ref(false)
const saving = ref(false)
const editForm = ref({
  id: null,
  username: '',
  role: ''
})

// 获取用户信息
const user = computed(() => {
  const userStr = localStorage.getItem('user')
  return userStr ? JSON.parse(userStr) : null
})

// 当前激活的菜单
const activeMenu = computed(() => router.currentRoute.value.path)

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

// 格式化日期
const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN')
}

// 获取用户列表
const fetchUsers = async () => {
  loading.value = true
  try {
    const res = await request.get('/admin/users')
    users.value = res.data || []
  } catch (error) {
    ElMessage.error('获取用户列表失败')
  } finally {
    loading.value = false
  }
}

// 编辑角色
const editRole = (user) => {
  editForm.value = {
    id: user.id,
    username: user.username,
    role: user.role
  }
  dialogVisible.value = true
}

// 保存角色
const saveRole = async () => {
  saving.value = true
  try {
    await request.patch(`/admin/users/${editForm.value.id}/role`, {
      role: editForm.value.role
    })
    ElMessage.success('修改成功')
    dialogVisible.value = false
    fetchUsers()
  } catch (error) {
    ElMessage.error('修改失败')
  } finally {
    saving.value = false
  }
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
  fetchUsers()
})
</script>

<style scoped>
.admin-container {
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
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px;
}

.page-title {
  margin: 0 0 24px;
  color: #303133;
}

.user-table-card {
  border-radius: 8px;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>
