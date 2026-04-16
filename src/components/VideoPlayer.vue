<template>
  <div class="video-player">
    <video
      ref="videoRef"
      class="video-element"
      controls
      preload="metadata"
      @error="handleError"
    >
      <source :src="videoUrl" type="video/mp4" />
      您的浏览器不支持视频播放
    </video>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  videoUrl: {
    type: String,
    required: true
  }
})

const videoRef = ref(null)

// 处理视频加载错误
const handleError = () => {
  ElMessage.error('视频加载失败，请稍后重试')
}

// 组件挂载时自动播放
onMounted(() => {
  if (videoRef.value) {
    videoRef.value.play().catch(() => {
      // 自动播放被阻止，用户需要手动点击播放
    })
  }
})

// 组件卸载时停止播放
onUnmounted(() => {
  if (videoRef.value) {
    videoRef.value.pause()
    videoRef.value.src = ''
  }
})
</script>

<style scoped>
.video-player {
  width: 100%;
  background-color: #000;
  border-radius: 8px;
  overflow: hidden;
}

.video-element {
  width: 100%;
  max-height: 500px;
  display: block;
}
</style>
