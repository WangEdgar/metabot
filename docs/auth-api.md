# 用户认证API文档

本文档描述了MetaBot的用户认证API系统，专为React Native应用设计。

## 概述

认证API提供了完整的JWT认证流程，包括：
- 用户注册和登录
- JWT访问令牌和刷新令牌
- 令牌刷新机制
- 用户信息管理
- 密码修改功能

## API端点

### 1. 用户注册
**POST** `/auth/register`

注册新用户并自动登录。

**请求体：**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**响应：**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe",
      "created_at": "2024-01-01T00:00:00.000Z"
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "refresh_token": "a1b2c3d4e5f6..."
    }
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 2. 用户登录
**POST** `/auth/login`

用户登录获取访问令牌和刷新令牌。

**请求体：**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "rememberMe": true
}
```

**响应：**
```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "a1b2c3d4e5f6...",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe"
    }
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 3. 刷新访问令牌
**POST** `/auth/refresh`

使用刷新令牌获取新的访问令牌和刷新令牌。

**请求体：**
```json
{
  "refresh_token": "a1b2c3d4e5f6..."
}
```

或使用Authorization头：
```
Authorization: Refresh a1b2c3d4e5f6...
```

**响应：**
```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "f6e5d4c3b2a1..."
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 4. 用户登出
**POST** `/auth/logout`

使刷新令牌失效。

**请求体：**
```json
{
  "refresh_token": "a1b2c3d4e5f6..."
}
```

**响应：**
```json
{
  "success": true,
  "data": {
    "message": "Logged out successfully"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 5. 获取当前用户信息
**GET** `/auth/me` 或 **GET** `/users/me`

获取当前认证用户的信息。

**请求头：**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**响应：**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "created_at": "2024-01-01T00:00:00.000Z"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 6. 修改密码
**POST** `/auth/change-password`

修改当前用户的密码。

**请求头：**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**请求体：**
```json
{
  "currentPassword": "oldpassword123",
  "newPassword": "newpassword456"
}
```

**响应：**
```json
{
  "success": true,
  "data": {
    "message": "Password changed successfully"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 7. 登出所有设备
**POST** `/auth/logout-all`

使当前用户的所有刷新令牌失效。

**请求头：**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**响应：**
```json
{
  "success": true,
  "data": {
    "message": "Logged out from all devices"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 错误响应

所有API端点都使用标准化的错误响应格式：

### 400 Bad Request
```json
{
  "error": "Bad Request",
  "message": "Invalid JSON body",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 401 Unauthorized
```json
{
  "error": "Unauthorized",
  "message": "Authentication required",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 403 Forbidden
```json
{
  "error": "Forbidden",
  "message": "Access denied",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 422 Validation Error
```json
{
  "error": "Validation Error",
  "messages": [
    "Email must be a valid email address",
    "Password must be at least 6 characters"
  ],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal Server Error",
  "message": "Something went wrong",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 环境配置

在`.env`文件中添加以下配置：

```env
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=15m

# Refresh Token Configuration
REFRESH_TOKEN_EXPIRES_IN=7d

# Password Hashing Configuration
BCRYPT_ROUNDS=10

# CORS Configuration (for React Native development)
CORS_ORIGIN=http://localhost:3000,http://localhost:8081
```

## 数据库结构

认证系统使用SQLite数据库，自动创建以下表：

### users 表
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### refresh_tokens 表
```sql
CREATE TABLE refresh_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token TEXT UNIQUE NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

## 安全特性

1. **密码加密**：使用bcrypt进行密码哈希存储
2. **JWT签名**：使用HS256算法进行令牌签名
3. **刷新令牌轮换**：每次刷新都会生成新的刷新令牌
4. **令牌过期**：访问令牌和刷新令牌都有过期时间
5. **输入验证**：使用Zod进行严格的输入验证
6. **SQL注入防护**：使用参数化查询

## React Native集成示例

### 安装依赖
```bash
npm install axios @react-native-async-storage/async-storage
```

### 认证服务示例
```javascript
// authService.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://your-server:9100';

class AuthService {
  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // 添加请求拦截器，自动添加token
    this.api.interceptors.request.use(async (config) => {
      const token = await AsyncStorage.getItem('access_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // 添加响应拦截器，处理token刷新
    this.api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            const refreshToken = await AsyncStorage.getItem('refresh_token');
            const response = await this.refreshToken(refreshToken);

            // 保存新的tokens
            await AsyncStorage.setItem('access_token', response.data.access_token);
            await AsyncStorage.setItem('refresh_token', response.data.refresh_token);

            // 重试原始请求
            originalRequest.headers.Authorization = `Bearer ${response.data.access_token}`;
            return this.api(originalRequest);
          } catch (refreshError) {
            // 刷新失败，清除tokens并重定向到登录页
            await AsyncStorage.multiRemove(['access_token', 'refresh_token', 'user']);
            // 这里可以触发登录重定向
            return Promise.reject(refreshError);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  async login(email, password, rememberMe = false) {
    const response = await this.api.post('/auth/login', {
      email,
      password,
      rememberMe,
    });

    // 保存tokens和用户信息
    await AsyncStorage.setItem('access_token', response.data.data.access_token);
    await AsyncStorage.setItem('refresh_token', response.data.data.refresh_token);
    await AsyncStorage.setItem('user', JSON.stringify(response.data.data.user));

    return response.data;
  }

  async register(email, password, name) {
    const response = await this.api.post('/auth/register', {
      email,
      password,
      name,
    });

    // 保存tokens和用户信息
    await AsyncStorage.setItem('access_token', response.data.data.tokens.access_token);
    await AsyncStorage.setItem('refresh_token', response.data.data.tokens.refresh_token);
    await AsyncStorage.setItem('user', JSON.stringify(response.data.data.user));

    return response.data;
  }

  async refreshToken(refreshToken) {
    return this.api.post('/auth/refresh', { refresh_token: refreshToken });
  }

  async logout() {
    const refreshToken = await AsyncStorage.getItem('refresh_token');
    if (refreshToken) {
      await this.api.post('/auth/logout', { refresh_token: refreshToken });
    }

    // 清除本地存储
    await AsyncStorage.multiRemove(['access_token', 'refresh_token', 'user']);
  }

  async getCurrentUser() {
    const response = await this.api.get('/auth/me');
    return response.data;
  }

  async changePassword(currentPassword, newPassword) {
    return this.api.post('/auth/change-password', {
      currentPassword,
      newPassword,
    });
  }

  async logoutAll() {
    await this.api.post('/auth/logout-all');
    await AsyncStorage.multiRemove(['access_token', 'refresh_token', 'user']);
  }

  async isAuthenticated() {
    const token = await AsyncStorage.getItem('access_token');
    return !!token;
  }

  async getUserInfo() {
    const userJson = await AsyncStorage.getItem('user');
    return userJson ? JSON.parse(userJson) : null;
  }
}

export default new AuthService();
```

### 使用示例
```javascript
// 登录示例
import authService from './authService';

const handleLogin = async () => {
  try {
    const result = await authService.login('user@example.com', 'password123', true);
    console.log('登录成功:', result);
    // 跳转到主页
  } catch (error) {
    console.error('登录失败:', error.response?.data || error.message);
  }
};

// 获取用户信息示例
const loadUserProfile = async () => {
  try {
    const user = await authService.getCurrentUser();
    console.log('用户信息:', user);
  } catch (error) {
    console.error('获取用户信息失败:', error);
  }
};
```

## 注意事项

1. **生产环境安全**：
   - 务必修改`JWT_SECRET`为强随机字符串
   - 使用HTTPS部署
   - 定期轮换JWT密钥

2. **令牌管理**：
   - 访问令牌有效期短（默认15分钟）
   - 刷新令牌有效期长（默认7天）
   - 刷新令牌存储在安全的HTTP-only cookie中（Web）或安全存储中（移动端）

3. **CORS配置**：
   - 根据React Native应用的URL配置`CORS_ORIGIN`
   - 生产环境应限制为特定的域名

4. **数据库备份**：
   - 定期备份`data/auth.db`文件
   - 考虑在生产环境使用PostgreSQL

## 故障排除

### 1. 数据库文件未创建
确保应用有写入`data/`目录的权限。

### 2. JWT验证失败
检查`JWT_SECRET`环境变量是否设置正确。

### 3. CORS错误
检查`CORS_ORIGIN`配置是否包含React Native应用的URL。

### 4. 密码验证失败
确保使用bcrypt进行密码哈希，而不是明文存储。

## 扩展功能

如需扩展认证系统，可以考虑：

1. **邮箱验证**：添加邮箱验证流程
2. **密码重置**：添加忘记密码功能
3. **社交登录**：集成Google、GitHub等OAuth2登录
4. **双因素认证**：添加2FA支持
5. **角色和权限**：添加RBAC权限系统