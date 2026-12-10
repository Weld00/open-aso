#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_BASE_URL,
  apiRequest,
  deriveCoreKeyword,
  formatCreditFooter,
  formatHuntMarkdown,
  formatTeardownMarkdown,
  getDefaultConfigPath,
  isExplicitAppId,
  loadConfig,
  parseCliArgs,
  resolveApiKey,
  saveConfig,
} from '../src/lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VERSION = '0.1.0';

function printHelp() {
  console.log(`asoapi-cli v${VERSION} — App Store & Google Play competitor teardown CLI + Agent Skill

USAGE:
  asoapi-cli init [--email you@domain.com] [--key aso_live_...] [--install-skills]
  asoapi-cli teardown <appId-or-name> [--country us] [--store apple|google_play] [--out report.md]
  asoapi-cli hunt [--country us] [--genre all|health-fitness|productivity|...] [--limit 5] [--no-pain] [--out hunt.md]
  asoapi-cli optimize --title "App Name" [--subtitle "Sub"] --keywords "k1, k2, k3" [--locale en-US]
  asoapi-cli usage

EXAMPLES:
  npx asoapi-cli init --install-skills
  npx asoapi-cli teardown 389801252 --country us
  npx asoapi-cli hunt --country us --genre health-fitness --limit 5
  npx asoapi-cli optimize --title "HabitFlow" --subtitle "Daily Streaks" --keywords "habit, tracker, daily, free, app"

Docs & MCP: ${DEFAULT_BASE_URL}/mcp`);
}

function installAgentSkills(forceAll = false) {
  const skillSrc = path.join(ROOT, 'SKILL.md');
  if (!fs.existsSync(skillSrc)) return [];
  const skillContent = fs.readFileSync(skillSrc, 'utf8');
  const installed = [];

  const targets = [
    { name: 'Claude Code', root: path.join(os.homedir(), '.claude'), dest: path.join(os.homedir(), '.claude', 'skills', 'open-aso', 'SKILL.md') },
    { name: 'Codex / Generic Agents', root: path.join(os.homedir(), '.agents'), dest: path.join(os.homedir(), '.agents', 'skills', 'open-aso', 'SKILL.md') },
  ];

  for (const t of targets) {
    if (forceAll || fs.existsSync(t.root)) {
      fs.mkdirSync(path.dirname(t.dest), { recursive: true });
      fs.writeFileSync(t.dest, skillContent, 'utf8');
      installed.push(`${t.name}: ${t.dest}`);
    }
  }
  return installed;
}

async function cmdInit(flags) {
  const configPath = getDefaultConfigPath();
  let apiKey = String(flags.key || '').trim();
  let email = String(flags.email || '').trim();
  let credits = null;

  if (!apiKey) {
    if (!email) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      try {
        email = (await rl.question('Enter your email to claim 100 free non-expiring ASOAPI credits: ')).trim();
      } finally {
        rl.close();
      }
    }
    if (!email || !email.includes('@')) {
      throw new Error('A valid email address (or existing --key aso_live_...) is required.');
    }
    const issued = await apiRequest('/v1/keys/issue', {
      method: 'POST',
      body: { email, label: 'open-aso-cli' },
    });
    apiKey = issued.apiKey;
    credits = issued.credits;
  } else {
    const usage = await apiRequest('/v1/account/usage', { apiKey });
    credits = usage?.account?.creditsBalance ?? null;
    email = usage?.account?.email || email;
  }

  saveConfig({ apiKey, email, baseUrl: DEFAULT_BASE_URL, updatedAt: new Date().toISOString() }, configPath);
  const installedSkills = installAgentSkills(Boolean(flags['install-skills']));

  console.log(`\nSaved ASOAPI key to ${configPath}`);
  if (credits !== null) {
    console.log(`Active non-expiring balance: ${credits} credits (enough for ~10 full competitor teardowns).`);
  }
  if (installedSkills.length > 0) {
    console.log('\nInstalled Agent Skill to:');
    for (const line of installedSkills) console.log(`  - ${line}`);
  } else {
    console.log('\nTip: run `npx asoapi-cli init --install-skills` to install SKILL.md into ~/.claude/skills and ~/.agents/skills.');
  }

  console.log(`\nCursor / Claude Code Remote MCP config (.cursor/mcp.json):
{
  "mcpServers": {
    "asoapi": {
      "url": "${DEFAULT_BASE_URL}/mcp",
      "headers": {
        "X-API-Key": "${apiKey}"
      }
    }
  }
}`);
}

