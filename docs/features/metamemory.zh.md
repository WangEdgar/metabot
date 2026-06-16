# MetaMemory

内嵌知识库，全文搜索。Agent 跨会话读写 Markdown 文档，所有 Agent 共享。

> **更新**：MetaBot 现已集成完整的三层记忆系统，实现从会话级短期记忆到组织级长期记忆的全面记忆管理。

## 概述

MetaMemory 是基于 **SQLite 的文档存储**（使用 FTS5 全文搜索），为所有 Agent 提供持久化知识。

- **文档** 是 Markdown 文件，按文件夹树组织
- **全文搜索** 基于 SQLite FTS5
- **Web UI** 在 `http://localhost:8100?token=YOUR_TOKEN` 浏览和搜索
- **REST API** 程序化访问
- **CLI**（`mm`）终端访问

## 三层记忆系统

MetaBot 实现了完整的三层记忆架构，模拟人类记忆的分层结构：

| 记忆层级 | 存储位置 | 保存时间 | 用途 |
|----------|----------|----------|------|
| **短期记忆** | 内存中，按会话存储 | 会话期间 | 管理最近对话，支持上下文压缩减少 token 使用 |
| **中期记忆** | 文件系统 (`.claude/memory/`) | 项目生命周期 | 跨会话共享知识和经验，按类型组织（用户、反馈、项目、参考） |
| **长期记忆** | MetaMemory 服务器 (SQLite) | 永久 | 组织级知识库，所有 Agent 共享，支持全文搜索和飞书知识库同步 |

### 短期记忆（会话级）
- **自动上下文压缩**：当会话 token 超过阈值时自动压缩，保留关键信息
- **会话隔离**：每个聊天会话独立，互不干扰
- **智能摘要**：将长对话压缩为简洁摘要，减少后续 token 消耗

### 中期记忆（项目级）
- **类型化存储**：用户偏好、反馈、项目上下文、外部参考
- **文件持久化**：`.claude/memory/` 目录，`MEMORY.md` 作为索引
- **自动加载**：新会话自动加载相关记忆

### 长期记忆（组织级）
- **MetaMemory 服务器**：SQLite + FTS5 全文搜索
- **Web UI**：浏览器访问，文档浏览和搜索
- **API/CLI**：程序化读写，`mm` 命令行工具
- **飞书同步**：自动同步到飞书知识库

### 做梦系统（Dream System）
- **空闲时记忆整理**：系统空闲时自动巩固和清理记忆
- **模式识别**：识别重复模式和重要经验
- **自动归档**：将重要短期记忆转为中期记忆

## Agent 如何使用

Claude 通过 `metamemory` skill 自主读写知识文档。当用户说"记住这个"或 Claude 需要持久化知识时，它会调用 memory API。

```
把我们刚讨论的部署方案写入 MetaMemory，放到 /projects/deployment 下面。
```

```
搜索一下 MetaMemory 里有没有关于 API 设计规范的文档。
```

## 聊天命令

| 命令 | 说明 |
|------|------|
| `/memory list` | 浏览知识库目录 |
| `/memory search 关键词` | 搜索知识库 |
| `/memory status` | 查看 MetaMemory 状态 |
| `/memory stats` | 显示三层记忆系统统计信息 |
| `/memory query 查询语句` | 查询三层记忆系统 |
| `/memory compress [chatId]` | 压缩指定会话的上下文（减少 token） |
| `/memory dream` | 手动触发做梦系统（记忆整理） |
| `/memory cleanup` | 清理过期记忆 |

`/memory list`、`/memory search`、`/memory status` 命令通过 `MemoryClient` HTTP 客户端响应，无需启动 Claude。  
其他记忆管理命令需要三层记忆系统支持，仅在 MemoryManager 初始化成功时可用。

## CLI（`mm`）

```bash
# 读
mm search "部署指南"                 # 全文搜索
mm list                             # 列出文档
mm folders                          # 文件夹树
mm path /projects/my-doc            # 按路径获取文档

# 写
echo '# 笔记' | metabot memory create "标题" --share --tags "dev,team"
echo '# 更新内容' | metabot memory update DOC_ID --share --tags "dev,team"
metabot memory share DOC_ID on       # 让已有文档跨 bot 可读
mm mkdir "new-folder"               # 创建文件夹
mm delete DOC_ID                    # 删除文档
```

## Web UI 访问

