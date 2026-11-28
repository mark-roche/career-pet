import raw from './data/profile.json' with { type: 'json' };

function parseYM(s) {
  if (!s) return null;
  const [y, m = '1'] = String(s).split('-');
  return new Date(Number(y), Number(m) - 1, 1);
}

function monthsBetween(a, b) {
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

export function loadProfile() {
  const now = new Date();
  const positions = (raw.positions || []).map((p) => {
    const start = parseYM(p.start);
    const end = parseYM(p.end) || now;
    const months = start ? Math.max(0, monthsBetween(start, end)) : 0;
    return { ...p, months, current: !p.end };
  });

  const totalMonths = positions.reduce((s, p) => s + p.months, 0);
  const years = totalMonths / 12;
  const skills = raw.skills || [];
  const endorsements = raw.endorsements || 0;
  const current = positions.find((p) => p.current) || positions[0] || null;

  // Career history seeds the pet's starting XP. Play adds to it.
  const priorRoles = raw.priorRoles || Math.max(0, positions.length - 1);
  const baseXp = Math.round(
    years * 60 + skills.length * 6 + endorsements * 2 + (raw.education?.length || 0) * 20 + priorRoles * 10,
  );

  const name = `${raw.firstName || ''} ${raw.lastName || ''}`.trim() || 'YOUR PET';

  return {
    name,
    shortName: (raw.firstName || name).toUpperCase(),
    headline: raw.headline || '',
    location: raw.location || '',
    positions,
    current,
    skills,
    endorsements,
    years,
    baseXp,
    education: raw.education || [],
    summary: raw.summary || '',
    followers: raw.followers || 0,
    connections: raw.connections || 0,
    priorRoles,
    placesWorked: raw.placesWorked || [],
  };
}

export function formatTenure(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m}MO`;
  if (m === 0) return `${y}Y`;
  return `${y}Y ${m}MO`;
}