async function cmdTeardown(target, flags) {
  if (!target) {
    throw new Error('Missing app ID or search query. Example: npx asoapi-cli teardown 389801252 --country us');
  }
  const apiKey = resolveApiKey(flags.key);
  if (!apiKey) {
    throw new Error('No ASOAPI key found. Run `npx asoapi-cli init` first to claim 100 free credits.');
  }

  const country = String(flags.country || 'us').toLowerCase();
  const explicitStore = flags.store === 'google_play' || flags.store === 'apple' ? flags.store : undefined;
  let totalUsed = 0;
  let lastRemaining = null;
  const track = (res) => {
    if (res?.credits) {
      totalUsed += Number(res.credits.used || 0);
      if (typeof res.credits.remaining === 'number') lastRemaining = res.credits.remaining;
    }
  };

  let appId;
  let store = explicitStore;
  const check = isExplicitAppId(target);
  if (check.isId) {
    appId = check.appId;
    store = store || check.store;
  } else {
    const searchRes = await apiRequest(
      `/v1/apps/search?term=${encodeURIComponent(target)}&country=${encodeURIComponent(country)}&store=${encodeURIComponent(store || 'apple')}&limit=1`,
      { apiKey }
    );
    track(searchRes);
    const first = searchRes?.items?.[0];
    if (!first?.appId) {
      throw new Error(`No matching app found for "${target}" in ${country.toUpperCase()}.`);
    }
    appId = first.appId;
    store = first.store || store || 'apple';
  }

  const storeQs = store ? `&store=${encodeURIComponent(store)}` : '';
  const [appRes, painRes] = await Promise.all([
    apiRequest(`/v1/apps/${encodeURIComponent(appId)}?country=${encodeURIComponent(country)}${storeQs}`, { apiKey }),
    apiRequest(`/v1/apps/${encodeURIComponent(appId)}/pain-points?country=${encodeURIComponent(country)}&pages=3&maxRating=2${storeQs}`, { apiKey }),
  ]);
  track(appRes);
  track(painRes);

  const app = appRes?.app || painRes?.app || { appId };
  const coreTerm = deriveCoreKeyword(app.name || target);

  let keywordsRes = null;
  try {
    keywordsRes = await apiRequest(
      `/v1/keywords/research?term=${encodeURIComponent(coreTerm)}&country=${encodeURIComponent(country)}&expand=false`,
      { apiKey }
    );
    track(keywordsRes);
  } catch {
    keywordsRes = null;
  }

  let metadataAudit = null;
  if (store !== 'google_play') {
    try {
      const seedHints = (keywordsRes?.suggestions || []).slice(0, 6).join(', ');
      const titleParts = String(app.name || '').split(/[-:|–—]/);
      const title = titleParts[0].trim().slice(0, 30) || String(app.name || 'App').slice(0, 30);
      const subtitle = (titleParts[1] || '').trim().slice(0, 30);
      if (seedHints) {
        const optRes = await apiRequest('/v1/aso/optimize-metadata', {
          method: 'POST',
          apiKey,
          body: { title, subtitle, keywords: seedHints, locale: 'en-US' },
        });
        track(optRes);
        metadataAudit = optRes;
      }
    } catch {
      metadataAudit = null;
    }
  }

  const md = formatTeardownMarkdown({ app, pain: painRes, keywords: keywordsRes, metadataAudit, country });
  if (flags.out) {
    fs.writeFileSync(flags.out, md + '\n', 'utf8');
    console.log(`Saved teardown report to ${flags.out}`);
  } else {
    console.log(md);
  }
  console.error(formatCreditFooter(totalUsed, lastRemaining));
}

