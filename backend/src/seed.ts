import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Category, Milestone, Report } from './types.js';
import { DB_FILE, replaceAll, SEED_VOTER_IDS, writeDbSync } from './store.js';

/** Demo point: the seeded pothole the duplicate check should find. */
export const DEMO_POINT = { lat: 41.8789, lng: -87.6359 };

type SeedRow = [
  lat: number,
  lng: number,
  address: string,
  category: Category,
  description: string | null,
  milestone: Milestone,
  votes: number,
  daysAgo: number,
  reporter: string, // 'u_res' | display name | 'Anonymous'
  photo: string,
];

// prettier-ignore
const ROWS: SeedRow[] = [
  // --- Loop ---
  [DEMO_POINT.lat, DEMO_POINT.lng, '300 S Wacker Dr', 'pothole', 'Deep pothole in the right lane, cars swerving around it', 'seen', 12, 9, 'Dwayne T.', 'pothole-1.jpg'],
  [41.88370, -87.62790, 'N State St & W Randolph St', 'streetlight', 'Two streetlights out on the corner', 'in_progress', 23, 21, 'Anonymous', 'streetlight-1.jpg'],
  [41.87660, -87.62600, 'S Michigan Ave & E Van Buren St', 'trash', 'Bin overflowing every weekend', 'discussed', 17, 14, 'Priya S.', 'trash-1.jpg'],
  [41.88600, -87.63200, 'W Lake St & N Clark St', 'flooding', 'Water pools under the L tracks after rain', 'reported', 4, 2, 'Anonymous', 'flooding-1.jpg'],
  [41.87200, -87.62760, 'S State St & W Harrison St', 'other', 'Broken sidewalk slab, trip hazard', 'done', 31, 55, 'u_res', 'other-1.jpg'],
  [41.88180, -87.64150, 'W Madison St & N Canal St', 'abandoned_car', 'Car with no plates parked for 2 weeks', 'seen', 6, 11, 'Kevin O.', 'abandoned_car-1.jpg'],
  // --- Lakeview ---
  [41.94020, -87.65350, '3200 N Broadway', 'pothole', 'Pothole near the bus stop', 'in_progress', 42, 33, 'Jen L.', 'pothole-2.jpg'],
  [41.94000, -87.66380, '3200 N Southport Ave', 'tree', 'Large branch down across the sidewalk', 'done', 19, 47, 'Anonymous', 'tree-1.jpg'],
  [41.94710, -87.65650, 'N Clark St & W Addison St', 'trash', 'Trash everywhere after the game', 'seen', 27, 6, 'Marcus B.', 'trash-2.jpg'],
  [41.93450, -87.65360, '2900 N Sheffield Ave', 'streetlight', 'Alley light has been dark for a month', 'reported', 3, 3, 'u_res', 'streetlight-2.jpg'],
  [41.94350, -87.66870, 'N Ashland Ave & W Roscoe St', 'flooding', null, 'discussed', 9, 18, 'Anonymous', 'flooding-2.jpg'],
  // --- Pilsen ---
  [41.85770, -87.64660, 'W 18th St & S Halsted St', 'pothole', 'Several potholes in a row, bad for bikes', 'discussed', 36, 26, 'Rosa M.', 'pothole-3.jpg'],
  [41.85760, -87.66040, 'W 18th St & S Loomis St', 'trash', 'Mattresses dumped in the alley', 'in_progress', 14, 12, 'Anonymous', 'trash-1.jpg'],
  [41.85460, -87.67600, '2000 S Damen Ave', 'abandoned_car', 'Burned-out car, been here a while', 'reported', 8, 5, 'Luis H.', 'abandoned_car-2.jpg'],
  [41.85970, -87.65660, 'S Racine Ave & W 16th St', 'streetlight', 'Light flickers all night', 'done', 11, 58, 'u_res', 'streetlight-1.jpg'],
  [41.85230, -87.66650, 'W Cermak Rd & S Ashland Ave', 'flooding', 'Viaduct floods every storm', 'seen', 51, 40, 'Anonymous', 'flooding-1.jpg'],
  // --- Logan Square ---
  [41.92850, -87.70670, 'N Milwaukee Ave & W Logan Blvd', 'pothole', 'Pothole by the crosswalk', 'reported', 2, 1, 'Anonymous', 'pothole-2.jpg'],
  [41.92700, -87.69750, '2500 N California Ave', 'tree', 'Dead tree leaning toward the street', 'discussed', 22, 30, 'Sam K.', 'tree-2.jpg'],
  [41.92490, -87.70680, 'W Fullerton Ave & N Kedzie Ave', 'trash', 'Overflowing bin at the bus stop', 'done', 15, 44, 'Anonymous', 'trash-2.jpg'],
  [41.93200, -87.71240, 'W Diversey Ave & N Kimball Ave', 'streetlight', 'Whole block is dark at night', 'in_progress', 29, 20, 'Ana P.', 'streetlight-2.jpg'],
  [41.91760, -87.69750, 'W Armitage Ave & N California Ave', 'other', 'Graffiti on the underpass', 'seen', 5, 8, 'u_res', 'other-2.jpg'],
  // --- Hyde Park ---
  [41.79950, -87.58750, 'E 53rd St & S Lake Park Ave', 'pothole', 'Huge pothole, already popped a tire', 'done', 60, 52, 'Terrence W.', 'pothole-3.jpg'],
  [41.79500, -87.59650, 'E 55th St & S Woodlawn Ave', 'tree', null, 'reported', 1, 0, 'Anonymous', 'tree-1.jpg'],
  [41.80230, -87.59640, 'E Hyde Park Blvd & S Woodlawn Ave', 'flooding', 'Storm drain clogged with leaves', 'in_progress', 13, 16, 'Grace N.', 'flooding-2.jpg'],
  [41.79140, -87.60100, 'E 57th St & S Ellis Ave', 'abandoned_car', 'Van with flat tires, not moved in weeks', 'discussed', 7, 24, 'Anonymous', 'abandoned_car-1.jpg'],
  [41.79950, -87.60100, 'E 53rd St & S Ellis Ave', 'streetlight', 'Streetlight out near the park entrance', 'seen', 18, 10, 'Omar F.', 'streetlight-1.jpg'],
  // --- Austin ---
  [41.88100, -87.76550, 'W Madison St & N Central Ave', 'trash', 'Illegal dumping behind the store', 'seen', 33, 15, 'Anonymous', 'trash-1.jpg'],
  [41.89540, -87.76540, 'W Chicago Ave & N Central Ave', 'pothole', 'Pothole keeps coming back after patching', 'in_progress', 25, 37, 'Denise R.', 'pothole-1.jpg'],
  [41.88770, -87.77450, 'W Lake St & N Austin Blvd', 'abandoned_car', null, 'done', 10, 60, 'Anonymous', 'abandoned_car-2.jpg'],
  [41.90270, -87.75570, 'W Division St & N Laramie Ave', 'tree', 'Fallen tree blocking half the street', 'seen', 20, 4, 'Andre J.', 'tree-2.jpg'],
  [41.88290, -87.75580, 'W Washington Blvd & N Laramie Ave', 'flooding', 'Basement-level flooding at the corner', 'reported', 0, 1, 'Anonymous', 'flooding-1.jpg'],
];

