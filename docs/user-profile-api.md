# 用户个人资料API文档

本文档描述了MetaBot中新增的用户个人资料API端点，用于支持React Native应用的用户个人资料管理功能。

## 概述

用户个人资料API提供了以下功能：
1. 更新用户个人资料（姓名、邮箱）
2. 上传用户头像
3. 修改用户密码
4. 获取包含头像URL的用户信息

所有API端点都需要JWT认证，并且用户只能操作自己的资料。

## API端点

### 1. 更新个人资料

**端点**: `PUT /users/:id`

**认证**: Bearer Token

**请求体**:
```json
{
  "name": "新姓名",      // 可选，至少2个字符
  "email": "new@email.com" // 可选，有效的邮箱格式
}
```

**要求**: 至少提供`name`或`email`中的一个字段。

**响应** (200 OK):
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "new@email.com",
    "name": "新姓名",
    "avatarUrl": "/uploads/avatars/user-1-1234567890.png",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-02T00:00:00.000Z"
  },
  "timestamp": "2024-01-02T00:00:00.000Z"
}
```

**错误响应**:
- `400 Bad Request`: 请求数据无效
- `401 Unauthorized`: 未提供有效的认证令牌
- `403 Forbidden`: 尝试更新其他用户的资料
- `422 Validation Error`: 验证失败（如邮箱格式错误）

### 2. 上传头像

**端点**: `POST /users/:id/avatar`

**认证**: Bearer Token

**请求体**:
```json
{
  "avatar": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
}
```

**要求**:
- 图片必须是base64编码的data URL
- 支持的格式: JPEG, PNG, GIF, WebP
- 最大大小: 5MB（可通过`MAX_AVATAR_SIZE`环境变量配置）

**响应** (200 OK):
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "用户名",
    "avatarUrl": "/uploads/avatars/user-1-1234567890.png",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-02T00:00:00.000Z"
  },
  "timestamp": "2024-01-02T00:00:00.000Z"
}
```

**错误响应**:
- `400 Bad Request`: 无效的图片数据或格式
- `401 Unauthorized`: 未提供有效的认证令牌
- `403 Forbidden`: 尝试上传其他用户的头像
- `422 Validation Error`: 验证失败

### 3. 修改密码

**端点**: `POST /users/:id/change-password`

**认证**: Bearer Token

**请求体**:
```json
{
  "currentPassword": "旧密码",
  "newPassword": "新密码"  // 至少6个字符
}
```

**响应** (200 OK):
```json
{
  "success": true,
  "data": {
    "message": "Password changed successfully"
  },
  "timestamp": "2024-01-02T00:00:00.000Z"
}
```

**错误响应**:
- `400 Bad Request`: 当前密码错误或新密码无效
- `401 Unauthorized`: 未提供有效的认证令牌
- `403 Forbidden`: 尝试修改其他用户的密码

### 4. 获取当前用户信息（已更新）

**端点**: `GET /auth/me` 或 `GET /users/me`

**认证**: Bearer Token

**响应** (200 OK):
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "用户名",
    "avatarUrl": "/uploads/avatars/user-1-1234567890.png", // 新增字段
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-02T00:00:00.000Z" // 新增字段
  },
  "timestamp": "2024-01-02T00:00:00.000Z"
}
```

## 头像文件服务

上传的头像文件可以通过以下URL访问：
```
http://localhost:9100/uploads/avatars/user-{id}-{timestamp}.{ext}
```

例如：
```
http://localhost:9100/uploads/avatars/user-1-1234567890.png
```

头像文件设置了1天的缓存时间（`Cache-Control: public, max-age=86400`）。

## 数据库变更

`users`表新增了`avatar_url`字段：
```sql
ALTER TABLE users ADD COLUMN avatar_url TEXT;
```

如果数据库已存在，系统会自动执行迁移。

## 环境变量配置

在`.env`文件中添加以下配置：

```env
# 文件上传配置
UPLOADS_DIR=./uploads                    # 上传文件基础目录（可选）
MAX_AVATAR_SIZE=5242880                  # 最大头像文件大小（字节，默认5MB）
```

## 前端集成示例

### React Native示例

```typescript
// 更新个人资料
const updateProfile = async (userId: number, name: string, email: string) => {
  const response = await fetch(`http://localhost:9100/users/${userId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    },
    body: JSON.stringify({ name, email })
  });

  return await response.json();
};

// 上传头像
const uploadAvatar = async (userId: number, base64Image: string) => {
  const response = await fetch(`http://localhost:9100/users/${userId}/avatar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    },
    body: JSON.stringify({ avatar: base64Image })
  });

  return await response.json();
};

// 修改密码
const changePassword = async (userId: number, currentPassword: string, newPassword: string) => {
  const response = await fetch(`http://localhost:9100/users/${userId}/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    },
    body: JSON.stringify({ currentPassword, newPassword })
  });

  return await response.json();
};
```

### 获取用户头像URL

```typescript
// 获取完整的头像URL
const getAvatarUrl = (avatarUrl: string | undefined) => {
  if (!avatarUrl) return null;
  return `http://localhost:9100${avatarUrl}`;
};

// 在Image组件中使用
<Image
  source={{ uri: getAvatarUrl(user.avatarUrl) || 'default-avatar-url' }}
  style={styles.avatar}
/>
```

## 测试

运行以下命令测试用户个人资料API：

```bash
# 运行测试
npm run test:user-profile

# 或者直接运行测试脚本
node scripts/test-user-profile-api.js
```

测试脚本会验证所有API端点的功能，包括：
1. 用户注册和登录
2. 更新个人资料
3. 上传头像
4. 修改密码
5. 错误情况处理

## 注意事项

1. **安全性**: 所有API都验证用户只能操作自己的资料
2. **文件存储**: 头像文件存储在本地文件系统，生产环境建议使用云存储
3. **文件清理**: 上传新头像时会自动删除旧的头像文件
4. **输入验证**: 所有输入都经过严格的验证（邮箱格式、密码强度、图片格式等）
5. **CORS**: 确保前端应用的域名在`CORS_ORIGIN`环境变量中配置

## 故障排除

### 头像上传失败
1. 检查图片格式是否为支持的格式（JPEG、PNG、GIF、WebP）
2. 检查图片大小是否超过限制（默认5MB）
3. 确保base64数据格式正确（以`data:image/...;base64,`开头）

### 权限错误
1. 确保使用正确的用户ID
2. 验证JWT令牌是否有效且未过期
3. 检查请求头中的Authorization格式：`Bearer {token}`

### 文件访问问题
1. 确保`uploads/avatars`目录存在且有写入权限
2. 检查静态文件服务是否正确配置
3. 验证头像URL是否可以公开访问