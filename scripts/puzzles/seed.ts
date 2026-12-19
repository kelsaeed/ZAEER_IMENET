// Schedules the puzzles in pack.json on free days, one a day from tomorrow.
//
//   npm run seed:puzzles            shows the plan, changes nothing
//   npm run seed:puzzles -- --write saves it
//
// Days that already have a puzzle are left alone, and a puzzle that is
// already saved (same position) is skipped, so it is safe to run again.

import { createClient } from '@supabase/supabase-js';
import { ENGINE_VERSION } from '../../src/game/engineVersion';
import pack from './pack.json';
import { mainBranch, prove, type PackPuzzle } from './proof';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
const write = process.argv.includes('--write');
const db = createClient(url, key, { auth: { persistSession: false } });

const DAY = 86_400_000;
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const shape = (position: unknown) => JSON.stringify((position as PackPuzzle['position']).pieces
  .map(p => [p.id, p.row, p.col, p.orientation ?? '']).sort());

async function main() {
  const { data, error } = await db.from('daily_puzzles').select('puzzle_date, position');
  if (error) throw error;
  const taken = new Set(data.map(r => r.puzzle_date));
  const known = new Set(data.map(r => shape(r.position)));

  let day = Date.now() + DAY;
  for (const puzzle of pack as PackPuzzle[]) {
    if (known.has(shape(puzzle.position))) { console.log(`already saved: ${puzzle.title.en}`); continue; }
    while (taken.has(dayOf(day))) day += DAY;
    const date = dayOf(day);
    taken.add(date);
    const { tree, principal } = prove(puzzle);
    console.log(`${date}  ${puzzle.difficulty}/5  win in ${puzzle.moves}  ${puzzle.title.en}`);
    if (!write) continue;

    // The puzzle only goes live once its solution is saved with it.
    const { data: row, error: e1 } = await db.from('daily_puzzles').insert({
      puzzle_date: date, position: puzzle.position, position_version: 1, side_to_move: 1,
      difficulty: puzzle.difficulty,
      title_en: puzzle.title.en, title_ar: puzzle.title.ar,
      flavour_en: puzzle.flavour.en, flavour_ar: puzzle.flavour.ar,
      status: 'draft', validated_at: new Date().toISOString(), engine_version: ENGINE_VERSION,
    }).select('id').single();
    if (e1) throw e1;
    const { error: e2 } = await db.from('daily_puzzle_solutions').insert({
      puzzle_id: row.id, solution_tree: mainBranch(tree), principal_line: principal, engine_version: ENGINE_VERSION,
    });
    if (e2) throw e2;
    const { error: e3 } = await db.from('daily_puzzles').update({ status: 'published' }).eq('id', row.id);
    if (e3) throw e3;
  }
  console.log(write ? 'Saved.' : 'Nothing saved. Add --write to save.');
}

main().catch(e => { console.error(e); process.exit(1); });