const DAY = 86_400_000;

/** Deterministic seed reports. Voter ids are fake seed residents (u_v01..); u_res voted on a few. */
export function buildSeedReports(now = Date.now()): Report[] {
  return ROWS.map((row, i) => {
    const [lat, lng, address, category, description, milestone, votes, daysAgo, reporter, photo] = row;
    const created = now - daysAgo * DAY - ((i * 37) % 600) * 60_000;
    const step = ['reported', 'seen', 'discussed', 'in_progress', 'done'].indexOf(milestone);
    const updated = milestone === 'reported' ? created : Math.min(now - 60_000, created + Math.ceil((daysAgo * step) / 5) * DAY);
    const reporterId = reporter === 'u_res' ? 'u_res' : null;
    const reporterName = reporter === 'u_res' ? 'Maria G.' : reporter;

    // Voters: logged-in reporter first, then seed residents. Anonymous reporters are counted but not recorded.
    const voterIds: string[] = [];
    if (reporterId) voterIds.push(reporterId);
    // Maria (u_res) has already said "Me too" on every 4th report she didn't file.
    if (!reporterId && i % 4 === 1 && votes > 0) voterIds.push('u_res');
    const anonSlot = reporter === 'Anonymous' && votes > 0 ? 1 : 0;
    for (let k = 0; voterIds.length < votes - anonSlot; k++) voterIds.push(SEED_VOTER_IDS[(i * 7 + k) % SEED_VOTER_IDS.length]!);

    return {
      id: `r_seed${String(i + 1).padStart(2, '0')}`,
      photoUrl: `/uploads/seed/${photo}`,
      location: { lat, lng },
      address,
      category,
      description,
      reporterId,
      reporterName,
      createdAt: new Date(created).toISOString(),
      milestone,
      milestoneUpdatedAt: new Date(updated).toISOString(),
      votes,
      voterIds,
      // A few down votes so the feature is visible: roughly 1 in 3 reports, never more than a third of up votes.
      downvotes: i % 3 === 2 ? Math.min(Math.floor(votes / 3), 1 + (i % 5)) : 0,
      downvoterIds: [],
    };
  });
}

// `npm run seed` (tsx src/seed.ts --force)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (existsSync(DB_FILE) && !process.argv.includes('--force')) {
    console.log('db.json already exists. Use --force to reseed.');
  } else {
    const reports = buildSeedReports();
    replaceAll(reports);
    writeDbSync({ reports });
    console.log(`Seeded ${reports.length} reports into ${DB_FILE}. Restart the server to load them.`);
  }
}
