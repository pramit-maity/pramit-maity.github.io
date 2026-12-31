'use client';

import Image from 'next/image';
import { useRef, useState, type FocusEvent } from 'react';
import type { Contributor } from '@/lib/types';

interface AvatarFanOutProps {
  contributors: Contributor[];
}

/**
 * Stacked real contributor avatars. Hover, keyboard focus, or a first tap fans
 * the stack out horizontally with staggered rotation; the second tap opens a profile.
 */
export function AvatarFanOut({ contributors }: AvatarFanOutProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const count = contributors.length;
  const spread = count <= 2 ? 58 : count <= 4 ? 60 : 54;

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`fanout ${open ? 'is-open' : ''}`}
      data-open={open ? 'true' : 'false'}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setOpen(false);
      }}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={handleBlur}
    >
      <div className="fanout__stage">
        {contributors.map((person, index) => {
          const center = (count - 1) / 2;
          const offset = index - center;
          const x = open ? offset * spread : offset * 5;
          const rotate = open ? offset * 7 : offset * 4;
          const scale = open ? 1 : 1 - Math.abs(offset) * 0.06;
          const y = open ? 0 : index * 4;
          return (
            <a
              key={person.login}
              href={person.html_url}
              target="_blank"
              rel="noopener noreferrer"
              className="fanout__item"
              style={{
                transform: `translate3d(${x}px, ${y}px, 0) rotate(${rotate}deg) scale(${scale})`,
                zIndex: open ? 30 - index : 20 - index,
              }}
              aria-label={`${person.login} on GitHub${
                person.contributions >= 0 ? ` (${person.contributions} public contributions)` : ''
              }`}
              title={`@${person.login} on GitHub`}
              onClick={(event) => {
                if (!open) {
                  event.preventDefault();
                  setOpen(true);
                }
              }}
            >
              <span className="fanout__avatar">
                <Image
                  src={person.avatar_url}
                  alt=""
                  width={56}
                  height={56}
                  sizes="56px"
                  loading="lazy"
                  decoding="async"
                  className="fanout__image"
                />
              </span>
              <span className="fanout__name">@{person.login}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
