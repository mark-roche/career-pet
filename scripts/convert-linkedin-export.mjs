#!/usr/bin/env node
// Convert a LinkedIn data export (unzipped folder of CSVs) into src/data/profile.json.
// Usage: npm run convert -- ./linkedin-export
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/convert-linkedin-export.mjs <export-folder>');
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((f) => f.trim() !== '')) rows.push(row); }
  return rows;
}

function readTable(name) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) return [];
  let text = fs.readFileSync(file, 'utf8');
  // LinkedIn sometimes prefixes a "Notes:" preamble before the header row.
  const rows = parseCsv(text);
  const headerIdx = rows.findIndex((r) => r.length > 1);
  const header = rows[headerIdx].map((h) => h.trim());
  return rows.slice(headerIdx + 1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] || '').trim()])));
}

// LinkedIn dates look like "Sep 2021" or "2021".
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function toYM(s) {
  if (!s) return null;
  const parts = s.trim().split(/\s+/);
  if (parts.length === 1) return /^\d{4}$/.test(parts[0]) ? `${parts[0]}-01` : null;
  const m = MONTHS[parts[0].slice(0, 3).toLowerCase()];
  const y = parts[1];
  return m && y ? `${y}-${String(m).padStart(2, '0')}` : null;
}

const profileRows = readTable('Profile.csv');
const p = profileRows[0] || {};

const positions = readTable('Positions.csv').map((r) => ({
  company: r['Company Name'],
  title: r['Title'],
  start: toYM(r['Started On']),
  end: toYM(r['Finished On']),
}));

const education = readTable('Education.csv').map((r) => ({
  school: r['School Name'],
  degree: r['Degree Name'],
  start: toYM(r['Start Date']),
  end: toYM(r['End Date']),
}));

const skills = readTable('Skills.csv').map((r) => r['Name']).filter(Boolean);
const connections = readTable('Connections.csv').length;
const placesWorked = [...new Set(readTable('Positions.csv').map((r) => (r['Location'] || '').split(',')[0].trim()).filter(Boolean))];
const endorsements = readTable('Endorsement_Received_Info.csv').filter((r) => (r['Endorsement Status'] || 'ACCEPTED') === 'ACCEPTED').length;

const out = {
  firstName: p['First Name'] || '',
  lastName: p['Last Name'] || '',
  headline: p['Headline'] || '',
  summary: (p['Summary'] || '').split(/[.\n]/)[0].trim(),
  location: p['Geo Location'] || p['Location'] || '',
  connections,
  followers: 0,
  placesWorked,
  positions,
  education,
  skills,
  endorsements,
};

const dest = path.resolve('src/data/profile.json');
fs.writeFileSync(dest, JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote ${dest}`);
console.log(`${positions.length} positions, ${skills.length} skills, ${endorsements} endorsements`);
