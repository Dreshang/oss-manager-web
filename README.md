# 视频上传平台 - 前端项目

基于 Vue 3 + Vite + Element Plus 的视频上传平台前端项目。

## 功能特性

- **身份认证**：邮箱+密码登录/注册，JWT Token 认证
- **角色权限**：支持管理员(admin)、上传者(uploader)、观看者(viewer)三种角色
- **视频列表**：根据角色显示不同内容，支持播放和删除
- **分片上传**：支持大文件分片上传，断点续传，并发上传，自动重试
- **拖拽上传**：支持拖拽文件到上传区域
- **实时进度**：显示上传进度、速度、分片详情
- **管理后台**：管理员可管理用户角色
- **个人中心**：显示存储使用情况和上传记录

## 技术栈

- Vue 3 (Composition API)
- Vue Router 4
- Vite
- Element Plus
- Axios

## 项目结构

```
platform-web/
├── package.json          # 项目依赖
├── vite.config.js        # Vite 配置
├── index.html            # 入口 HTML
├── README.md             # 项目说明
└── src/
    ├── main.js           # 应用入口
    ├── App.vue           # 根组件
    ├── router/
    │   └── index.js      # 路由配置
    ├── utils/
    │   └── request.js    # Axios 封装
    ├── views/
    │   ├── Login.vue     # 登录页
    │   ├── Register.vue  # 注册页
    │   ├── VideoList.vue # 视频列表页
    │   ├── Upload.vue    # 上传页
    │   ├── Admin.vue     # 管理后台
    │   └── Profile.vue   # 个人中心
    ├── components/
    │   ├── VideoPlayer.vue   # 视频播放器
    │   └── UploadPanel.vue   # 上传面板
    └── assets/           # 静态资源
```

## 安装运行

```bash
# 安装依赖
npm install

# 开发模式运行
npm run dev

# 构建生产版本
npm run build

# 预览生产版本
npm run preview
```

## 后端接口

项目默认连接后端地址：`http://localhost:9527/api`

可在 `vite.config.js` 中修改代理配置。

## 核心功能说明

### 分片上传实现

1. **初始化上传**：POST `/videos/upload/init`
   - 发送文件名、文件大小、分片数量
   - 获取 uploadId

2. **上传分片**：PUT `/videos/upload/:id/chunk`
   - 并发上传（限制并发数为3）
   - 每个分片失败自动重试3次（指数退避）
   - 实时更新进度

3. **完成上传**：POST `/videos/upload/:id/complete`
   - 通知后端合并分片

4. **取消上传**：DELETE `/videos/upload/:id/abort`
   - 中止上传并清理临时文件

### 路由权限

- `/login`, `/register` - 无需登录
- `/videos`, `/profile` - 需要登录
- `/upload` - 需要上传者或管理员权限
- `/admin` - 需要管理员权限

## 浏览器支持

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+
