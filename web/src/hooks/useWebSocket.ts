/* ============================================================
   MetaBot Web — WebSocket Hook (singleton connection)

   Multiple components can call useWebSocket() — they share one
   connection via module-level singleton with ref-counting.
   ============================================================ */

import { useCallback, useEffect, useRef } from 'react';
import { useStore } from '../store';
import type { ChatSession, WSIncomingMessage, WSOutgoingMessage } from '../types';
import { notifyTaskComplete } from '../utils/notifications';

const HEARTBEAT_INTERVAL = 25_000;
const RECONNECT_BASE = 1000;
const RECONNECT_MAX = 30_000;

/** Maps server session UUID → local chatId for session_history response mapping. */
const serverSessionIdMap = new Map<string, string>();

/* ── Module-level singleton state ── */
let singletonWs: WebSocket | null = null;
let singletonHeartbeat: ReturnType<typeof setInterval> | undefined;
let singletonReconnectAttempt = 0;
let singletonReconnectTimer: ReturnType<typeof setTimeout> | undefined;
let singletonRefCount = 0;
let singletonToken: string | null = null;
let singletonDestroyed = false;

function singletonCleanup() {
  if (singletonHeartbeat) clearInterval(singletonHeartbeat);
  singletonHeartbeat = undefined;
  if (singletonReconnectTimer) clearTimeout(singletonReconnectTimer);
  singletonReconnectTimer = undefined;
  if (singletonWs) {
    singletonWs.onopen = null;
    singletonWs.onclose = null;
    singletonWs.onmessage = () => {};
    singletonWs.onerror = null;
    singletonWs.close();
    singletonWs = null;
  }
  singletonReconnectAttempt = 0;
}

/** REST API fallback: fetch sessions for a bot via HTTP (backup for WS sessions_list). */
async function fetchSessionsViaRest(botName: string, token: string | null) {
  if (!token) return;
  try {
    const res = await fetch(`/api/sessions?botName=${encodeURIComponent(botName)}&token=${encodeURIComponent(token)}`);
    if (!res.ok) return;
    const data = await res.json() as { sessions: import('../types').ServerSession[] };
    if (data.sessions?.length) {
      useStore.getState().mergeServerSessions(data.sessions);
    }
  } catch {
    // REST fallback failed silently — WS path is the primary channel
  }
}

