// Merges tools/new-strings-*.mjs into assets/strings.json and assets/l10n/strings/<locale>.json.
// Usage: node tools/add-strings.mjs   (idempotent)
import fs from 'node:fs';
import { KEYS, T } from './new-strings-a.mjs';

const FAMILY = (loc) => {
  const [lang, region] = loc.split('-');
  if (loc === 'zh-SG') return 'zhCN';
  if (loc === 'zh-HK' || loc === 'yue-HK') return 'zhHK';
  if (loc === 'bew-ID') return 'id';
  if (loc === 'pt-BR') return 'pt';
  return lang;
};
const file = new URL('../assets/strings.json', import.meta.url);
const all = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const loc of Object.keys(all)) {
  const tr = T[FAMILY(loc)];
  if (!tr || tr.length !== KEYS.length) throw new Error('no table for ' + loc);
  KEYS.forEach((k, i) => { all[loc][k] = tr[i]; });
  // the challenge count in the Challenge card's meta line: 4 → 9 (idempotent)
  all[loc].modeChallengeMeta = all[loc].modeChallengeMeta.replace(/\b4\b|4(?=\D)/, '9');
}
fs.writeFileSync(file, JSON.stringify(all));
for (const loc of Object.keys(all)) fs.writeFileSync(new URL(`../assets/l10n/strings/${loc}.json`, import.meta.url), JSON.stringify(all[loc]));
console.log('locales', Object.keys(all).length, 'keys', Object.keys(all['en-US']).length);
