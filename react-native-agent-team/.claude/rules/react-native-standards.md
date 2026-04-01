# React Native 编码标准

## 命名约定

### 文件命名
- 组件文件：`PascalCase.tsx`（如 `UserProfile.tsx`）
- 工具函数：`camelCase.ts`（如 `formatDate.ts`）
- 类型定义：`PascalCase.ts`（如 `UserTypes.ts`）
- 测试文件：与源文件同名加 `.test`（如 `UserProfile.test.tsx`）

### 组件命名
- 组件：`PascalCase`（如 `UserProfile`）
- Props接口：`ComponentNameProps`（如 `UserProfileProps`）
- 自定义Hook：`useCamelCase`（如 `useAuth`）
- 常量：`UPPER_SNAKE_CASE`（如 `API_BASE_URL`）

### 变量和函数
- 变量：`camelCase`（如 `userName`）
- 函数：`camelCase`（如 `fetchUserData`）
- 布尔变量：`is`/`has`/`should` 前缀（如 `isLoading`）
- 事件处理：`handle` 前缀（如 `handlePress`）

## 代码组织

### 组件结构
```typescript
// 1. 导入
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

// 2. 类型定义
interface ComponentProps {
  // props定义
}

// 3. 组件定义
export const Component: React.FC<ComponentProps> = (props) => {
  // 4. Hooks
  // 5. 逻辑
  // 6. 渲染
  return (
    <View style={styles.container}>
      <Text>内容</Text>
    </View>
  );
};

// 7. 样式
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

// 8. 导出
export default Component;
```

### 文件导入顺序
1. React和React Native核心
2. 第三方库
3. 项目组件
4. 工具函数
5. 类型定义
6. 样式/常量

### 目录结构
```
src/
├── components/          # 可复用UI组件
│   ├── common/         # 通用组件（Button, Input等）
│   ├── layout/         # 布局组件
│   └── feature/        # 功能特定组件
├── screens/            # 页面组件
├── navigation/         # 路由配置
├── services/           # API服务
├── hooks/              # 自定义Hooks
├── utils/              # 工具函数
├── types/              # TypeScript类型
├── constants/          # 常量
├── assets/             # 静态资源
└── styles/             # 全局样式
```

## TypeScript规范

### 类型定义
- 优先使用`type`而非`interface`，除非需要扩展
- 避免使用`any`，使用`unknown`或具体类型
- 使用泛型提高代码复用性
- 为API响应定义明确类型

### Props类型
```typescript
// 推荐
type UserProfileProps = {
  user: User;
  onEdit?: () => void;
  isLoading?: boolean;
};

// 避免
interface UserProfileProps {
  user: User;
  onEdit?: () => void;
  isLoading?: boolean;
}
```

### 可选和必需属性
- 明确标记可选属性：`property?: type`
- 必需属性不要加`?`
- 使用`Required<T>`或`Partial<T>`工具类型

## React Native最佳实践

### 组件设计
1. **单一职责**：每个组件只做一件事
2. **可组合性**：通过props配置，支持children
3. **可测试性**：易于单元测试和集成测试
4. **可访问性**：默认支持屏幕阅读器和键盘导航

### 性能优化
1. **避免内联样式**：使用StyleSheet.create
2. **列表优化**：使用FlatList，提供keyExtractor
3. **图片优化**：指定尺寸，使用适当格式
4. **内存管理**：清理订阅、定时器、事件监听器

### 状态管理
1. **本地状态**：useState
2. **复杂状态**：useReducer
3. **跨组件状态**：Context API
4. **全局状态**：Redux/Zustand

## 错误处理

### 异步操作
```typescript
try {
  const data = await fetchData();
  // 处理成功
} catch (error) {
  // 统一错误处理
  console.error('Fetch failed:', error);
  // 用户友好提示
  showErrorToast('加载失败，请重试');
}
```

### 组件错误边界
```typescript
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // 记录错误到监控系统
    logError(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <FallbackComponent />;
    }
    return this.props.children;
  }
}
```

## 测试要求

### 测试层级
1. **单元测试**：工具函数、自定义Hooks
2. **组件测试**：UI组件、用户交互
3. **集成测试**：多个组件协作
4. **E2E测试**：关键用户流程

### 测试覆盖率目标
- 语句覆盖率：≥80%
- 分支覆盖率：≥70%
- 函数覆盖率：≥80%
- 行覆盖率：≥80%

### 测试文件结构
```typescript
// UserProfile.test.tsx
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { UserProfile } from './UserProfile';

describe('UserProfile', () => {
  const mockUser = { name: '张三', email: 'zhangsan@example.com' };

  it('显示用户名称', () => {
    render(<UserProfile user={mockUser} />);
    expect(screen.getByText('张三')).toBeTruthy();
  });

  it('点击编辑按钮触发回调', () => {
    const onEdit = jest.fn();
    render(<UserProfile user={mockUser} onEdit={onEdit} />);

    fireEvent.press(screen.getByText('编辑'));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});
```

## 可访问性标准

### 基本要求
1. **accessible**：为交互元素设置`accessible={true}`
2. **accessibilityLabel**：提供有意义的标签
3. **accessibilityHint**：复杂操作提供提示
4. **accessibilityRole**：指定元素角色

### 触摸目标
- 最小尺寸：44x44像素
- 足够间距：避免误触
- 视觉反馈：按下状态变化

### 颜色对比度
- 文本与背景：≥4.5:1
- 大文本（≥18pt）：≥3:1
- 交互元素：≥3:1

## 代码审查清单

### 必须检查项
- [ ] TypeScript类型安全
- [ ] 组件性能优化
- [ ] 错误处理完善
- [ ] 测试覆盖足够
- [ ] 可访问性支持

### 建议检查项
- [ ] 代码重复提取
- [ ] 依赖更新检查
- [ ] 包大小影响
- [ ] 文档注释完整

## 版本控制

### 提交消息格式
```
类型(范围): 描述

详细说明（可选）

关联Issue: #123
```

### 类型
- `feat`: 新功能
- `fix`: bug修复
- `docs`: 文档更新
- `style`: 代码格式
- `refactor`: 代码重构
- `test`: 测试相关
- `chore`: 构建过程或辅助工具

### 分支命名
- 功能分支：`feature/描述`
- Bug修复：`fix/描述`
- 发布分支：`release/版本号`
- 热修复：`hotfix/描述`