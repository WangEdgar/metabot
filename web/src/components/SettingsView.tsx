import { useState, useCallback } from 'react';
import { useStore } from '../store';
import type { BotInfo } from '../types';
import { BotManageDialog } from './BotManageDialog';
import styles from './SettingsView.module.css';

export function SettingsView() {
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const fontSize = useStore((s) => s.fontSize);
  const setFontSize = useStore((s) => s.setFontSize);
  const token = useStore((s) => s.token);
  const logout = useStore((s) => s.logout);
  const connected = useStore((s) => s.connected);
  const bots = useStore((s) => s.bots);
  const sessions = useStore((s) => s.sessions);
  const clearSessions = useStore((s) => s.clearSessions);

  const [dialogMode, setDialogMode] = useState<'create' | 'edit' | null>(null);
  const [editBot, setEditBot] = useState<BotInfo | undefined>();

  const handleCreateBot = useCallback(() => {
    setEditBot(undefined);
    setDialogMode('create');
  }, []);

  const handleEditBot = useCallback((bot: BotInfo) => {
    setEditBot(bot);
    setDialogMode('edit');
  }, []);

  const handleDeleteBot = useCallback(async (botName: string) => {
    if (!window.confirm(`Delete bot "${botName}"? This cannot be undone.`)) return;
    try {
      await fetch(`/api/bots/${encodeURIComponent(botName)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore — bot list will update via WS
    }
  }, [token]);

  const maskedToken = token
    ? `${token.slice(0, 6)}${'*'.repeat(Math.min(token.length - 6, 20))}`
    : 'Not set';

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>设置</h1>
        <p className={styles.subtitle}>
          管理 MetaBot 配置与界面首选项。
        </p>
      </div>

      {/* Appearance */}
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>外观</h2>
        <div className={styles.card}>
          <div className={styles.cardItem}>
            <div className={styles.cardItemLeft}>
              <span className={styles.cardItemLabel}>深色模式</span>
              <span className={styles.cardItemDesc}>
                切换深色或浅色主题
              </span>
            </div>
            <button
              className={`${styles.toggle} ${
                theme === 'dark' ? styles.toggleOn : ''
              }`}
              onClick={toggleTheme}
              aria-label="Toggle theme"
            />
          </div>

          <div className={styles.cardItem}>
            <div className={styles.cardItemLeft}>
              <span className={styles.cardItemLabel}>字体大小</span>
              <span className={styles.cardItemDesc}>
                调整消息字体大小以便阅读
              </span>
            </div>
            <div className={styles.fontSizeGroup}>
              {(['small', 'normal', 'large', 'xl'] as const).map((size) => (
                <button
                  key={size}
                  className={`${styles.fontSizeBtn} ${
                    fontSize === size ? styles.fontSizeBtnActive : ''
                  }`}
                  onClick={() => setFontSize(size)}
                >
                  {{ small: 'S', normal: 'M', large: 'L', xl: 'XL' }[size]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Connection */}
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>连接状态</h2>
        <div className={styles.card}>
          <div className={styles.cardItem}>
            <div className={styles.cardItemLeft}>
              <span className={styles.cardItemLabel}>网络状态</span>
              <span className={styles.cardItemDesc}>
                与 MetaBot 服务器的 WebSocket 连接
              </span>
            </div>
            <span
              className={`${styles.connBadge} ${
                connected ? styles.connBadgeOnline : styles.connBadgeOffline
              }`}
            >
              <span
                className={`${styles.connDot} ${
                  connected ? styles.connDotOn : styles.connDotOff
                }`}
              />
              {connected ? '已连接' : '已断开'}
            </span>
          </div>

          <div className={styles.cardItem}>
            <div className={styles.cardItemLeft}>
              <span className={styles.cardItemLabel}>API 访问令牌</span>
              <span className={styles.cardItemDesc}>{maskedToken}</span>
            </div>
            <button
              className={`${styles.btn} ${styles.btnOutline}`}
              onClick={logout}
            >
              断开连接
            </button>
          </div>
        </div>
      </div>

      {/* Bots */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            智能助手 ({bots.length})
          </h2>
          <button
            className={`${styles.btn} ${styles.btnAccent}`}
            onClick={handleCreateBot}
          >
            + 添加助手
          </button>
        </div>
        <div className={styles.card}>
          {bots.length === 0 ? (
            <div className={styles.cardItem}>
              <div className={styles.cardItemLeft}>
                <span className={styles.cardItemLabel}>暂无可用助手</span>
                <span className={styles.cardItemDesc}>
                  {connected
                    ? '服务器未配置任何助手'
                    : '请连接服务器以查看更多'}
                </span>
              </div>
            </div>
          ) : (
            <div className={styles.botList}>
              {bots.map((bot) => (
                <div key={bot.name} className={styles.botItem}>
                  <span
                    className={`${styles.botDot} ${
                      connected ? styles.botDotOnline : styles.botDotOffline
                    }`}
                  />
                  <div className={styles.botInfo}>
                    <div className={styles.botName}>{bot.name}</div>
                    <div className={styles.botMeta}>
                      {bot.platform} &middot; {bot.workingDirectory}
                    </div>
                    {bot.description && (
                      <div
                        className={styles.cardItemDesc}
                        style={{ marginTop: '2px' }}
                      >
                        {bot.description}
                      </div>
                    )}
                  </div>
                  <div className={styles.botActions}>
                    <button
                      className={`${styles.btn} ${styles.btnSmall} ${styles.btnOutline}`}
                      onClick={() => handleEditBot(bot)}
                    >
                      Edit
                    </button>
                    <button
                      className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`}
                      onClick={() => handleDeleteBot(bot.name)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Data */}
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>本地数据</h2>
        <div className={styles.card}>
          <div className={styles.cardItem}>
            <div className={styles.cardItemLeft}>
              <span className={styles.cardItemLabel}>聊天历史记录</span>
              <span className={styles.cardItemDesc}>
                本地已存储 {sessions.size} 个对话
              </span>
            </div>
            <button
              className={`${styles.btn} ${styles.btnDanger}`}
              onClick={() => {
                if (
                  window.confirm(
                    '确定要清除所有对话记录吗？此操作无法撤回。',
                  )
                ) {
                  clearSessions();
                }
              }}
            >
              全部清除
            </button>
          </div>
        </div>
      </div>

      {/* Version */}
      <div className={styles.version}>
        MetaBot Web &middot; 底层技术：{' '}
        <a
          href="https://github.com/anthropics/claude-code"
          target="_blank"
          rel="noopener noreferrer"
        >
          Claude Code
        </a>
      </div>

      {/* Bot manage dialog */}
      {dialogMode && (
        <BotManageDialog
          mode={dialogMode}
          bot={editBot}
          onClose={() => setDialogMode(null)}
        />
      )}
    </div>
  );
}
