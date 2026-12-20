# asoapi-cli (`open-aso`)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-weld00-open-aso-ca78ca40/badge.svg)](https://www.tensorblock.co/mcp/servers/github-weld00-open-aso-ca78ca40)

**One command (or one natural-language prompt in Claude Code / Cursor / Codex) to tear down App Store & Google Play competitors, cluster 1–2★ user pain points, find breakout indie niches, and audit iOS 30/30/100 ASO metadata.**

[![npm version](https://img.shields.io/npm/v/asoapi-cli?color=1D4ED8&label=npm%20asoapi-cli)](https://www.npmjs.com/package/asoapi-cli) [![MIT License](https://img.shields.io/badge/License-MIT-0F172A)](./LICENSE) [![Node 20+](https://img.shields.io/badge/Node-%3E%3D20-0E7490)](./package.json) [![Powered by ASOAPI](https://img.shields.io/badge/Powered%20by-asoapi.dev-1D4ED8)](https://asoapi.dev) [![Daily Briefs](https://img.shields.io/badge/Daily%20Breakouts-GitHub%20Repo-B45309)](https://github.com/Weld00/daily-appstore-breakouts)

---

## Why asoapi-cli (`open-aso`)?

Most ASO tools lock basic competitor research behind **$99–$300/month** SaaS subscriptions and web dashboards your coding agent can't read.

`open-aso` gives you and your AI coding agent direct, live storefront intelligence with zero boilerplate:
- **Competitor 1–2★ Teardown (`teardown`)**: Pulls real 1–2★ reviews, clusters complaint themes (Paywall, Crashes, UI Regressions, Sync Bugs), highlights broken app versions, benchmarks Apple Search hints + Top-10 incumbent rating counts, and generates a ready-to-paste Cursor MVP prompt.
- **Indie Breakout Hunter (`hunt`)**: Scans Top Grossing charts for young, low-rating-count apps punching above their weight—and pairs the top hits with their 1–2★ pain points.
- **iOS 30/30/100 Optimizer (`optimize`)**: Strips duplicates across Title/Subtitle/Keywords, removes Apple free-indexed stopwords, normalizes CJK full-width commas, and enforces the 100-character budget.
- **Claude Code / Cursor / Codex Skill (`SKILL.md`)**: Auto-installs into `~/.claude/skills` and `~/.agents/skills`, plus outputs a 5-line `.cursor/mcp.json` for native MCP tool calls.

---

## 30-Second Quickstart

Requires **Node.js >= 20** (zero npm dependencies):

```bash
# 1. Claim 100 free non-expiring credits & install the Agent Skill
npx asoapi-cli init --install-skills

# 2. Tear down any competitor by App ID or name
npx asoapi-cli teardown 389801252 --country us

# 3. Hunt rising low-rating apps in Top Grossing
npx asoapi-cli hunt --country us --genre health-fitness --limit 5

# 4. Clean & pack your iOS 100-char keyword field
npx asoapi-cli optimize \
  --title "HabitFlow" \
  --subtitle "Daily Streak Tracker" \
  --keywords "habit, habits, tracker, daily, routine, free, app"
```

---

## Use via Natural Language in Claude Code, Cursor & Codex

Once initialized (`npx asoapi-cli init --install-skills` or connecting `https://asoapi.dev/mcp` in `.cursor/mcp.json`), just ask your agent:

- *"Run an open-aso teardown on `AnkiMobile` in the US App Store and tell me what 1–2 star users hate most."*
- *"Hunt the US Health & Fitness Top Grossing chart for apps under 1 year old with fewer than 5,000 ratings, and cluster their review complaints."*
- *"Optimize my iOS 30/30/100 metadata for an offline fasting timer."*

Want daily examples before running your own? Browse **[daily-appstore-breakouts](https://github.com/Weld00/daily-appstore-breakouts)** — auto-updated daily with fresh US App Store breakouts and verbatim 1–2★ complaints.

---

## Transparent Credits (No Subscription Trap)

- **Free starter (`npx asoapi-cli init`)**: **100 non-expiring credits** — enough for ~10 full competitor teardowns (`~7 cr` each) right out of the box.
- **Indie Pack (`$12` one-time)**: **2,000 non-expiring credits** (~280 full teardowns) when you want to scale across 20 App Store countries + Google Play. No monthly subscription required.

---

## Links

- **Website & No-Login Idea Swipe**: https://asoapi.dev/discover
- **Remote MCP & API Docs**: https://asoapi.dev/mcp · https://asoapi.dev/docs
- **Daily Auto-Updated Breakout Briefs**: https://github.com/Weld00/daily-appstore-breakouts
