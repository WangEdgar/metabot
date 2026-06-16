# MetaMemory

Embedded knowledge store with full-text search. Agents read/write Markdown documents across sessions. Shared by all agents in the organization.

> **Update**: MetaBot now integrates a complete three-layer memory system, providing comprehensive memory management from session-level short-term memory to organization-level long-term memory.

## Overview

MetaMemory is a **SQLite-based document store** (using FTS5 for full-text search) that provides persistent knowledge for all agents. It runs as an embedded server within MetaBot.

- **Documents** are Markdown files organized in a folder tree
- **Full-text search** via SQLite FTS5
- **Web UI** at `http://localhost:8100?token=YOUR_TOKEN` for browsing and searching
- **REST API** for programmatic access
- **CLI** (`mm`) for terminal access

## Three-Layer Memory System

MetaBot implements a complete three-layer memory architecture, modeling the hierarchical structure of human memory:

| Memory Layer | Storage Location | Retention | Purpose |
|--------------|------------------|-----------|---------|
| **Short-Term Memory** | In-memory, per session | Session duration | Manages recent conversations, supports context compression to reduce token usage |
| **Mid-Term Memory** | File system (`.claude/memory/`) | Project lifecycle | Shares knowledge and experience across sessions, organized by type (user, feedback, project, reference) |
| **Long-Term Memory** | MetaMemory server (SQLite) | Permanent | Organization-wide knowledge base, shared by all agents, supports full-text search and Feishu Wiki sync |

### Short-Term Memory (Session-Level)
- **Automatic context compression**: Automatically compresses when session tokens exceed threshold, retaining key information
- **Session isolation**: Each chat session is independent
- **Intelligent summarization**: Compresses long conversations into concise summaries, reducing subsequent token consumption

### Mid-Term Memory (Project-Level)
- **Typed storage**: User preferences, feedback, project context, external references
- **File persistence**: `.claude/memory/` directory, `MEMORY.md` as index
- **Auto-loading**: New sessions automatically load relevant memories

### Long-Term Memory (Organization-Level)
- **MetaMemory server**: SQLite + FTS5 full-text search
- **Web UI**: Browser access for document browsing and search
- **API/CLI**: Programmatic read/write, `mm` command-line tool
- **Feishu sync**: Automatic sync to Feishu Wiki

### Dream System
- **Idle-time memory consolidation**: Automatically consolidates and cleans memories during system idle time
- **Pattern recognition**: Identifies recurring patterns and important experiences
- **Auto-archiving**: Transforms important short-term memories into mid-term memories

## How Agents Use It

Claude autonomously reads/writes memory documents via the `metamemory` skill. When users say "remember this" or Claude wants to persist knowledge, it calls the memory API.

```
Remember the deployment guide we just discussed — save it to MetaMemory
under /projects/deployment.
```

```
Search MetaMemory for our API design conventions.
```

## Chat Commands

| Command | Description |
|---------|-------------|
| `/memory list` | Browse knowledge tree |
| `/memory search <query>` | Search knowledge base |
| `/memory status` | Show MetaMemory status |
| `/memory stats` | Show three-layer memory system statistics |
| `/memory query <query>` | Query three-layer memory system |
| `/memory compress [chatId]` | Compress context of specified session (reduce tokens) |
| `/memory dream` | Manually trigger dream system (memory consolidation) |
| `/memory cleanup` | Clean up expired memories |

`/memory list`, `/memory search`, `/memory status` commands get quick responses without spawning Claude — they use the `MemoryClient` HTTP client directly.  
Other memory management commands require three-layer memory system support and are only available when MemoryManager is successfully initialized.

## CLI (`mm`)

```bash
# Read
mm search "deployment guide"        # full-text search
mm list                             # list documents
mm folders                          # folder tree
mm path /projects/my-doc            # get doc by path

# Write
echo '# Notes' | metabot memory create "Title" --share --tags "dev,team"
echo '# Updated' | metabot memory update DOC_ID --share --tags "dev,team"
metabot memory share DOC_ID on       # make an existing doc cross-bot readable
mm mkdir "new-folder"               # create folder
mm delete DOC_ID                    # delete document
```

## Web UI Access

