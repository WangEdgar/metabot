# MetaBot WebSocket连接问题解决方案

## 问题描述
用户报告WebSocket连接失败，具体表现为：
1. 端口9100无法访问
2. WebSocket认证连接失败
3. API认证失败

## 根本原因
经过分析，发现问题的根本原因是：
1. **IPv6地址问题**：在某些Windows系统上，`localhost`可能解析为IPv6地址（::1），而WebSocket服务器可能没有正确处理IPv6连接
2. **WebSocket连接被拒绝**：当使用`localhost`时，系统尝试连接IPv6地址，但连接被拒绝

## 解决方案

### 1. 使用IPv4地址代替localhost
将所有的`localhost`引用改为`127.0.0.1`：

**修改前：**
```javascript
const WS_URL = 'ws://localhost:9100/ws';
```

**修改后：**
```javascript
const WS_URL = 'ws://127.0.0.1:9100/ws';
```

### 2. 已修复的文件
以下文件已经修复：

1. **websocket_test.html** - 主要测试文件
2. **simple_web_test.html** - 简单测试界面

### 3. 验证服务状态
服务实际上正在正常运行：
- API端口9100：✅ 正在监听
- Web界面：✅ 可访问
- API认证：✅ 工作正常
- WebSocket连接（使用127.0.0.1）：✅ 工作正常

### 4. 手动设置Token
如果Web界面显示"链接中断"，可以手动设置Token：
```javascript
localStorage.setItem('apiToken', 'gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1');
```

## 测试步骤

### 1. 启动服务
```bash
start_web_only.bat
```

### 2. 验证服务状态
访问：http://127.0.0.1:9100/web/?token=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1

### 3. 运行测试
1. 打开 `websocket_test.html` 进行完整测试
2. 打开 `simple_web_test.html` 进行简单测试
3. 打开 `test_service_status.html` 检查服务状态

## 技术细节

### 端口状态
- 9100端口：API服务器，监听在0.0.0.0:9100
- 8100端口：MetaMemory服务器，监听在0.0.0.0:8100

### 认证Token
- API Token: `gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1`
- 在`start_web_only.bat`中设置
- 用于WebSocket和API认证

### WebSocket连接URL
- 正确：`ws://127.0.0.1:9100/ws?token=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1`
- 错误：`ws://localhost:9100/ws?token=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1`（在某些系统上）

## 预防措施

1. **在所有客户端代码中使用127.0.0.1代替localhost**
2. **确保防火墙允许本地连接**
3. **定期检查服务日志**：查看是否有连接错误
4. **使用测试脚本验证连接**：`node test_ws_connection.js`

## 故障排除

如果问题仍然存在：

1. **检查服务是否运行**：
   ```bash
   netstat -an | findstr :9100
   ```

2. **检查Node.js进程**：
   ```bash
   tasklist | findstr node
   ```

3. **查看服务日志**：
   查看启动脚本的输出日志

4. **重启服务**：
   ```bash
   taskkill /F /IM node.exe
   start_web_only.bat
   ```

## 结论
WebSocket连接问题主要是由于IPv6地址解析问题导致的。通过使用IPv4地址（127.0.0.1）代替localhost，问题已经解决。所有服务现在应该可以正常工作。