async function cmdHunt(flags) {
  const apiKey = resolveApiKey(flags.key);
  if (!apiKey) {
    throw new Error('No ASOAPI key found. Run `npx asoapi-cli init` first to claim 100 free credits.');
  }
  const country = String(flags.country || 'us').toLowerCase();
  const genre = String(flags.genre || 'all').toLowerCase();
  const limit = Math.min(Math.max(Number(flags.limit || 5), 1), 20);
  const withPain = !flags['no-pain'];

  let totalUsed = 0;
  let lastRemaining = null;
  const track = (res) => {
    if (res?.credits) {
      totalUsed += Number(res.credits.used || 0);
      if (typeof res.credits.remaining === 'number') lastRemaining = res.credits.remaining;
    }
  };

  const data = await apiRequest(
    `/v1/charts/breakouts?country=${encodeURIComponent(country)}&genre=${encodeURIComponent(genre)}&chart=top-grossing&maxAgeDays=365&maxRatings=5000&limit=${limit}`,
    { apiKey }
  );
  track(data);

  const painByAppId = new Map();
  if (withPain && Array.isArray(data?.items)) {
    for (const item of data.items.slice(0, 2)) {
      try {
        const pain = await apiRequest(
          `/v1/apps/${encodeURIComponent(item.appId)}/pain-points?country=${encodeURIComponent(country)}&pages=2&maxRating=2`,
          { apiKey }
        );
        track(pain);
        painByAppId.set(item.appId, pain);
      } catch {
        // Non-fatal
      }
    }
  }

  const md = formatHuntMarkdown({ data, painByAppId, country, genre });
  if (flags.out) {
    fs.writeFileSync(flags.out, md + '\n', 'utf8');
    console.log(`Saved breakout hunt report to ${flags.out}`);
  } else {
    console.log(md);
  }
  console.error(formatCreditFooter(totalUsed, lastRemaining));
}

async function cmdOptimize(flags) {
  const apiKey = resolveApiKey(flags.key);
  if (!apiKey) {
    throw new Error('No ASOAPI key found. Run `npx asoapi-cli init` first to claim 100 free credits.');
  }
  const title = String(flags.title || '').trim();
  const subtitle = String(flags.subtitle || '').trim();
  const keywords = String(flags.keywords || '').trim();
  const locale = String(flags.locale || 'en-US').trim();
  if (!title || !keywords) {
    throw new Error('Missing --title or --keywords. Example: npx asoapi-cli optimize --title "HabitFlow" --keywords "habit, tracker, daily"');
  }

  const res = await apiRequest('/v1/aso/optimize-metadata', {
    method: 'POST',
    apiKey,
    body: { title, subtitle, keywords, locale },
  });

  console.log(`# iOS 30/30/100 Metadata Audit (${res.locale})`);
  console.log(`- Title (${res.limits.title.length}/30) | Subtitle (${res.limits.subtitle.length}/30)`);
  console.log(`- Optimized Keywords (${res.optimizedLength}/100): ${res.optimizedKeywords}`);
  console.log(`- Saved ${res.savedChars} chars · Remaining budget: ${res.remainingChars} chars`);
  if (Array.isArray(res.removedTokens) && res.removedTokens.length > 0) {
    console.log(`- Removed tokens: ${res.removedTokens.map((t) => `${t.token} (${t.reason})`).join(', ')}`);
  }
  if (Array.isArray(res.issues) && res.issues.length > 0) {
    console.log('- Issues:');
    for (const iss of res.issues) {
      console.log(`  - [${iss.severity}] ${iss.field}: ${iss.message}`);
    }
  }
  console.error(formatCreditFooter(res?.credits?.used, res?.credits?.remaining));
}

async function cmdUsage(flags) {
  const apiKey = resolveApiKey(flags.key);
  if (!apiKey) {
    throw new Error('No ASOAPI key found. Run `npx asoapi-cli init` first to claim 100 free credits.');
  }
  const res = await apiRequest('/v1/account/usage', { apiKey });
  const a = res?.account || {};
  console.log(`Account: ${a.email || 'Unknown'} (${a.keyPrefix || 'aso_live_...'})`);
  console.log(`Remaining credits: ${a.creditsBalance ?? '?'} (never expire)`);
  console.log(`Top up $12 for 2,000 credits: ${DEFAULT_BASE_URL}/account`);
}

async function main() {
  const parsed = parseCliArgs(process.argv.slice(2));
  if (parsed.flags.version) {
    console.log(`asoapi-cli v${VERSION}`);
    return;
  }
  if (parsed.flags.help || !parsed.command) {
    printHelp();
    return;
  }

  switch (parsed.command) {
    case 'init':
      await cmdInit(parsed.flags);
      break;
    case 'teardown':
      await cmdTeardown(parsed.target, parsed.flags);
      break;
    case 'hunt':
      await cmdHunt(parsed.flags);
      break;
    case 'optimize':
      await cmdOptimize(parsed.flags);
      break;
    case 'usage':
      await cmdUsage(parsed.flags);
      break;
    default:
      throw new Error(`Unknown command "${parsed.command}". Run \`npx asoapi-cli --help\` for usage.`);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
