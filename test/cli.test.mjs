import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, it } from 'node:test';
import {
  deriveCoreKeyword,
  formatCreditFooter,
  formatHuntMarkdown,
  formatTeardownMarkdown,
  isExplicitAppId,
  loadConfig,
  parseCliArgs,
  saveConfig,
} from '../src/lib.mjs';

describe('open-aso CLI & formatters', () => {
  it('parses subcommands, flags, and positional queries', () => {
    const parsed = parseCliArgs([
      'teardown',
      'Notion',
      'Calendar',
      '--country',
      'jp',
      '--out=out.md',
    ]);
    assert.equal(parsed.command, 'teardown');
    assert.equal(parsed.target, 'Notion Calendar');
    assert.equal(parsed.flags.country, 'jp');
    assert.equal(parsed.flags.out, 'out.md');

    const initParsed = parseCliArgs(['init', '--email', 'dev@test.com', '--install-skills']);
    assert.equal(initParsed.command, 'init');
    assert.equal(initParsed.flags.email, 'dev@test.com');
    assert.equal(initParsed.flags['install-skills'], true);
  });

  it('detects Apple numeric IDs, Google Play package names, and plain queries', () => {
    assert.deepEqual(isExplicitAppId('id389801252'), {
      isId: true,
      appId: '389801252',
      store: 'apple',
    });
    assert.deepEqual(isExplicitAppId('com.habitflow.app'), {
      isId: true,
      appId: 'com.habitflow.app',
      store: 'google_play',
    });
    assert.deepEqual(isExplicitAppId('habit tracker'), {
      isId: false,
      appId: '',
      store: undefined,
    });
    assert.equal(deriveCoreKeyword('HabitFlow: Daily Streak Tracker'), 'HabitFlow');
  });

  it('saves and loads config safely in a temporary directory', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'open-aso-test-'));
    const cfgPath = path.join(tmpDir, '.open-aso', 'config.json');
    saveConfig({ apiKey: 'aso_live_test123', email: 'dev@test.com' }, cfgPath);
    const loaded = loadConfig(cfgPath);
    assert.equal(loaded.apiKey, 'aso_live_test123');
    assert.equal(loaded.email, 'dev@test.com');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('formats teardown and hunt markdown reports cleanly without undefined fields', () => {
    const teardownMd = formatTeardownMarkdown({
      app: {
        appId: '123456789',
        name: 'FocusTimer Pro',
        developer: 'Solo Maker',
        averageRating: 4.1,
        ratingCount: 420,
        formattedPrice: 'Free',
        storeUrl: 'https://apps.apple.com/us/app/id123456789',
      },
      pain: {
        sampleSize: { negativeAnalyzed: 12 },
        themes: [
          {
            label: 'Aggressive Paywall & Pricing',
            count: 7,
            sharePercent: 58.3,
            sampleQuotes: [{ excerpt: 'Charged immediately after opening' }],
          },
        ],
        topPhrases: [{ phrase: 'free trial', count: 5 }],
        versionHotspots: [{ version: '2.1.0', negativeCount: 6 }],
        opportunityAngles: ['Offer transparent one-time unlock instead of forced weekly trials.'],
      },
      keywords: {
        term: 'FocusTimer',
        metrics: { hintRank: 2, totalHints: 10, exactTitleMatches: 3, top10MedianRatings: 1500, indieEntrantsInTop10: 4 },
        suggestions: ['focus timer', 'focus timer offline'],
      },
      metadataAudit: {
        optimizedKeywords: 'focus,timer,pomodoro,offline',
        optimizedLength: 27,
        savedChars: 12,
        remainingChars: 73,
      },
      country: 'us',
    });

    assert.ok(teardownMd.includes('# Competitor Teardown: FocusTimer Pro'));
    assert.ok(teardownMd.includes('Aggressive Paywall & Pricing | 58.3% | 7'));
    assert.ok(teardownMd.includes('## 5. Cursor / Claude Code MVP Prompt'));
    assert.ok(!teardownMd.includes('undefined'));

    const huntMd = formatHuntMarkdown({
      data: {
        scannedCount: 100,
        genre: { name: 'Health & Fitness' },
        items: [
          {
            rank: 42,
            appId: '987654321',
            name: 'SleepLog',
            developer: 'Jane Doe',
            indieLikelihood: 'high',
            ageDays: 95,
            averageRating: 4.2,
            ratingCount: 180,
            storeUrl: 'https://apps.apple.com/us/app/id987654321',
          },
        ],
      },
      painByAppId: new Map(),
      country: 'us',
      genre: 'health-fitness',
    });
    assert.ok(huntMd.includes('SleepLog'));
    assert.ok(formatCreditFooter(7, 10).includes('Running low!'));
  });

  it('prints CLI help and version cleanly', () => {
    const binPath = path.resolve(import.meta.dirname, '..', 'bin', 'open-aso.mjs');
    const helpOut = execFileSync(process.execPath, [binPath, '--help'], { encoding: 'utf8' });
    assert.ok(helpOut.includes('asoapi-cli v0.1.0'));
    assert.ok(helpOut.includes('teardown'));
    const verOut = execFileSync(process.execPath, [binPath, '--version'], { encoding: 'utf8' });
    assert.equal(verOut.trim(), 'asoapi-cli v0.1.0');
  });
});
