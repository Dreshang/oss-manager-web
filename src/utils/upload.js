import { initUpload, uploadChunk, completeUpload, abortUpload } from '@/api/video'
import { formatFileSize } from './format'

// 分片大小：5MB
const CHUNK_SIZE = 5 * 1024 * 1024

// 最大并发上传数
const MAX_CONCURRENT = 3

// 最大重试次数
const MAX_RETRIES = 3

/**
 * 分片上传类
 */
export class ChunkUploader {
  constructor(options = {}) {
    this.file = options.file
    this.taskId = null
    this.videoId = null
    this.uploadId = null
    this.chunkSize = options.chunkSize || CHUNK_SIZE
    this.totalChunks = Math.ceil(this.file.size / this.chunkSize)
    this.uploadedChunks = new Set()
    this.concurrent = options.concurrent || MAX_CONCURRENT
    this.maxRetries = options.maxRetries || MAX_RETRIES
    this.onProgress = options.onProgress || (() => {})
    this.onComplete = options.onComplete || (() => {})
    this.onError = options.onError || (() => {})
    this.onCancel = options.onCancel || (() => {})
    this.aborted = false
    this.speed = 0
    this.startTime = 0
    this.loadedBytes = 0
  }

  /**
   * 生成文件分片
   */
  *generateChunks() {
    let start = 0
    let chunkNumber = 1
    
    while (start < this.file.size) {
      const end = Math.min(start + this.chunkSize, this.file.size)
      const chunk = this.file.slice(start, end)
      yield { chunk, chunkNumber, totalChunks: this.totalChunks }
      start = end
      chunkNumber++
    }
  }

