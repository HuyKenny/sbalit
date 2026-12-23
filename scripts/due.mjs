// Exit 0 when a build is needed today: an article became due in the last 25 hours, or the year changed (toplist "Vítěz 2027", titles).
import { readFileSync, readdirSync } from 'node:fs';
const now = Date.now(), prague = (s) => { const g = new Date(s + '+01:00'), o = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Prague', timeZoneName: 'longOffset' }).formatToParts(g).find((p) => p.type === 'timeZoneName').value.slice(3); return Date.parse(s + (o || '+00:00')); };
const due = readdirSync('src/data/posts').map((f) => JSON.parse(readFileSync('src/data/posts/' + f, 'utf8'))).filter((p) => { const t = prague(p.date); return t <= now && t > now - 25 * 36e5; });
const newYear = new Date(now).toISOString().slice(5, 10) === '01-01';
console.log(due.length || newYear ? `build: ${due.map((p) => p.slug).join(', ') || 'new year'}` : 'nothing to publish');
process.exit(due.length || newYear ? 0 : 1);
