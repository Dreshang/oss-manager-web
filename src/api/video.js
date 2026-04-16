import request from './request'

// 获取视频列表
export function getVideoList(page = 1, size = 10, params = {}) {
  return request.get('/videos', {
    params: { page, size, ...params }
  })
}

// 获取视频详情
export function getVideoDetail(id) {
  return request.get(`/videos/${id}`)
}

// 删除视频
export function deleteVideo(id) {
  return request.delete(`/videos/${id}`)
}

// 初始化上传
export function initUpload(data) {
  return request.post('/videos/upload/init', data)
}

// 上传分片
export function uploadChunk(id, formData) {
  return request.put(`/videos/upload/${id}/chunk`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

// 完成上传
export function completeUpload(id) {
  return request.post(`/videos/upload/${id}/complete`)
}

// 取消上传
export function abortUpload(id) {
  return request.delete(`/videos/upload/${id}/abort`)
}
