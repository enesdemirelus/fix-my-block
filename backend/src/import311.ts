/**
 * `npm run import311` — adds ~20 open requests from the public City of Chicago 311 dataset as extra pins.
 * Only public fields are requested (type, status, date, address, coordinates). Restart the server afterwards.
 */
import { distanceMeters } from './geo.js';
import { DEMO_POINT } from './seed.js';
import { allReports, flushNow, loadDb, putReport } from './store.js';
import type { Category, Report } from './types.js';

const URL_311 = 'https://data.cityofchicago.org/resource/v6vf-nfxy.json';
const TYPES: Record<string, { category: Category; text: string }> = {
  'Pothole in Street Complaint': { category: 'pothole', text: 'Pothole in the street' },
  'Street Light Out Complaint': { category: 'streetlight', text: 'Streetlight out' },
  'Alley Light Out Complaint': { category: 'streetlight', text: 'Alley light out' },
  'Tree Debris Clean-Up Request': { category: 'tree', text: 'Tree debris needs clean-up' },
  'Abandoned Vehicle Complaint': { category: 'abandoned_car', text: 'Abandoned vehicle' },
  'Water On Street Complaint': { category: 'flooding', text: 'Water on the street' },
  'Fly Dump Complaint': { category: 'trash', text: 'Illegal dumping' },
  'Garbage Cart Maintenance': { category: 'trash', text: 'Garbage cart problem' },
};
const PHOTO: Record<Category, string> = {
  pothole: 'pothole-3.jpg',
  streetlight: 'streetlight-2.jpg',
  tree: 'tree-2.jpg',
  abandoned_car: 'abandoned_car-2.jpg',
  flooding: 'flooding-2.jpg',
  trash: 'trash-2.jpg',
  other: 'other-1.jpg',
};
const WANT = Number(process.argv[2] ?? 20);

interface Row {
  sr_number?: string;
  sr_type?: string;
  created_date?: string;
  street_address?: string;
  latitude?: string;
  longitude?: string;
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

async function main() {
  if (!loadDb()) {
    console.log('No db.json yet. Start the server once (or run npm run seed) first.');
    process.exit(1);
  }
  const types = Object.keys(TYPES).map((t) => `'${t}'`).join(',');
  const params = new URLSearchParams({
    $select: 'sr_number,sr_type,created_date,street_address,latitude,longitude',
    $where: `status='Open' AND latitude IS NOT NULL AND sr_type in(${types})`,
    $order: 'created_date DESC',
    $limit: '400',
  });
  const res = await fetch(`${URL_311}?${params}`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`311 API returned ${res.status}`);
  const rows = (await res.json()) as Row[];

  const existing = allReports();
  const added: Report[] = [];
  const perCategory = new Map<Category, number>();
  for (const row of rows) {
    if (added.length >= WANT) break;
    const type = row.sr_type ? TYPES[row.sr_type] : undefined;
    const lat = Number(row.latitude);
    const lng = Number(row.longitude);
    if (!type || !row.sr_number || !row.street_address || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const id = `r_311_${row.sr_number.replace(/[^A-Za-z0-9-]/g, '')}`;
    const loc = { lat, lng };
    // Keep the map readable and the demo point clear; spread categories out.
    if ((perCategory.get(type.category) ?? 0) >= Math.ceil(WANT / 3)) continue;
    if (distanceMeters(loc, DEMO_POINT) < 300) continue;
    if ([...existing, ...added].some((r) => r.id === id || distanceMeters(r.location, loc) < 200)) continue;

    const created = row.created_date ? new Date(row.created_date + '-06:00') : new Date();
    const iso = Number.isNaN(created.getTime()) ? new Date().toISOString() : created.toISOString();
    const report: Report = {
      id,
      photoUrl: `/uploads/seed/${PHOTO[type.category]}`,
      location: loc,
      address: titleCase(row.street_address),
      category: type.category,
      description: `${type.text} (from Chicago 311, ${row.sr_number})`.slice(0, 120),
      reporterId: null,
      reporterName: 'Chicago 311',
      createdAt: iso,
      milestone: 'reported',
      milestoneUpdatedAt: iso,
      votes: 1,
      voterIds: [],
      downvotes: 0,
      downvoterIds: [],
    };
    added.push(report);
    perCategory.set(type.category, (perCategory.get(type.category) ?? 0) + 1);
  }
  for (const r of added) putReport(r);
  flushNow();
  console.log(`Imported ${added.length} open 311 requests. Restart the server to see them.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Import failed:', (err as Error).message);
  process.exit(1);
});
