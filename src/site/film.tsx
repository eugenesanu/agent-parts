'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { X } from 'lucide-react';

import { PlayIcon } from '@/parts/kit/icons';

/** The film as the site serves it. A new cut replaces the file under the same name. */
const FILM = '/film/agent-parts.mp4';
const LEAVE_MS = 180;

/**
 * The key that plays the film, and the room it plays in: the page goes dark and the film takes the middle of the
 * screen. The film has sound, so nothing of it is fetched or played before the visitor's own press.
 * Escape, the cross and a press outside close it; the keyboard stays inside while it is open.
 */
export function FilmKey() {
  const room = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [leaving, setLeaving] = useState(false);
  const openedAt = useRef(0);

  // It leaves first, and only then is it closed.
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => {
      // A press on the film while it leaves may have started it again.
      film.current?.pause();
      room.current?.close();
      setLeaving(false);
    }, LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const play = (event: MouseEvent) => {
    const dialog = room.current;
    const video = film.current;
    if (!dialog || !video || dialog.open) return;
    openedAt.current = event.timeStamp;
    dialog.showModal();
    video.currentTime = 0;
    // On the film, so Space pauses it and the arrows move through it.
    video.focus({ preventScroll: true });
    // Started inside the press itself: that is what lets a browser play it with its sound on.
    video.play().catch(() => {});
  };

  const leave = () => {
    film.current?.pause();
    setLeaving(true);
  };

  return (
    <>
      <button type="button" className="site-key" aria-haspopup="dialog" onClick={play}>
        <PlayIcon width={18} height={18} />
        Watch video
      </button>
      <dialog
        ref={room}
        className="site-film"
        data-leaving={leaving}
        aria-label="Agent Parts, the film"
        onClickCapture={(event) => {
          // The second press of a double press on the key lands in here: it neither pauses nor closes the film.
          if (event.detail > 1 && event.timeStamp - openedAt.current < 500) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          leave();
        }}
        onClick={(event) => {
          if (event.target === room.current) leave();
        }}
      >
        <div className="site-film-box">
          <button
            type="button"
            className="site-key site-film-close"
            data-size="small"
            aria-label="Close"
            onClick={leave}
          >
            <X aria-hidden />
          </button>
          <video
            ref={film}
            className="site-film-video"
            src={FILM}
            preload="none"
            controls
            playsInline
            aria-label="Agent Parts in 30 seconds, with music"
          />
        </div>
      </dialog>
    </>
  );
}
