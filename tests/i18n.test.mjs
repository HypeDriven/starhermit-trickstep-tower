'use strict';

// Localization coverage: every string key the game uses exists in all nine
// shipped locales, placeholders match English, and content names (stages,
// lessons, challenges) resolve to translated text.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TUTORIALS, JOURNEY_COUNT, journeyStage, CHALLENGES, challengeLevel, dailyLevel, towerLevel } from '../src/content.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STRINGS = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/strings.json'), 'utf8'));
const LOCALES = ['en-US', 'en-GB', 'es-419', 'es-ES', 'de-DE', 'fr-FR', 'fr-CA', 'pt-BR', 'it-IT', 'fr-BE', 'de-BE', 'en-SG', 'en-HK', 'en-BQ', 'es-CO', 'de-IT', 'fr-IT', 'es-CL', 'es-AR', 'es-EC', 'ja-JP', 'nl-BE', 'zh-SG', 'nl-NL', 'fi-FI', 'sv-FI', 'id-ID', 'ms-SG', 'ta-SG', 'zh-HK', 'yue-HK', 'et-EE', 'vi-VN', 'de-BR', 'da-DE', 'lb-BE', 'eu-FR', 'oc-FR', 'oc-IT', 'ru-FI', 'eu-ES', 'gl-ES', 'ru-EE', 'su-ID', 'km-VN', 'co-FR', 'ca-FR', 'sl-IT', 'fur-IT', 'ca-IT', 'ca-ES', 'bew-ID'];
const EN = STRINGS['en-US'];

test('all nine locales ship every key with the same placeholders', () => {
  assert.deepEqual(Object.keys(STRINGS).sort(), [...LOCALES].sort());
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  for (const loc of LOCALES) {
    for (const k of Object.keys(EN)) {
      const v = STRINGS[loc][k];
      assert.ok(typeof v === 'string' && v.length, loc + ' missing ' + k);
      assert.equal(ph(v), ph(EN[k]), loc + ' placeholders differ for ' + k);
    }
  }
});

test('every t(key) used by the client exists in en-US', () => {
  const src = fs.readdirSync(path.join(ROOT, 'native'), { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith('.ts')).map(entry => 'native/' + entry.name).map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const used = new Set();
  for (const m of src.matchAll(/\bt\("([A-Za-z0-9]+)"(?!\s*\+)/g)) used.add(m[1]);
  for (const m of src.matchAll(/"(cap[A-Z][a-z]+|pal[A-Z][a-z]+)"/g)) used.add(m[1]);
  assert.ok(used.size > 100, 'scanned the engine client');
  // Keys built at runtime.
  for (const b of ['Music', 'Effects', 'Ambience', 'Voice']) used.add('bus' + b);
  for (const k of ['Goal', 'Move', 'Jump', 'Trick', 'Vanish', 'Floor', 'Hazards', 'Gears', 'Score', 'Pause']) { used.add('rule' + k); used.add('rule' + k + 'Text'); }
  for (const k of ['modeLearn', 'modeJourney', 'modeDaily', 'modeTower', 'modePractice', 'modeChallenge', 'modeScores']) for (const s of ['', 'Desc', 'Meta']) used.add(k + s);
  for (const k of ['achFirstClear', 'achGearMaster', 'achStreak3', 'achTowerTop', 'achCenturion']) { used.add(k); used.add(k + 'Desc'); }
  for (const k of ['Jump', 'Land', 'Gear', 'Death', 'Checkpoint', 'Spring', 'Win', 'Fail', 'Invalid', 'Reveal', 'Countdown', 'Go', 'Achievement']) used.add('cap' + k);
  for (const k of ['badgesTitle', 'badgesCount', 'badgeTrap', 'badgeExit', 'badgeTower', 'badgeUnlocked', 'trapSpring', 'trapMover', 'trapSpike', 'trapBelt', 'trapIce', 'trapStair', 'trapFigure',
    'lookTitle', 'lookPlain', 'lookScarf', 'lookCap', 'lookCrown', 'lookHalo', 'lookLocked', 'towerBtn', 'lvlTower', 'chLongfall', 'chLongfallDesc', 'chIce', 'chIceDesc']) used.add(k);
  for (const k of ['syncSynced', 'syncSaving', 'syncOffline', 'syncError', 'reasonExit', 'reasonMoveLimit', 'reasonTimeLimit',
    'boardDaily', 'boardJourney', 'boardChallenge', 'palDefault', 'palDeuteranopia', 'palProtanopia', 'palTritanopia', 'palMono',
    'reducedMotion', 'highContrast', 'largeText', 'leftHanded', 'haptics', 'savedLocalCasual', 'unrankedNoSubmit']) used.add(k);
  const missing = [...used].filter(k => EN[k] === undefined);
  assert.deepEqual(missing, []);
});

test('content names follow the language for every level', async () => {
  const { createLang } = await import('../src/lang.js');
  let dict = EN;
  const i18n = createLang((key, vars) => String(dict[key] ?? EN[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? String(vars[k]) : m)));
  const apply = (loc) => { dict = STRINGS[loc]; };
  const levels = [...TUTORIALS, ...Array.from({ length: JOURNEY_COUNT }, (_, i) => journeyStage(i)),
    ...CHALLENGES.map(c => challengeLevel(c.id)), dailyLevel(new Date(Date.UTC(2026, 9, 17))), towerLevel(new Date(Date.UTC(2026, 9, 17)))];
  apply('en-US');
  const english = levels.map(lv => i18n.levelName(lv));
  assert.deepEqual(english.slice(0, TUTORIALS.length), TUTORIALS.map(lv => lv.name), 'English names match the authored ones');
  assert.equal(english[TUTORIALS.length], journeyStage(0).name);
  for (const loc of LOCALES.filter(l => !l.startsWith('en'))) {
    apply(loc);
    levels.forEach((lv, i) => {
      const name = i18n.levelName(lv);
      assert.ok(name && name !== english[i], loc + ' leaves ' + lv.id + ' in English: ' + name);
    });
    for (const lv of TUTORIALS) assert.notEqual(i18n.lessonText(lv).text, lv.lesson, loc + ' lesson text ' + lv.id);
    for (const c of CHALLENGES) assert.notEqual(i18n.challengeText(c).desc, c.desc, loc + ' challenge ' + c.id);
  }
  apply('en-US');
});

