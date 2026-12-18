'use client';
import { useEffect, useRef } from 'react';
import { useUser } from '@/hooks/useUser';
import { useSettings, isPieceSkin, type PieceSkin } from '@/hooks/useSettings';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { clampView, type BoardView } from '@/game/boardView';

/** Keeps the board view (lean, zoom, pan) and the piece style with the
 *  signed-in account, so a player gets their own view on every device.
 *  They live in the auth user's metadata under `zi_prefs`: no table or
 *  migration needed. Signed out, they stay in localStorage only.
 *
 *  On sign-in the account's saved values win (they are this player's,
 *  the device's may be someone else's). After that, local changes are
 *  pushed, debounced, since a view settles at the end of a gesture. */

// `pieceStyle`, not the first release's `pieceSkin`: that one was saved as
// Carved for everyone, and Relief is the default now.
interface SavedPrefs { boardView?: Partial<BoardView>; pieceStyle?: PieceSkin }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function PrefsAccountSync() {
  const { user } = useUser();
  const { boardView, setBoardView, pieceSkin, setPieceSkin } = useSettings();
  const adoptedFor = useRef<string | null>(null);
  const lastPushed = useRef<string>('');

  // Adopt the account's values once per signed-in user.
  useEffect(() => {
    if (!user || adoptedFor.current === user.id) return;
    adoptedFor.current = user.id;
    const saved = (user.user_metadata?.zi_prefs ?? null) as SavedPrefs | null;
    if (!saved) return;
    const view = saved.boardView ? clampView(saved.boardView) : boardView;
    const skin = isPieceSkin(saved.pieceStyle) ? saved.pieceStyle : pieceSkin;
    if (!same(view, boardView)) setBoardView(view);
    if (skin !== pieceSkin) setPieceSkin(skin);
    lastPushed.current = JSON.stringify({ boardView: view, pieceStyle: skin });
  }, [user, boardView, pieceSkin, setBoardView, setPieceSkin]);

  // Push local changes up.
  useEffect(() => {
    if (!user || adoptedFor.current !== user.id) return;
    const next = JSON.stringify({ boardView, pieceStyle: pieceSkin });
    if (next === lastPushed.current) return;
    const id = window.setTimeout(() => {
      lastPushed.current = next;
      void getSupabaseBrowser()
        .auth.updateUser({ data: { zi_prefs: { boardView, pieceStyle: pieceSkin } } })
        .then(({ error }: { error: { message?: string } | null }) => {
          if (error) console.warn('[prefs] could not save view to the account:', error.message);
        });
    }, 1200);
    return () => window.clearTimeout(id);
  }, [user, boardView, pieceSkin]);

  return null;
}