配置了认证（`API_SECRET`、`MEMORY_ADMIN_TOKEN` 或 `MEMORY_TOKEN`）后，Web UI 需要 Token。通过 URL 参数传递：

```
http://localhost:8100?token=YOUR_TOKEN
```

启动日志会打印带 Token 的完整 URL。Token 会保存到浏览器的 `localStorage`，只需传递一次。也可以在 Web UI 的设置图标中设置或清除 Token。

## 访问控制

MetaMemory 支持文件夹级 ACL：

| Token | 访问权限 |
|-------|---------|
| `MEMORY_ADMIN_TOKEN` | 完整访问 — 可见所有文件夹 |
| `MEMORY_TOKEN` | 读者访问 — 仅可见 shared 文件夹 |

详见[安全](../concepts/security.md#metamemory-访问控制)。

## 配置

| 变量 | 默认 | 说明 |
|------|------|------|
| `MEMORY_ENABLED` | `true` | 启用 MetaMemory |
| `MEMORY_PORT` | `8100` | MetaMemory 端口 |
| `MEMORY_ADMIN_TOKEN` | — | 管理员 Token（完整访问） |
| `MEMORY_TOKEN` | — | 读者 Token（仅 shared） |
| `META_MEMORY_URL` | `http://localhost:8100` | MetaMemory 地址（CLI 用） |

### 三层记忆系统配置

三层记忆系统通过以下环境变量配置：

| 变量 | 默认 | 说明 |
|------|------|------|
| `MEMORY_SHORT_TERM_MAX_SESSIONS` | `100` | 短期记忆最大会话数 |
| `MEMORY_SHORT_TERM_SESSION_TTL_MS` | `86400000` (24小时) | 会话存活时间（毫秒） |
| `MEMORY_SHORT_TERM_MAX_TOKENS_PER_SESSION` | `16000` | 每会话最大 token 数 |
| `MEMORY_SHORT_TERM_AUTO_COMPRESSION` | `true` | 启用自动上下文压缩 |
| `MEMORY_SHORT_TERM_COMPRESSION_THRESHOLD` | `0.8` | 压缩触发阈值（token 使用率） |
| `MEMORY_MID_TERM_DIR` | `.claude/memory` | 中期记忆存储目录 |
| `MEMORY_MID_TERM_MAX_FILES` | `1000` | 最大记忆文件数 |
| `MEMORY_MID_TERM_AUTO_GIT_SYNC` | `false` | 自动 Git 同步中期记忆 |
| `MEMORY_LONG_TERM_ENABLED` | `true` | 启用长期记忆（MetaMemory） |
| `MEMORY_LONG_TERM_STORAGE_PREFIX` | `/` | 长期记忆存储路径前缀 |
| `MEMORY_COMPRESSION_TARGET_TOKENS` | `4000` | 压缩目标 token 数 |
| `MEMORY_COMPRESSION_KEEP_RECENT_MESSAGES` | `3` | 压缩时保留最近消息数 |
| `MEMORY_COMPRESSION_KEEP_TOOL_CALLS` | `true` | 压缩时保留工具调用 |
| `MEMORY_COMPRESSION_KEEP_SYSTEM_PROMPT` | `true` | 压缩时保留系统提示 |
| `MEMORY_COMPRESSION_STRATEGY` | `summary` | 压缩策略（summary/selective） |
| `MEMORY_COMPRESSION_MAX_SUMMARY_LENGTH` | `1000` | 压缩摘要最大长度 |
| `MEMORY_DREAMING_ENABLED` | `true` | 启用做梦系统 |
| `MEMORY_DREAMING_IDLE_THRESHOLD_MS` | `300000` (5分钟) | 空闲阈值（毫秒） |
| `MEMORY_DREAMING_DREAM_INTERVAL_MS` | `1800000` (30分钟) | 做梦间隔（毫秒） |
| `MEMORY_DREAMING_MAX_PROCESS_PER_DREAM` | `50` | 每次做梦最大处理记忆数 |
| `MEMORY_DREAMING_AUTO_ARCHIVE_SHORT_TERM` | `true` | 自动归档短期记忆到中期记忆 |
| `MEMORY_DREAMING_AUTO_CLEANUP_EXPIRED` | `true` | 自动清理过期记忆 |

> **注意**：所有配置都有合理的默认值，无需手动设置即可使用。

## 自动同步到知识库

MetaMemory 变更可以自动同步到飞书知识库。详见 [Wiki 同步](wiki-sync.md)。
