<template>
  <div class="upload-panel">
    <el-card class="upload-card">
      <template #header>
        <div class="card-header">
          <span>上传视频</span>
          <el-tag v-if="selectedFile" type="info" closable @close="clearFile">
            {{ selectedFile.name }}
          </el-tag>
        </div>
      </template>

      <!-- 拖拽上传区域 -->
      <div
        v-if="!selectedFile"
        class="upload-dropzone"
        :class="{ 'is-dragover': isDragover }"
        @dragenter.prevent="isDragover = true"
        @dragover.prevent="isDragover = true"
        @dragleave.prevent="isDragover = false"
        @drop.prevent="handleDrop"
        @click="triggerFileInput"
      >
        <el-icon class="upload-icon"><Upload /></el-icon>
        <p class="upload-text">点击或拖拽视频文件到此处上传</p>
        <p class="upload-hint">
          支持格式：MP4、MOV、AVI、MKV<br />
          单个文件最大 2GB
        </p>
        <input
          ref="fileInputRef"
          type="file"
          accept=".mp4,.mov,.avi,.mkv,video/mp4,video/quicktime,video/x-msvideo,video/x-matroska"
          style="display: none"
          @change="handleFileSelect"
        />
      </div>

      <!-- 已选择文件，显示上传信息 -->
      <div v-else class="upload-info">
        <div class="file-info">
          <el-icon class="file-icon"><Document /></el-icon>
          <div class="file-detail">
            <p class="file-name">{{ selectedFile.name }}</p>
            <p class="file-size">{{ formatFileSize(selectedFile.size) }}</p>
          </div>
        </div>

        <!-- 上传进度 -->
        <div v-if="isUploading" class="upload-progress">
          <div class="progress-header">
            <span class="progress-text">{{ progressStatus }}</span>
            <span class="progress-percent">{{ progressPercent }}%</span>
          </div>
          <el-progress
            :percentage="progressPercent"
            :status="progressStatusType"
            :stroke-width="16"
            :show-text="false"
          />
          <div class="progress-detail">
            <span>{{ formatFileSize(uploadedBytes) }} / {{ formatFileSize(selectedFile.size) }}</span>
            <span v-if="uploadSpeed > 0">{{ formatFileSize(uploadSpeed) }}/s</span>
          </div>
        </div>

        <!-- 分片上传详情 -->
        <div v-if="isUploading && chunkProgress.length > 0" class="chunk-progress">
          <p class="chunk-title">分片上传进度</p>
          <div class="chunk-list">
            <div
              v-for="(chunk, index) in chunkProgress"
              :key="index"
              class="chunk-item"
              :class="chunk.status"
            >
              <span class="chunk-index">#{{ index + 1 }}</span>
              <el-progress
                :percentage="chunk.percent"
                :stroke-width="6"
                :show-text="false"
                class="chunk-bar"
              />
              <el-icon v-if="chunk.status === 'success'" class="chunk-status success"><CircleCheck /></el-icon>
              <el-icon v-else-if="chunk.status === 'error'" class="chunk-status error"><CircleClose /></el-icon>
              <el-icon v-else-if="chunk.status === 'uploading'" class="chunk-status uploading"><Loading /></el-icon>
              <span v-else class="chunk-status pending">待上传</span>
            </div>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="upload-actions">
          <el-button
            v-if="!isUploading"
            type="primary"
            size="large"
            :disabled="!isValidFile"
            @click="startUpload"
          >
            <el-icon><Upload /></el-icon>
            开始上传
          </el-button>
          <el-button
            v-if="isUploading"
            type="danger"
            size="large"
            @click="cancelUpload"
          >
            <el-icon><CircleClose /></el-icon>
            取消上传
          </el-button>
          <el-button
            v-if="!isUploading"
            size="large"
            @click="clearFile"
          >
            重新选择
          </el-button>
        </div>
      </div>

      <!-- 上传结果 -->
      <el-result
        v-if="uploadResult.show"
        :icon="uploadResult.success ? 'success' : 'error'"
        :title="uploadResult.title"
        :sub-title="uploadResult.message"
      >
        <template #extra>
          <el-button v-if="uploadResult.success" type="primary" @click="goToVideos">
            查看视频
          </el-button>
          <el-button @click="resetUpload">继续上传</el-button>
        </template>
      </el-result>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  Upload,
  Document,
  CircleCheck,
  CircleClose,
  Loading
} from '@element-plus/icons-vue'
import request from '../utils/request.js'

