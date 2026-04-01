/* ---- Empty State (shown when no messages) ---- */

import styles from '../ChatView.module.css';

interface Props {
  onHintClick: (text: string) => void;
  botName?: string | null;
  botDescription?: string;
}

export function EmptyState({ onHintClick, botName, botDescription }: Props) {
  const displayName = botName || 'MetaBot';
  const initial = displayName.charAt(0).toUpperCase();
  const description = botDescription || '您的 AI 编程助手。问我任何关于代码、架构、调试的问题，或者让我为您构建些什么。';

  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyIcon}>
        <div className={styles.emptyIconInner}>{initial}</div>
      </div>
      <div className={styles.emptyTitle}>{displayName}</div>
      <div className={styles.emptySubtitle}>{description}</div>
      <div className={styles.emptyHints}>
        {[
          '解释这个项目是如何运作的',
          '查找并修复代码中的错误',
          '为主要模块编写测试',
          '重构此函数',
        ].map((hint) => (
          <button
            key={hint}
            className={styles.emptyHint}
            onClick={() => onHintClick(hint)}
          >
            {hint}
          </button>
        ))}
      </div>
    </div>
  );
}
