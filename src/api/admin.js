import request from './request'

// 获取用户列表
export function getUserList(page = 1, size = 10) {
  return request.get('/admin/users', {
    params: { page, size }
  })
}

// 修改用户角色
export function updateUserRole(id, role) {
  return request.patch(`/admin/users/${id}/role`, { role })
}