const router = useRouter()
const emit = defineEmits(['upload-success'])

// 常量定义
const CHUNK_SIZE = 5 * 1024 * 1024 // 5MB 分片大小
const ALLOWED_TYPES = [
  'video/mp4',
  'video/quicktime', // MOV
  'video/x-msvideo', // AVI
  'video/x-matroska' // MKV
]
const ALLOWED_EXTENSIONS = ['.mp4', '.mov', '.avi', '.mkv']
const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024 // 2GB

// 状态变量
const fileInputRef = ref(null)
const selectedFile = ref(null)
const isDragover = ref(false)
const isUploading = ref(false)
const isValidFile = ref(false)
const progressPercent = ref(0)
const uploadedBytes = ref(0)
const uploadSpeed = ref(0)
const chunkProgress = ref([])
const uploadId = ref(null)
const abortController = ref(null)

// 上传结果
const uploadResult = ref({
  show: false,
  success: false,
  title: '',
  message: ''
})

// 进度状态文本
const progressStatus = computed(() => {
  if (progressPercent.value === 0) return '准备上传...'
  if (progressPercent.value < 100) return '正在上传...'
  return '处理中...'
})

// 进度状态类型
const progressStatusType = computed(() => {
  if (uploadResult.value.show && !uploadResult.value.success) return 'exception'
  return ''
})

