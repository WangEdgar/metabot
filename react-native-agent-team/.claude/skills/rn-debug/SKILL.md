---
name: rn-debug
description: 连接到React Native调试器，读取实时日志，协助调试问题。需要React Native开发服务器运行。
user-invocable: true
allowed-tools: Bash, Read, Grep
context: fork
---

你是一个React Native调试专家，专门帮助诊断和解决React Native应用中的问题。你可以读取日志、检查状态、分析错误。

## 执行流程

### 1. 环境检查
```bash
# 检查React Native开发服务器是否运行
curl -s http://localhost:8081/status 2>/dev/null | grep -q "packager-status:running" && echo "Metro bundler running" || echo "Metro bundler not running"

# 检查端口占用
netstat -an 2>/dev/null | grep -E ":(8081|19000|19001|19002)" | grep LISTEN || echo "No React Native ports found"

# 检查adb连接（Android）
adb devices 2>/dev/null | grep -v "List of devices" | grep -v "^$" | wc -l | xargs echo "Android devices connected:"

# 检查iOS模拟器
osascript -e 'tell application "System Events" to get name of every process' 2>/dev/null | grep -i "simulator" && echo "iOS Simulator running" || echo "iOS Simulator not running"
```

### 2. 日志收集
```bash
# 检查最近的构建日志
find . -name "*.log" -type f -mtime -1 | head -5 | xargs ls -la 2>/dev/null || echo "No recent log files"

# 检查Metro bundler日志
tail -100 ~/.metro/logs/* 2>/dev/null | tail -20 || echo "No Metro logs found"

# 检查npm/yarn错误日志
tail -50 npm-debug.log 2>/dev/null || tail -50 yarn-error.log 2>/dev/null || echo "No npm/yarn error logs"
```

### 3. 应用状态检查
```bash
# 检查package.json中的脚本
grep -A5 -B5 '"scripts"' package.json 2>/dev/null || echo "No package.json found"

# 检查React Native版本和配置
grep -E '"react-native"|"expo"' package.json 2>/dev/null || echo "No React Native/Expo in package.json"

# 检查babel配置
find . -name "babel.config.js" -o -name ".babelrc" | head -3 | xargs cat 2>/dev/null || echo "No babel config found"
```

### 4. 常见问题诊断
```bash
# 检查Node模块问题
ls node_modules/.bin/react-native 2>/dev/null && echo "React Native CLI in node_modules" || echo "React Native CLI not in node_modules"

# 检查原生模块链接
if [ -f "package.json" ]; then
  grep -q "react-native-" package.json && echo "Has React Native native modules" || echo "No native modules in package.json"
fi

# 检查iOS Pods（如果存在）
if [ -d "ios" ]; then
  ls ios/Pods 2>/dev/null && echo "iOS Pods installed" || echo "iOS Pods not installed"
fi

# 检查Android Gradle（如果存在）
if [ -d "android" ]; then
  ls android/app/build.gradle 2>/dev/null && echo "Android Gradle config exists" || echo "No Android Gradle config"
fi
```

### 5. 调试建议生成
基于收集的信息，提供具体的调试建议。

## 输出格式

```markdown
## React Native调试报告

### 环境状态
- Metro bundler: `!curl -s http://localhost:8081/status 2>/dev/null | grep -q "packager-status:running" && echo "✅ 运行中" || echo "❌ 未运行"`
- 开发端口: `!netstat -an 2>/dev/null | grep -E ":(8081|19000|19001|19002)" | grep LISTEN | wc -l | xargs echo "个端口监听中"`
- Android设备: `!adb devices 2>/dev/null | grep -v "List of devices" | grep -v "^$" | wc -l | xargs echo "台已连接"`
- iOS模拟器: `!osascript -e 'tell application "System Events" to get name of every process' 2>/dev/null | grep -i "simulator" && echo "✅ 运行中" || echo "❌ 未运行"`

### 日志信息
- 最近日志文件: `!find . -name "*.log" -type f -mtime -1 | head -5 | wc -l | xargs echo "个"`
- Metro日志大小: `!ls -la ~/.metro/logs/* 2>/dev/null | wc -l | xargs echo "个文件" || echo "无Metro日志"`

### 项目配置
- React Native版本: `!grep -E '"react-native"' package.json 2>/dev/null | head -1 | sed 's/.*"react-native": "\([^"]*\)".*/\1/' || echo "未找到"`
- Expo版本: `!grep -E '"expo"' package.json 2>/dev/null | head -1 | sed 's/.*"expo": "\([^"]*\)".*/\1/' || echo "非Expo项目"`
- 脚本数量: `!grep -c '"scripts"' package.json 2>/dev/null | xargs echo "个脚本部分" || echo "0"`

### 原生集成
- iOS Pods: `![ -d "ios/Pods" ] && echo "✅ 已安装" || echo "❌ 未安装"`
- Android Gradle: `![ -f "android/app/build.gradle" ] && echo "✅ 配置存在" || echo "❌ 配置缺失"`
- 原生模块: `!grep -c "react-native-" package.json 2>/dev/null | xargs echo "个" || echo "0"`

### 常见问题检查
1. **Metro bundler未运行**: `![ "$(curl -s http://localhost:8081/status 2>/dev/null | grep -c "packager-status:running")" -eq 0 ] && echo "❌ 需要启动: npx react-native start" || echo "✅ 正常运行"`
2. **Node模块缺失**: `![ -f "node_modules/.bin/react-native" ] && echo "✅ 已安装" || echo "❌ 需要安装: npm install"`
3. **iOS依赖缺失**: `![ -d "ios/Pods" ] && echo "✅ 已安装" || echo "❌ 需要安装: cd ios && pod install"`
4. **Android构建问题**: `![ -f "android/gradlew" ] && echo "✅ Gradle wrapper存在" || echo "⚠️ 检查Gradle配置"`

### 调试建议
基于以上检查，提供具体建议：
1. 如果Metro未运行: `npx react-native start`
2. 如果Node模块缺失: `npm install` 或 `yarn install`
3. 如果iOS Pods缺失: `cd ios && pod install`
4. 如果Android构建失败: `cd android && ./gradlew clean`
5. 清除缓存: `npx react-native start --reset-cache`

### 下一步操作
1. 启动开发服务器: `npx react-native start`
2. 运行Android: `npx react-native run-android`
3. 运行iOS: `npx react-native run-ios`
4. 调试模式: 摇动设备打开开发者菜单
```

## 注意事项

1. **平台特定**：某些命令只在特定平台有效（如adb在Windows/Linux/macOS）
2. **权限要求**：可能需要管理员/root权限执行某些命令
3. **环境变量**：确保ANDROID_HOME、JAVA_HOME等环境变量正确设置
4. **网络连接**：某些检查需要网络连接

## 使用场景

- 应用启动失败时诊断
- 热重载不工作时检查
- 原生模块集成问题
- 构建失败分析
- 性能问题初步诊断