function singletonConnect() {
  const token = singletonToken;
  if (!token) return;
  singletonCleanup();

  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const url = `${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`;
  const ws = new WebSocket(url);
  singletonWs = ws;

  ws.onopen = () => {
    singletonReconnectAttempt = 0;
    useStore.getState().setConnected(true);

    ws.send(JSON.stringify({ type: 'list_groups' }));

    // Subscribe to grouptalk chatIds for existing group sessions
    const store = useStore.getState();
    for (const session of store.sessions.values()) {
      if (session.groupId) {
        ws.send(JSON.stringify({ type: 'subscribe_group', groupId: session.groupId, chatId: session.id }));
      }
    }

    // Resume all sessions that have running tasks.
    // After reconnect, the new WS isn't subscribed to existing chatIds, so the
    // server's streaming state updates never reach the UI — messages stay stuck
    // as "Connection lost" even after the task completes.
    const resumeChatIds: string[] = [];
    const sessions = useStore.getState().sessions;
    for (const [chatId, session] of sessions) {
      const hasRunningTask = session.messages.some(
        (m) => m.type === 'assistant' && m.state && (m.state.status === 'running' || m.state.status === 'thinking')
      );
      if (hasRunningTask) {
        resumeChatIds.push(chatId);
      }
    }
    if (resumeChatIds.length > 0) {
      ws.send(JSON.stringify({ type: 'resume', chatIds: resumeChatIds }));
    }

    singletonHeartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, HEARTBEAT_INTERVAL);
  };

  ws.onmessage = (event) => {
    if (singletonDestroyed) return;
    if (typeof event.data !== 'string') return;
    try {
      const msg = JSON.parse(event.data) as WSIncomingMessage;
      switch (msg.type) {
        case 'connected':
          try {
            useStore.getState().setBots(msg.bots);
            for (const bot of msg.bots) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'list_sessions', botName: bot.name }));
              }
              // REST API fallback: fetch sessions via HTTP for robustness
              fetchSessionsViaRest(bot.name, singletonToken);
            }
          } catch (err) {
            console.error('Error processing connected message:', err);
          }
          break;

        case 'bots_updated':
          useStore.getState().setBots(msg.bots);
          break;

        case 'team_status_updated':
          useStore.getState().setTeamStatus(msg.status);
          break;

        case 'state':
        case 'complete': {
          try {
            const store = useStore.getState();
            if (msg.groupId) {
              const groupSession = Array.from(store.sessions.values()).find(
                (s) => s.groupId === msg.groupId,
              );
              if (groupSession) {
                const existingMsg = groupSession.messages.find((m) => m.id === msg.messageId);
                if (!existingMsg) {
                  store.addMessage(groupSession.id, {
                    id: msg.messageId,
                    type: 'assistant',
                    text: '',
                    state: msg.state,
                    timestamp: Date.now(),
                    botName: msg.botName,
                  });
                } else {
                  store.updateMessageState(groupSession.id, msg.messageId, msg.state, msg.botName);
                }
              }
            } else if (store.sessions.has(msg.chatId)) {
              store.updateMessageState(msg.chatId, msg.messageId, msg.state, msg.botName);
            } else {
              // Auto-create session for unknown chatId (e.g. from WeChat/Feishu bot)
              const sessions = new Map(store.sessions);
              const botName = msg.botName || 'unknown';
              const newSession: ChatSession = {
                id: msg.chatId,
                botName,
                title: msg.state.userPrompt?.slice(0, 60) || 'External Chat',
                messages: [],
                createdAt: Date.now(),
                updatedAt: Date.now(),
              };
              // Add user message from the state's userPrompt
              if (msg.state.userPrompt) {
                newSession.messages.push({
                  id: `user-${msg.messageId}`,
                  type: 'user' as const,
                  text: msg.state.userPrompt,
                  timestamp: Date.now(),
                });
              }
              // Add assistant message
              newSession.messages.push({
                id: msg.messageId,
                type: 'assistant' as const,
                text: msg.state.responseText || '',
                state: msg.state,
                timestamp: Date.now(),
                botName: msg.botName,
              });
              sessions.set(msg.chatId, newSession);
              useStore.setState({ sessions });
            }
          } catch (err) {
            console.error('Error processing state/complete message:', err);
          }
          if (msg.type === 'complete' && msg.state.status === 'complete') {
            notifyTaskComplete(msg.botName || 'MetaBot', msg.state.responseText?.slice(0, 100));
          }
          break;
        }

        case 'text_delta': {
          try {
            const store = useStore.getState();
            const session = Array.from(store.sessions.values()).find(
              (s) => s.id === msg.chatId || (msg.groupId && s.groupId === msg.groupId)
            );
            if (session) {
              const assistantMsg = session.messages.find(
                (m) => m.id === msg.messageId && m.type === 'assistant'
              );
              if (assistantMsg) {
                const currentState = assistantMsg.state || {
                  status: 'running',
                  userPrompt: '',
                  responseText: '',
                  toolCalls: [],
                };
                store.updateMessageState(session.id, msg.messageId, {
                  ...currentState,
                  responseText: currentState.responseText + msg.delta,
                  status: 'running',
                }, msg.botName);
              }
            }
          } catch (err) {
            console.error('Error processing text_delta message:', err);
          }
          break;
        }

        case 'tool_started': {
          try {
            const store = useStore.getState();
            const session = Array.from(store.sessions.values()).find(
              (s) => s.id === msg.chatId || (msg.groupId && s.groupId === msg.groupId)
            );
            if (session) {
              const assistantMsg = session.messages.find(
                (m) => m.id === msg.messageId && m.type === 'assistant'
              );
              if (assistantMsg) {
                const currentState = assistantMsg.state || {
                  status: 'running',
                  userPrompt: '',
                  responseText: '',
                  toolCalls: [],
                };
                const newToolCall = {
                  name: msg.toolName,
                  detail: msg.detail || '',
                  status: 'running' as const,
                };
                store.updateMessageState(session.id, msg.messageId, {
                  ...currentState,
                  toolCalls: [...currentState.toolCalls, newToolCall],
                  status: 'running',
                }, msg.botName);
              }
            }
          } catch (err) {
            console.error('Error processing tool_started message:', err);
          }
          break;
        }

        case 'tool_completed': {
          const store = useStore.getState();
          const session = Array.from(store.sessions.values()).find(
            (s) => s.id === msg.chatId || (msg.groupId && s.groupId === msg.groupId)
          );
          if (session) {
            const assistantMsg = session.messages.find(
              (m) => m.id === msg.messageId && m.type === 'assistant'
            );
            if (assistantMsg) {
              const currentState = assistantMsg.state || {
                status: 'running',
                userPrompt: '',
                responseText: '',
                toolCalls: [],
              };
              const updatedToolCalls = currentState.toolCalls.map(tool =>
                tool.name === msg.toolName && tool.status === 'running'
                  ? { ...tool, status: 'done' as const }
                  : tool
              );
              store.updateMessageState(session.id, msg.messageId, {
                ...currentState,
                toolCalls: updatedToolCalls,
              }, msg.botName);
            }
          }
          break;
        }

        case 'status_changed': {
          const store = useStore.getState();
          const session = Array.from(store.sessions.values()).find(
            (s) => s.id === msg.chatId || (msg.groupId && s.groupId === msg.groupId)
          );
          if (session) {
            const assistantMsg = session.messages.find(
              (m) => m.id === msg.messageId && m.type === 'assistant'
            );
            if (assistantMsg) {
              const currentState = assistantMsg.state || {
                status: 'running',
                userPrompt: '',
                responseText: '',
                toolCalls: [],
              };
              store.updateMessageState(session.id, msg.messageId, {
                ...currentState,
                status: msg.status,
              }, msg.botName);
            }
          }
          break;
        }

        case 'error': {
          const store = useStore.getState();
          const session = Array.from(store.sessions.values()).find(
            (s) => s.id === msg.chatId,
          );
          if (session) {
            const assistantMsg = session.messages.find(
              (m) => m.id === msg.messageId,
            );
            if (assistantMsg) {
              store.updateMessageState(msg.chatId, msg.messageId, {
                ...(assistantMsg.state || {
                  status: 'error',
                  userPrompt: '',
                  responseText: '',
                  toolCalls: [],
                }),
                status: 'error',
                errorMessage: msg.error,
              });
            }
          }
          break;
        }

        case 'file': {
          const store = useStore.getState();
          const fileSession = store.sessions.get(msg.chatId);
          if (fileSession) {
            const lastAssistant = [...fileSession.messages].reverse().find((m) => m.type === 'assistant');
            if (lastAssistant) {
              store.addMessageAttachment(msg.chatId, lastAssistant.id, {
                name: msg.name,
                type: msg.mimeType,
                size: msg.size || 0,
                url: msg.url,
                path: '',
              });
            }
          }
          break;
        }

        case 'notice': {
          const store = useStore.getState();
          const targetSession = msg.chatId || store.activeSessionId;
          const noticeText = msg.text || msg.content || msg.title || '';
          if (targetSession && noticeText) {
            store.addMessage(targetSession, {
              id: `notice-${Date.now()}`,
              type: 'system',
              text: noticeText,
              timestamp: Date.now(),
            });
          }
          break;
        }

        case 'group_created':
          useStore.getState().addGroup(msg.group);
          break;

        case 'group_deleted':
          useStore.getState().removeGroup(msg.groupId);
          break;

        case 'groups_list':
          useStore.getState().setGroups(msg.groups);
          break;

        case 'sessions_list': {
          const store = useStore.getState();
          store.mergeServerSessions(msg.sessions);
          const curSessions = useStore.getState().sessions;
          for (const ss of msg.sessions) {
            const local = curSessions.get(ss.chatId);
            if (local && local.messages.length === 0) {
              ws.send(JSON.stringify({ type: 'get_session_history', sessionId: ss.id }));
              serverSessionIdMap.set(ss.id, ss.chatId);
            }
          }
          break;
        }

        case 'session_history': {
          const histChatId = serverSessionIdMap.get(msg.sessionId) || msg.sessionId;
          useStore.getState().loadServerHistory(histChatId, msg.messages);
          serverSessionIdMap.delete(msg.sessionId);
          break;
        }

        case 'session_renamed':
          useStore.getState().renameSession(msg.chatId, msg.title);
          break;

        case 'session_deleted':
          useStore.getState().deleteSession(msg.chatId);
          break;

        case 'voice_call':
          useStore.getState().setIncomingVoiceCall({
            sessionId: msg.sessionId,
            roomId: msg.roomId,
            token: msg.token,
            appId: msg.appId,
            userId: msg.userId,
            aiUserId: msg.aiUserId,
            chatId: msg.chatId,
            botName: msg.botName,
            prompt: msg.prompt,
          });
          break;

        case 'activity_event':
          useStore.getState().addActivityEvent(msg.event);
          break;

        case 'asr_started':
          useStore.getState().setAsrState('active');
          break;

        case 'asr_transcript':
          useStore.getState().setAsrPartialText(msg.text);
          break;

        case 'asr_error':
          useStore.getState().setAsrState('error');
          console.error('Streaming ASR error:', msg.error);
          break;

        case 'asr_stopped':
          useStore.getState().setAsrState('idle');
          break;

        case 'pong':
          break;
      }
    } catch {
      // malformed message
    }
  };

  ws.onerror = () => {};

  ws.onclose = () => {
    if (singletonDestroyed) return;
    useStore.getState().setConnected(false);
    useStore.getState().markRunningMessagesDisconnected();
    if (singletonHeartbeat) clearInterval(singletonHeartbeat);
    singletonHeartbeat = undefined;

    const delay = Math.min(
      RECONNECT_BASE * Math.pow(2, singletonReconnectAttempt),
      RECONNECT_MAX,
    );
    singletonReconnectAttempt++;
    singletonReconnectTimer = setTimeout(() => {
      if (!singletonDestroyed) singletonConnect();
    }, delay);
  };
}

export function useWebSocket() {
  const token = useStore((s) => s.token);

  const send = useCallback(
    (msg: WSOutgoingMessage) => {
      if (singletonWs?.readyState === WebSocket.OPEN) {
        singletonWs.send(JSON.stringify(msg));
      }
    },
    [],
  );

  const sendBinary = useCallback(
    (data: ArrayBuffer | Uint8Array) => {
      if (singletonWs?.readyState === WebSocket.OPEN) {
        singletonWs.send(data as Blob | ArrayBuffer);
      }
    },
    [],
  );

  const reconnect = useCallback(() => {
    singletonReconnectAttempt = 0;
    singletonConnect();
  }, []);

  useEffect(() => {
    singletonToken = token;
    singletonRefCount++;
    singletonDestroyed = false;

    // First caller: start the connection
    if (singletonRefCount === 1 && token) {
      singletonConnect();
    }

    return () => {
      singletonRefCount--;
      // Last caller: tear down the connection
      if (singletonRefCount <= 0) {
        singletonDestroyed = true;
        singletonCleanup();
      }
    };
  }, [token]);

  return { send, sendBinary, reconnect };
}
