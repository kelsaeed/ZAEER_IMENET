'use client';
import type { ReactNode } from 'react';
import type { PieceType } from '@/game/types';
import { PieceGlyph } from './PieceArt';

const PARADE_ORDER: PieceType[] = ['lion', 'elephant', 'monkey', 'butterfly', 'bat', 'ant'];

/** The six piece glyphs in a quiet row above the auth-page title. */
export function PieceParade() {
  return (
    <div className="flex items-center justify-center gap-3 mb-4 text-zi-text3" aria-hidden>
      {PARADE_ORDER.map(type => <PieceGlyph key={type} type={type} size={22} />)}
    </div>
  );
}

interface IconInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className' | 'style'> {
  /** A line icon drawn at the start of the field. */
  icon: ReactNode;
}

/** Text field with a leading icon. Focus shows as a gold hairline. */
export function IconInput({ icon, ...rest }: IconInputProps) {
  return (
    <label className="flex items-center gap-3 h-11 rounded-lg px-3 bg-zi-raised border border-zi-line transition-colors focus-within:border-zi-gold">
      <span aria-hidden className="shrink-0 text-zi-text3 inline-flex">{icon}</span>
      <input {...rest} className="bg-transparent outline-none w-full text-sm text-zi-text placeholder:text-zi-text3" />
    </label>
  );
}
