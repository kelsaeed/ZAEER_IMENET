// Written by scripts/build-piece-skins.py: a content hash per sprite,
// added to its URL so a redrawn sprite never comes from a stale cache.
export const PIECE_SPRITE_VERSIONS = {
  relief: 'f4a2276ef7',
  heraldic: '1f1e5500e2',
  statue: '621c85a52c',
  emblem: '791df05979',
} as const;
