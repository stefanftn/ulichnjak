// Preslovljavanje ćirilica → latinica (jednoznačno). Deli se između aplikacije i skripti.
const MAP = {
  а:'a',б:'b',в:'v',г:'g',д:'d',ђ:'đ',е:'e',ж:'ž',з:'z',и:'i',ј:'j',к:'k',л:'l',љ:'lj',м:'m',
  н:'n',њ:'nj',о:'o',п:'p',р:'r',с:'s',т:'t',ћ:'ć',у:'u',ф:'f',х:'h',ц:'c',ч:'č',џ:'dž',ш:'š'
};
export function toLatin(str) {
  if (!str) return str;
  let out = '';
  const chars = [...str];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const lower = ch.toLowerCase();
    const lat = MAP[lower];
    if (lat === undefined) { out += ch; continue; }
    if (ch === lower) { out += lat; continue; }
    // veliko slovo: Љ → Lj, ali u reči pisanoj velikim slovima → LJ
    const next = chars[i + 1];
    const nextUpper = next && next !== next.toLowerCase();
    out += (lat.length > 1 && !nextUpper) ? lat[0].toUpperCase() + lat.slice(1) : lat.toUpperCase();
  }
  return out;
}
export function slugify(str) {
  return toLatin(str).toLowerCase()
    .replace(/đ/g, 'dj').replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
