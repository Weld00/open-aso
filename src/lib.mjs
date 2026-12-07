import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_BASE_URL = (process.env.ASOAPI_BASE_URL || 'https://asoapi.dev').replace(/\/+$/, '');

export function getDefaultConfigPath() {
  return process.env.OPEN_ASO_CONFIG || path.join(os.homedir(), '.open-aso', 'config.json');
}

export function loadConfig(configPath = getDefaultConfigPath()) {
  try {
    if (!fs.existsSync(configPath)) return {};
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveConfig(data, configPath = getDefaultConfigPath()) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  try {
    fs.chmodSync(configPath, 0o600);
  } catch {
    // Windows / restricted FS fallback
  }
  return configPath;
}

export function resolveApiKey(flagKey, configPath = getDefaultConfigPath()) {
  const fromFlag = String(flagKey || '').trim();
  if (fromFlag) return fromFlag;
  const fromEnv = String(process.env.ASOAPI_KEY || '').trim();
  if (fromEnv) return fromEnv;
  const cfg = loadConfig(configPath);
  return String(cfg.apiKey || '').trim();
}

export function parseCliArgs(argv) {
  const flags = {};
  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      flags.help = true;
      continue;
    }
    if (arg === '--version' || arg === '-v') {
      flags.version = true;
      continue;
    }
    if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx !== -1) {
        const k = arg.slice(2, eqIdx);
        flags[k] = arg.slice(eqIdx + 1);
      } else {
        const k = arg.slice(2);
        if (k === 'install-skills' || k === 'no-pain' || k === 'with-pain') {
          flags[k] = true;
        } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
          flags[k] = argv[++i];
        } else {
          flags[k] = true;
        }
      }
      continue;
    }
    positionals.push(arg);
  }

  return {
    command: positionals[0] || '',
    target: positionals.slice(1).join(' ').trim(),
    positionals,
    flags,
  };
}

export function isExplicitAppId(input) {
  const clean = String(input || '').trim().replace(/^id/i, '');
  if (/^\d{6,}$/.test(clean)) return { isId: true, appId: clean, store: 'apple' };
  if (/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(String(input || '').trim())) {
    return { isId: true, appId: String(input).trim(), store: 'google_play' };
  }
  return { isId: false, appId: '', store: undefined };
}

export function deriveCoreKeyword(appName) {
  const cleaned = String(appName || '')
    .split(/[-:|–—]/)[0]
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 3);
  return words.join(' ').trim() || String(appName || '').trim();
}

export async function apiRequest(pathname, options = {}) {
  const { method = 'GET', apiKey, body, baseUrl = DEFAULT_BASE_URL } = options;
  const headers = {
    'User-Agent': 'open-aso/0.1.0 (+https://github.com/Weld00/open-aso)',
  };
  if (apiKey) headers['X-API-Key'] = apiKey;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  if (!res.ok) {
    const msg = json?.error?.message || text.slice(0, 200) || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.code = json?.error?.code;
    throw err;
  }
  return json;
}