When auth is configured (`API_SECRET`, `MEMORY_ADMIN_TOKEN`, or `MEMORY_TOKEN`), the Web UI requires a token. Pass it via URL query parameter:

```
http://localhost:8100?token=YOUR_TOKEN
```

The full URL with token is printed to logs on startup. The token is saved to `localStorage` in the browser, so you only need to pass it once. You can also set or clear the token from the settings icon in the Web UI.

## Access Control

MetaMemory supports folder-level ACL:

| Token | Access |
|-------|--------|
| `MEMORY_ADMIN_TOKEN` | Full access — sees all folders |
| `MEMORY_TOKEN` | Reader access — shared folders only |

See [Security](../concepts/security.md#metamemory-access-control) for details.

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `MEMORY_ENABLED` | `true` | Enable MetaMemory |
| `MEMORY_PORT` | `8100` | MetaMemory port |
| `MEMORY_ADMIN_TOKEN` | — | Admin token (full access) |
| `MEMORY_TOKEN` | — | Reader token (shared only) |
| `META_MEMORY_URL` | `http://localhost:8100` | MetaMemory URL (for CLI) |

### Three-Layer Memory System Configuration

The three-layer memory system is configured via the following environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `MEMORY_SHORT_TERM_MAX_SESSIONS` | `100` | Maximum number of short-term memory sessions |
| `MEMORY_SHORT_TERM_SESSION_TTL_MS` | `86400000` (24 hours) | Session time-to-live in milliseconds |
| `MEMORY_SHORT_TERM_MAX_TOKENS_PER_SESSION` | `16000` | Maximum tokens per session |
| `MEMORY_SHORT_TERM_AUTO_COMPRESSION` | `true` | Enable automatic context compression |
| `MEMORY_SHORT_TERM_COMPRESSION_THRESHOLD` | `0.8` | Compression trigger threshold (token usage ratio) |
| `MEMORY_MID_TERM_DIR` | `.claude/memory` | Mid-term memory storage directory |
| `MEMORY_MID_TERM_MAX_FILES` | `1000` | Maximum memory files |
| `MEMORY_MID_TERM_AUTO_GIT_SYNC` | `false` | Auto Git sync for mid-term memories |
| `MEMORY_LONG_TERM_ENABLED` | `true` | Enable long-term memory (MetaMemory) |
| `MEMORY_LONG_TERM_STORAGE_PREFIX` | `/` | Long-term memory storage path prefix |
| `MEMORY_COMPRESSION_TARGET_TOKENS` | `4000` | Compression target token count |
| `MEMORY_COMPRESSION_KEEP_RECENT_MESSAGES` | `3` | Number of recent messages to keep during compression |
| `MEMORY_COMPRESSION_KEEP_TOOL_CALLS` | `true` | Keep tool calls during compression |
| `MEMORY_COMPRESSION_KEEP_SYSTEM_PROMPT` | `true` | Keep system prompt during compression |
| `MEMORY_COMPRESSION_STRATEGY` | `summary` | Compression strategy (summary/selective) |
| `MEMORY_COMPRESSION_MAX_SUMMARY_LENGTH` | `1000` | Maximum compression summary length |
| `MEMORY_DREAMING_ENABLED` | `true` | Enable dream system |
| `MEMORY_DREAMING_IDLE_THRESHOLD_MS` | `300000` (5 minutes) | Idle threshold in milliseconds |
| `MEMORY_DREAMING_DREAM_INTERVAL_MS` | `1800000` (30 minutes) | Dream interval in milliseconds |
| `MEMORY_DREAMING_MAX_PROCESS_PER_DREAM` | `50` | Maximum memories processed per dream |
| `MEMORY_DREAMING_AUTO_ARCHIVE_SHORT_TERM` | `true` | Auto-archive short-term memories to mid-term |
| `MEMORY_DREAMING_AUTO_CLEANUP_EXPIRED` | `true` | Auto-cleanup expired memories |

> **Note**: All configurations have sensible defaults and work out-of-the-box without manual setup.

## Auto-Sync to Wiki

MetaMemory changes can automatically sync to a Feishu Wiki space. See [Wiki Sync](wiki-sync.md) for details.
