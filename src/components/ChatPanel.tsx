'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import Avatar from './Avatar';
import { Bell, BellOff, SendHorizontal, X } from 'lucide-react';
import EmojiReactionBar from './EmojiReactionBar';

export interface ChatPanelMessage {
  id: number;
  sender_id: string;
  body: string;
  created_at: string;
  sender_name: string | null;
  sender_avatar: string | null;
}

interface Props {
  /** Whether the panel is visible. */
  open: boolean;
  /** Title at the top of the panel. */
  title: string;
  /** Localized empty-state message. */
  emptyText?: string;
  /** Current messages, ordered oldest → newest. */
  messages: ChatPanelMessage[];
  /** ID of the local user (so we can right-align their bubbles). */
  meId: string | null;
  /** Send-message callback (parent handles the actual network write). */
  onSend: (body: string) => Promise<void> | void;
  onClose: () => void;
  /** Pixel width on lg+ screens. Defaults to 320. */
  width?: number;
  /** Top inset on viewport (so we don't cover the AuthBadge). */
  topInset?: number;
  /** Disable input (e.g. spectator). */
  readOnly?: boolean;
  /** Hint shown below the input when read-only. */
  readOnlyHint?: string;
  /** When set, render the emoji reaction bar above the input. The
   *  callback fires once per tap; throttling is the parent's job
   *  (see useMatchReactions). */
  onReact?: (emoji: string) => void;
  /** When provided, render a bell / muted-bell toggle in the panel header that
   *  flips this value via setMuted. Mute affects RECEIVING peer
   *  reactions on the parent — the toggle itself is purely a UI hook
   *  into the parent's state. */
  reactionsMuted?: boolean;
  setReactionsMuted?: (next: boolean) => void;
}

export default function ChatPanel({
  open, title, emptyText, messages, meId, onSend, onClose,
  width = 320, topInset = 12, readOnly = false, readOnlyHint,
  onReact, reactionsMuted, setReactionsMuted,
}: Props) {
  const { t } = useSettings();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to the latest message whenever it lands or the panel opens.
  useEffect(() => {
    if (!open || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length, open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || sending) return;
    setErr(null);
    setSending(true);
    try {
      await onSend(trimmed);
      setBody('');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not send.');
    } finally {
      setSending(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.2 }}
          className="fixed z-40 end-3 rounded-2xl flex flex-col bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
          style={{
            top: topInset,
            width,
            maxWidth: 'calc(100vw - 24px)',
            height: `min(580px, calc(100dvh - ${topInset + 24}px))`,
          }}
        >
          <div className="flex items-center justify-between ps-4 pe-1 h-12 border-b border-zi-line gap-2 shrink-0">
            <span className="font-medium text-sm truncate flex-1">{title}</span>
            <button onClick={onClose} className="zi-icon-btn" aria-label="Close chat">
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2">
            {messages.length === 0 ? (
              <div className="text-center text-xs text-zi-text3 mt-8">
                {emptyText ?? 'No messages yet'}
              </div>
            ) : (
              messages.map(m => {
                const mine = meId !== null && m.sender_id === meId;
                return (
                  <div key={m.id} className={`flex gap-2 items-end ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
                    {!mine && (
                      <Avatar
                        url={m.sender_avatar}
                        name={m.sender_name}
                        size={26}
                        accent={mine ? 'p1' : 'p2'}
                      />
                    )}
                    <div
                      className="rounded-2xl px-3 py-1.5 text-sm max-w-[75%] break-words"
                      style={{
                        background: mine ? 'var(--zi-raised-2)' : 'var(--zi-raised)',
                        color: 'var(--zi-text)',
                        borderEndEndRadius: mine ? 4 : undefined,
                        borderEndStartRadius: !mine ? 4 : undefined,
                      }}
                    >
                      {!mine && (
                        <div className="text-[11px] text-zi-text3 mb-0.5">
                          {m.sender_name ?? 'Player'}
                        </div>
                      )}
                      <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {err && (
            <div className="text-xs px-3 py-2 mx-2 mb-1 rounded-lg bg-zi-raised text-zi-negative">
              {err}
            </div>
          )}

          {/* Reaction bar — only for participants (read-only spectators
              don't get to send anything, including emoji). Sits above
              the text input so a quick reaction never blocks typing. */}
          {!readOnly && onReact && (
            <EmojiReactionBar onReact={onReact} />
          )}

          {readOnly ? (
            <div className="px-3 py-3 text-xs text-zi-text3 border-t border-zi-line text-center">
              {readOnlyHint ?? 'Read-only.'}
            </div>
          ) : (
            <form onSubmit={submit} className="flex gap-1 p-2 border-t border-zi-line items-center">
              <input
                type="text"
                value={body}
                onChange={e => setBody(e.target.value)}
                placeholder="Message…"
                maxLength={500}
                className="zi-focus flex-1 min-w-0 h-10 rounded-lg px-3 text-sm bg-zi-raised text-zi-text placeholder:text-zi-text3"
              />
              {/* Mute toggle for inbound peer reactions. Sits next to
                  Send so it's always within thumb reach during play.
                  Sender's own reactions still animate locally — mute
                  only affects what arrives from the opponent. */}
              {setReactionsMuted && (
                <button
                  type="button"
                  onClick={() => setReactionsMuted(!reactionsMuted)}
                  className="zi-icon-btn"
                  aria-label={reactionsMuted
                    ? t('reactions.unmuteHint')
                    : t('reactions.muteHint')}
                  title={reactionsMuted
                    ? t('reactions.unmuteHint')
                    : t('reactions.muteHint')}
                  aria-pressed={reactionsMuted}
                >
                  {reactionsMuted ? <BellOff size={18} strokeWidth={1.75} /> : <Bell size={18} strokeWidth={1.75} />}
                </button>
              )}
              <button
                type="submit"
                disabled={!body.trim() || sending}
                className="zi-focus w-10 h-10 shrink-0 rounded-lg inline-flex items-center justify-center transition-colors bg-zi-bone text-zi-ink hover:bg-zi-text disabled:bg-zi-raised disabled:text-zi-text3"
                aria-label="Send"
              >
                <SendHorizontal size={18} strokeWidth={1.75} className="rtl:-scale-x-100" />
              </button>
            </form>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