  /**
   * 上传单个分片（带重试）
   */
  async uploadSingleChunk(chunk, chunkNumber) {
    let retries = 0
    
    while (retries <= this.maxRetries) {
      if (this.aborted) throw new Error('上传已取消')
      
      try {
        const formData = new FormData()
        formData.append('file', chunk.chunk)
        formData.append('chunkNumber', chunkNumber)
        formData.append('totalChunks', this.totalChunks)
        
        await uploadChunk(this.videoId, formData)
        return true
      } catch (error) {
        retries++
        if (retries > this.maxRetries) {
          throw error
        }
        // 指数退避等待
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, retries - 1)))
      }
    }
    return false
  }

  /**
   * 计算当前速度
   */
  updateSpeed(loaded) {
    const elapsed = (Date.now() - this.startTime) / 1000
    if (elapsed > 0) {
      this.speed = loaded / elapsed
      this.loadedBytes = loaded
    }
  }

  /**
   * 并发上传分片
   */
  async uploadChunksWithConcurrency() {
    const chunks = Array.from(this.generateChunks())
    const pendingChunks = chunks.filter(c => !this.uploadedChunks.has(c.chunkNumber))
    const tasks = []
    let completed = 0
    
    const processChunk = async (chunk) => {
      if (this.aborted) return
      
      try {
        await this.uploadSingleChunk(chunk, chunk.chunkNumber)
        this.uploadedChunks.add(chunk.chunkNumber)
        completed++
        
        // 更新进度
        const progress = (completed / this.totalChunks) * 100
        const uploadedBytes = completed * this.chunkSize
        this.updateSpeed(uploadedBytes)
        
        this.onProgress({
          progress,
          completed,
          total: this.totalChunks,
          speed: this.speed,
          uploadedBytes
        })
      } catch (error) {
        if (!this.aborted) {
          this.onError({ error, chunk, chunkNumber: chunk.chunkNumber })
        }
      }
    }
    
    // 并发控制
    for (const chunk of pendingChunks) {
      if (this.aborted) break
      
      const task = processChunk(chunk)
      tasks.push(task)
      
      if (tasks.length >= this.concurrent) {
        await Promise.race(tasks)
        // 移除已完成的任务
        const settled = await Promise.allSettled(tasks)
        tasks.length = 0
      }
    }
    
    // 等待剩余任务完成
    if (tasks.length > 0) {
      await Promise.allSettled(tasks)
    }
  }

  /**
   * 初始化上传
   */
  async initialize() {
    const res = await initUpload({
      fileName: this.file.name,
      fileSize: this.file.size,
      fileType: this.file.type || 'video/mp4',
      chunkSize: this.chunkSize
    })
    
    if (res.code === 200) {
      this.taskId = res.data.taskId
      this.videoId = res.data.videoId
      this.uploadId = res.data.uploadId
      return res.data
    }
    throw new Error(res.message || '初始化上传失败')
  }

  /**
   * 开始上传
   */
  async start() {
    try {
      this.startTime = Date.now()
      
      // 初始化上传
      await this.initialize()
      
      // 上传分片
      await this.uploadChunksWithConcurrency()
      
      if (this.aborted) {
        return { aborted: true }
      }
      
      // 检查是否所有分片都上传成功
      if (this.uploadedChunks.size !== this.totalChunks) {
        throw new Error(`部分分片上传失败: ${this.uploadedChunks.size}/${this.totalChunks}`)
      }
      
      // 完成上传
      const res = await completeUpload(this.videoId)
      
      this.onComplete({
        videoId: this.videoId,
        result: res
      })
      
      return res
    } catch (error) {
      if (!this.aborted) {
        this.onError({ error, phase: 'upload' })
        throw error
      }
    }
  }

  /**
   * 取消上传
   */
  async cancel() {
    this.aborted = true
    
    try {
      if (this.videoId) {
        await abortUpload(this.videoId)
      }
    } catch (error) {
      // 忽略取消请求的错误
    }
    
    this.onCancel()
  }

  /**
   * 从指定分片继续上传（断点续传）
   */
  async resume(fromChunk = 1) {
    // 跳过已上传的分片
    const chunks = Array.from(this.generateChunks()).filter(
      c => c.chunkNumber >= fromChunk && !this.uploadedChunks.has(c.chunkNumber)
    )
    
    let completed = this.uploadedChunks.size
    const tasks = []
    
    for (const chunk of chunks) {
      if (this.aborted) break
      
      const task = this.uploadSingleChunk(chunk, chunk.chunkNumber).then(() => {
        this.uploadedChunks.add(chunk.chunkNumber)
        completed++
        
        const progress = (completed / this.totalChunks) * 100
        this.onProgress({
          progress,
          completed,
          total: this.totalChunks,
          speed: this.speed
        })
      }).catch(error => {
        if (!this.aborted) {
          this.onError({ error, chunk })
        }
      })
      
      tasks.push(task)
      
      if (tasks.length >= this.concurrent) {
        await Promise.race(tasks)
        const settled = await Promise.allSettled(tasks)
        tasks.length = 0
      }
    }
    
    if (tasks.length > 0) {
      await Promise.allSettled(tasks)
    }
  }
}

/**
 * 创建上传任务
 * @param {File} file - 文件对象
 * @param {Object} options - 配置选项
 * @returns {ChunkUploader} 上传实例
 */
export function createUploader(file, options = {}) {
  return new ChunkUploader({
    file,
    chunkSize: CHUNK_SIZE,
    concurrent: MAX_CONCURRENT,
    maxRetries: MAX_RETRIES,
    ...options
  })
}

/**
 * 检查并恢复断点续传
 * @param {string} taskId - 任务ID
 * @returns {Object|null} 恢复信息
 */
export function checkResumable(taskId) {
  const history = localStorage.getItem(`upload_${taskId}`)
  if (history) {
    try {
      const data = JSON.parse(history)
      // 检查是否过期（24小时）
      if (Date.now() - data.timestamp < 24 * 60 * 60 * 1000) {
        return data
      }
    } catch (e) {
      // 忽略解析错误
    }
  }
  return null
}

/**
 * 保存上传进度
 * @param {string} taskId - 任务ID
 * @param {number} uploadedChunks - 已上传分片数
 */
export function saveUploadProgress(taskId, uploadedChunks) {
  localStorage.setItem(`upload_${taskId}`, JSON.stringify({
    uploadedChunks,
    timestamp: Date.now()
  }))
}

/**
 * 清除上传进度
 * @param {string} taskId - 任务ID
 */
export function clearUploadProgress(taskId) {
  localStorage.removeItem(`upload_${taskId}`)
}