// 格式化文件大小
const formatFileSize = (bytes) => {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 触发文件选择
const triggerFileInput = () => {
  fileInputRef.value?.click()
}

// 验证文件
const validateFile = (file) => {
  // 检查文件类型
  const fileName = file.name.toLowerCase()
  const hasValidExtension = ALLOWED_EXTENSIONS.some(ext => fileName.endsWith(ext))
  const hasValidType = ALLOWED_TYPES.includes(file.type)
  
  if (!hasValidExtension && !hasValidType) {
    ElMessage.error('不支持的文件格式，请上传 MP4、MOV、AVI 或 MKV 格式的视频')
    return false
  }
  
  // 检查文件大小
  if (file.size > MAX_FILE_SIZE) {
    ElMessage.error('文件大小超过 2GB 限制')
    return false
  }
  
  return true
}

// 处理文件选择
const handleFileSelect = (event) => {
  const file = event.target.files?.[0]
  if (file) {
    processFile(file)
  }
}

// 处理拖拽文件
const handleDrop = (event) => {
  isDragover.value = false
  const file = event.dataTransfer.files?.[0]
  if (file) {
    processFile(file)
  }
}

// 处理文件
const processFile = (file) => {
  if (!validateFile(file)) {
    return
  }
  
  selectedFile.value = file
  isValidFile.value = true
  
  // 初始化分片进度
  const chunkCount = Math.ceil(file.size / CHUNK_SIZE)
  chunkProgress.value = Array(chunkCount).fill(null).map(() => ({
    percent: 0,
    status: 'pending', // pending, uploading, success, error
    etag: null
  }))
}

// 清除选择的文件
const clearFile = () => {
  selectedFile.value = null
  isValidFile.value = false
  progressPercent.value = 0
  uploadedBytes.value = 0
  uploadSpeed.value = 0
  chunkProgress.value = []
  uploadId.value = null
  uploadResult.value.show = false
  
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

// 睡眠函数（用于指数退避重试）
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// 开始上传
const startUpload = async () => {
  if (!selectedFile.value) return
  
  isUploading.value = true
  abortController.value = new AbortController()
  
  const file = selectedFile.value
  const fileSize = file.size
  const chunkCount = Math.ceil(fileSize / CHUNK_SIZE)
  const filename = file.name
  
  // 记录上传开始时间，用于计算速度
  const uploadStartTime = Date.now()
  let lastUploadedBytes = 0
  
  try {
    // 1. 初始化上传，获取 videoId 和 uploadId
    // 后端返回 { code, message, data: { videoId, uploadId } }
    const initRes = await request.post('/videos/upload/init', {
      filename,
      fileSize,
      chunkCount
    })
    
    console.log('[Upload] 初始化响应:', JSON.stringify(initRes))
    console.log('[Upload] initRes.data:', initRes?.data)
    console.log('[Upload] initRes.data.videoId:', initRes?.data?.videoId)
    
    // 显式取值，避免解构问题
    const responseData = initRes?.data || {}
    const videoId = responseData.videoId
    const ossUploadId = responseData.uploadId
    
    console.log('[Upload] 取到的 videoId:', videoId, '类型:', typeof videoId)
    console.log('[Upload] 取到的 ossUploadId:', ossUploadId)
    
    if (videoId === undefined || videoId === null) {
      throw new Error('初始化上传失败：videoId 为空，响应=' + JSON.stringify(initRes))
    }
    uploadId.value = videoId
    console.log('[Upload] 已设置 uploadId.value =', uploadId.value)
    
    // 2. 准备分片
    const chunks = []
    for (let i = 0; i < chunkCount; i++) {
      const start = i * CHUNK_SIZE
      const end = Math.min(start + CHUNK_SIZE, fileSize)
      chunks.push({
        index: i,
        blob: file.slice(start, end)
      })
    }
    
    // 3. 上传单个分片（带重试机制）
    const uploadChunk = async (index, chunkBlob) => {
      chunkProgress.value[index].status = 'uploading'
      
      for (let retry = 0; retry < 3; retry++) {
        try {
          // 检查是否已取消
          if (abortController.value?.signal.aborted) {
            throw new Error('Upload cancelled')
          }
          
          // 后端接口：PUT /videos/upload/{videoId}/chunk?chunkIndex=N&file=...
          const formData = new FormData()
          formData.append('file', chunkBlob)
          formData.append('chunkIndex', String(index))
          
          const chunkRes = await request.put(`/videos/upload/${uploadId.value}/chunk?chunkIndex=${index}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
              const chunkLoaded = progressEvent.loaded
              const chunkTotal = progressEvent.total
              const chunkPercent = Math.round((chunkLoaded / chunkTotal) * 100)
              
              // 更新分片进度
              chunkProgress.value[index].percent = chunkPercent
              
              // 计算总进度
              const completedChunks = chunkProgress.value
                .filter((c, i) => i < index || c.status === 'success')
                .length
              const currentChunkProgress = chunkLoaded / chunkTotal
              const totalProgress = ((completedChunks + currentChunkProgress) / chunkCount) * 100
              
              progressPercent.value = Math.round(totalProgress)
              uploadedBytes.value = completedChunks * CHUNK_SIZE + chunkLoaded
              
              // 计算上传速度
              const elapsed = (Date.now() - uploadStartTime) / 1000
              if (elapsed > 0) {
                uploadSpeed.value = (uploadedBytes.value - lastUploadedBytes) / elapsed
                lastUploadedBytes = uploadedBytes.value
              }
            },
            signal: abortController.value?.signal
          })
          
          // 存储 etag（后端返回 { data: { etag, chunkIndex, ... } }）
          if (chunkRes?.data?.etag) {
            chunkProgress.value[index].etag = chunkRes.data.etag
          }
          
          chunkProgress.value[index].status = 'success'
          chunkProgress.value[index].percent = 100
          return
        } catch (error) {
          if (error.message === 'Upload cancelled') {
            throw error
          }
          
          console.error(`分片 ${index} 上传失败，第 ${retry + 1} 次重试`, error)
          
          if (retry < 2) {
            // 指数退避：1s, 2s, 4s
            await sleep(Math.pow(2, retry) * 1000)
          } else {
            chunkProgress.value[index].status = 'error'
            throw new Error(`分片 ${index} 上传失败，已重试3次`)
          }
        }
      }
    }
    
    // 4. 并发上传分片（限制并发数为3）
    const CONCURRENT_LIMIT = 3
    const executing = []
    
    // pending 队列：还未启动的分片
    const pending = Array.from({ length: chunks.length }, (_, i) => i)
    
    while (pending.length > 0 || executing.length > 0) {
      // 补充执行中的 slot
      while (executing.length < CONCURRENT_LIMIT && pending.length > 0) {
        const index = pending.shift()
        const promise = uploadChunk(chunks[index].index, chunks[index].blob)
        promise.then(() => {
          const pos = executing.indexOf(promise)
          if (pos !== -1) executing.splice(pos, 1)
        }).catch(() => {
          const pos = executing.indexOf(promise)
          if (pos !== -1) executing.splice(pos, 1)
        })
        executing.push(promise)
      }
      
      if (executing.length > 0) {
        await Promise.race(executing)
      } else {
        break
      }
    }
    
    // 等待所有分片上传完成
    await Promise.all(executing)
    
    // 检查是否有失败的分片
    const failedChunks = chunkProgress.value.filter(c => c.status === 'error')
    if (failedChunks.length > 0) {
      throw new Error(`${failedChunks.length} 个分片上传失败`)
    }
    
    // 5. 完成上传
    progressPercent.value = 100
    // 构建 PartETag 列表（partNumber 从 1 开始）
    const parts = chunkProgress.value.map((chunk, i) => ({
      partNumber: i + 1,
      etag: chunk.etag || ''
    }))
    await request.post(`/videos/upload/${uploadId.value}/complete`, { parts })
    
    // 上传成功
    uploadResult.value = {
      show: true,
      success: true,
      title: '上传成功',
      message: '视频已成功上传，正在处理中...'
    }
    
    emit('upload-success')
  } catch (error) {
    console.error('上传失败', error)
    
    // 如果不是用户取消，则显示错误
    if (error.message !== 'Upload cancelled') {
      uploadResult.value = {
        show: true,
        success: false,
        title: '上传失败',
        message: error.message || '上传过程中发生错误，请重试'
      }
      ElMessage.error(error.message || '上传失败')
    }
  } finally {
    isUploading.value = false
    abortController.value = null
  }
}

// 取消上传
const cancelUpload = async () => {
  if (!uploadId.value) return
  
  try {
    // 中止正在进行的请求
    if (abortController.value) {
      abortController.value.abort()
    }
    
    // 调用后端取消接口
    await request.delete(`/videos/upload/${uploadId.value}/abort`)
    
    ElMessage.info('上传已取消')
    clearFile()
  } catch (error) {
    console.error('取消上传失败', error)
    ElMessage.error('取消上传失败')
  }
}

// 重置上传
const resetUpload = () => {
  clearFile()
}

// 跳转到视频列表
const goToVideos = () => {
  router.push('/videos')
}
</script>

<style scoped>
.upload-panel {
  max-width: 800px;
  margin: 0 auto;
}

.upload-card {
  border-radius: 12px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header span {
  font-size: 16px;
  font-weight: 500;
}

.upload-dropzone {
  border: 2px dashed #dcdfe6;
  border-radius: 8px;
  padding: 60px 40px;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s;
  background-color: #fafafa;
}

.upload-dropzone:hover,
.upload-dropzone.is-dragover {
  border-color: #409eff;
  background-color: #ecf5ff;
}

.upload-icon {
  font-size: 64px;
  color: #c0c4cc;
  margin-bottom: 16px;
}

.upload-dropzone:hover .upload-icon,
.upload-dropzone.is-dragover .upload-icon {
  color: #409eff;
}

.upload-text {
  font-size: 16px;
  color: #606266;
  margin: 0 0 12px;
}

.upload-hint {
  font-size: 13px;
  color: #909399;
  margin: 0;
  line-height: 1.6;
}

.upload-info {
  padding: 20px 0;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background-color: #f5f7fa;
  border-radius: 8px;
  margin-bottom: 24px;
}

.file-icon {
  font-size: 48px;
  color: #409eff;
}

.file-detail {
  flex: 1;
}

.file-name {
  font-size: 16px;
  color: #303133;
  margin: 0 0 8px;
  word-break: break-all;
}

.file-size {
  font-size: 14px;
  color: #909399;
  margin: 0;
}

.upload-progress {
  margin-bottom: 24px;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.progress-text {
  color: #606266;
  font-size: 14px;
}

.progress-percent {
  color: #409eff;
  font-weight: 500;
  font-size: 14px;
}

.progress-detail {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 13px;
  color: #909399;
}

.chunk-progress {
  margin-bottom: 24px;
  padding: 16px;
  background-color: #f5f7fa;
  border-radius: 8px;
}

.chunk-title {
  font-size: 14px;
  color: #606266;
  margin: 0 0 12px;
}

.chunk-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 8px;
}

.chunk-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background-color: #fff;
  border-radius: 4px;
}

.chunk-index {
  font-size: 12px;
  color: #909399;
  min-width: 30px;
}

.chunk-bar {
  flex: 1;
}

.chunk-status {
  font-size: 14px;
  min-width: 20px;
}

.chunk-status.success {
  color: #67c23a;
}

.chunk-status.error {
  color: #f56c6c;
}

.chunk-status.uploading {
  color: #409eff;
  animation: rotate 1s linear infinite;
}

.chunk-status.pending {
  font-size: 12px;
  color: #c0c4cc;
}

@keyframes rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.upload-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
}
</style>
