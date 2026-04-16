import { defineStore } from 'pinia'
import { getVideoList, getVideoDetail, deleteVideo } from '@/api/video'

export const useVideoStore = defineStore('video', {
  state: () => ({
    videos: [],
    currentVideo: null,
    total: 0,
    pages: 0,
    currentPage: 1,
    pageSize: 10,
    loading: false,
    // 上传队列
    uploadQueue: [],
    // 上传历史（用于断点续传）
    uploadHistory: JSON.parse(localStorage.getItem('uploadHistory') || '{}')
  }),

  actions: {
    // 获取视频列表
    async fetchVideos(page = 1, size = 10, params = {}) {
      this.loading = true
      try {
        const res = await getVideoList(page, size, params)
        if (res.code === 200) {
          this.videos = res.data.records || []
          this.total = res.data.total || 0
          this.pages = res.data.pages || 0
          this.currentPage = page
          this.pageSize = size
        }
        return res
      } finally {
        this.loading = false
      }
    },

    // 获取视频详情
    async fetchVideoDetail(id) {
      this.loading = true
      try {
        const res = await getVideoDetail(id)
        if (res.code === 200) {
          this.currentVideo = res.data
        }
        return res
      } finally {
        this.loading = false
      }
    },

    // 删除视频
    async removeVideo(id) {
      const res = await deleteVideo(id)
      if (res.code === 200) {
        this.videos = this.videos.filter(v => v.id !== id)
        this.total--
      }
      return res
    },

    // 添加上传任务到队列
    addUploadTask(task) {
      this.uploadQueue.push(task)
    },

    // 移除上传任务
    removeUploadTask(taskId) {
      const index = this.uploadQueue.findIndex(t => t.taskId === taskId)
      if (index > -1) {
        this.uploadQueue.splice(index, 1)
      }
    },

    // 保存上传历史（断点续传用）
    saveUploadHistory(taskId, uploadedChunks) {
      this.uploadHistory[taskId] = {
        uploadedChunks,
        timestamp: Date.now()
      }
      localStorage.setItem('uploadHistory', JSON.stringify(this.uploadHistory))
    },

    // 获取上传历史
    getUploadHistory(taskId) {
      return this.uploadHistory[taskId] || null
    },

    // 清除上传历史
    clearUploadHistory(taskId) {
      delete this.uploadHistory[taskId]
      localStorage.setItem('uploadHistory', JSON.stringify(this.uploadHistory))
    }
  }
})