export function formatTeardownMarkdown({ app, pain, keywords, metadataAudit, country }) {
  const lines = [];
  const name = app?.name || pain?.app?.name || `App ${app?.appId || pain?.app?.appId || ''}`;
  const appId = app?.appId || pain?.app?.appId || '';
  const developer = app?.developer || pain?.app?.developer || 'Unknown';
  const rating = app?.averageRating ?? pain?.app?.averageRating ?? 0;
  const ratingCount = app?.ratingCount ?? pain?.app?.ratingCount ?? 0;
  const price = app?.formattedPrice || (app?.price > 0 ? `$${app.price}` : 'Free');

  lines.push(`# Competitor Teardown: ${name}`);
  lines.push('');
  lines.push(`- **App ID:** \`${appId}\` · **Storefront:** \`${String(country || 'us').toUpperCase()}\``);
  lines.push(`- **Developer:** ${developer} · **Price:** ${price}`);
  lines.push(
    `- **Rating:** ${rating > 0 ? `${Number(rating).toFixed(2)}★` : 'Unrated'} across **${Number(ratingCount).toLocaleString()}** ratings`
  );
  if (app?.storeUrl) lines.push(`- **Store URL:** ${app.storeUrl}`);
  lines.push('');

  lines.push('## 1. 1–2★ User Pain-Point Clusters');
  lines.push('');
  const themes = Array.isArray(pain?.themes) ? pain.themes : [];
  if (themes.length === 0) {
    lines.push(
      `Analyzed **${pain?.sampleSize?.negativeAnalyzed ?? 0}** negative reviews in \`${String(country || 'us').toUpperCase()}\` — no major complaint clusters found in the current storefront feed.`
    );
  } else {
    lines.push('| Pain Theme | Share | Count | Top Verbatim Complaint |');
    lines.push('| --- | ---: | ---: | --- |');
    for (const t of themes.slice(0, 5)) {
      const quote = t.sampleQuotes?.[0]?.excerpt
        ? `"${String(t.sampleQuotes[0].excerpt).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ').slice(0, 120)}..."`
        : '—';
      lines.push(`| ${t.label} | ${t.sharePercent}% | ${t.count} | ${quote} |`);
    }
  }
  lines.push('');

  const topPhrases = Array.isArray(pain?.topPhrases) ? pain.topPhrases : [];
  if (topPhrases.length > 0) {
    lines.push(
      `**Recurring Complaint Phrases:** ${topPhrases
        .slice(0, 8)
        .map((p) => `\`${p.phrase}\` (${p.count}x)`)
        .join(', ')}`
    );
    lines.push('');
  }

  const hotspots = Array.isArray(pain?.versionHotspots) ? pain.versionHotspots : [];
  if (hotspots.length > 0) {
    lines.push(
      `**Version Regressions:** ${hotspots
        .slice(0, 5)
        .map((v) => `v${String(v.version).replace(/^v/i, '')} (${v.negativeCount} bad)`)
        .join(', ')}`
    );
    lines.push('');
  }

  const angles = Array.isArray(pain?.opportunityAngles) ? pain.opportunityAngles : [];
  if (angles.length > 0) {
    lines.push('## 2. Opportunity Wedges');
    lines.push('');
    for (const a of angles) {
      lines.push(`- ${a}`);
    }
    lines.push('');
  }

  if (keywords) {
    lines.push(`## 3. Keyword & Incumbent Benchmark (\`${keywords.term}\`)`);
    lines.push('');
    const m = keywords.metrics || {};
    lines.push(
      `- **Apple Search Autocomplete:** ${m.hintRank ? `Ranked #${m.hintRank} of ${m.totalHints} hints` : 'Not in top hints'} · **Exact Title Matches in Top 10:** ${m.exactTitleMatches ?? 0}`
    );
    lines.push(
      `- **Top-10 Median Ratings:** ${Number(m.top10MedianRatings ?? 0).toLocaleString()} · **Indie Entrants in Top 10:** ${m.indieEntrantsInTop10 ?? 0}`
    );
    if (Array.isArray(keywords.suggestions) && keywords.suggestions.length > 0) {
      lines.push(`- **Related Apple Search Hints:** ${keywords.suggestions.slice(0, 10).join(', ')}`);
    }
    lines.push('');
  }

  if (metadataAudit) {
    lines.push('## 4. Incumbent iOS 30/30/100 Metadata Audit');
    lines.push('');
    lines.push(`- **Optimized Keyword Seed (${metadataAudit.optimizedLength}/100 chars):** \`${metadataAudit.optimizedKeywords}\``);
    lines.push(
      `- **Characters Saved:** ${metadataAudit.savedChars} · **Remaining Budget:** ${metadataAudit.remainingChars} chars`
    );
    lines.push('');
  }

  const topPainLabel = themes[0]?.label || 'the bloated UX and pricing complaints';
  lines.push('## 5. Cursor / Claude Code MVP Prompt');
  lines.push('');
  lines.push('```text');
  lines.push(
    `Build a clean, single-purpose iOS alternative to "${name}" (appId ${appId}). Focus strictly on fixing "${topPainLabel}" without bloated onboarding or deceptive trial paywalls. Target real user pain phrases: ${(topPhrases.slice(0, 4).map((p) => p.phrase).join(', ') || 'simplicity, transparent pricing')}.`
  );
  lines.push('```');
  lines.push('');
  lines.push('---');
  lines.push('Generated via [open-aso](https://github.com/Weld00/open-aso) · Powered by [asoapi.dev](https://asoapi.dev)');

  return lines.join('\n');
}

export function formatHuntMarkdown({ data, painByAppId, country, genre }) {
  const lines = [];
  const items = Array.isArray(data?.items) ? data.items : [];
  lines.push(`# App Store Breakout Hunt — ${String(country).toUpperCase()} (${data?.genre?.name || genre || 'All'})`);
  lines.push('');
  lines.push(`Scanned Top ${data?.scannedCount ?? 100} Top Grossing apps · Matched **${items.length}** young/low-rating entrants.`);
  lines.push('');
  if (items.length === 0) {
    lines.push('No breakout apps matched your filters. Try relaxing `--genre all` or checking another country.');
    return lines.join('\n');
  }

  lines.push('| Rank | App | Developer | Indie Signal | Age | Rating (Count) | Top Pain Signal |');
  lines.push('| ---: | --- | --- | --- | ---: | --- | --- |');

  for (const item of items) {
    const pain = painByAppId.get(item.appId);
    const painStr = pain?.themes?.[0]
      ? `${pain.themes[0].label} (${pain.themes[0].sharePercent}%)`
      : 'Run `open-aso teardown`';
    const ageStr = typeof item.ageDays === 'number' ? `${item.ageDays}d` : 'N/A';
    const ratStr = `${item.averageRating > 0 ? item.averageRating.toFixed(2) : 'N/A'}★ (${Number(item.ratingCount || 0).toLocaleString()})`;
    lines.push(
      `| #${item.rank} | [${String(item.name).replace(/\|/g, '\\|')}](${item.storeUrl}) (\`${item.appId}\`) | ${String(item.developer).replace(/\|/g, '\\|')} | ${item.indieLikelihood} | ${ageStr} | ${ratStr} | ${painStr} |`
    );
  }
  lines.push('');
  lines.push(`Next step: \`npx github:Weld00/open-aso teardown ${items[0].appId} --country ${country}\``);
  return lines.join('\n');
}

export function formatCreditFooter(used, remaining) {
  if (used == null && remaining == null) return '';
  const remNum = typeof remaining === 'number' ? remaining : null;
  const lowNote =
    remNum !== null && remNum < 15
      ? ' — Running low! Top up 2,000 non-expiring credits for $12 at https://asoapi.dev/account'
      : ' (2,000 non-expiring credits = $12 at https://asoapi.dev/account)';
  return `\nCredits used: ${used ?? '?'} | Remaining: ${remaining ?? '?'}${lowNote}`;
}
