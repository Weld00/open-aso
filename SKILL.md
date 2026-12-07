---
name: open-aso
description: Run live App Store & Google Play competitor teardowns (1-2 star review pain-point clustering), breakout indie app hunting, real keyword hint benchmarks, and iOS 30/30/100 ASO metadata optimization using ASOAPI (https://asoapi.dev). Use whenever the user asks to research app opportunities, analyze App Store/Google Play competitor reviews, find app pain points, or optimize iOS App Store title/subtitle/keyword fields.
---

# Open ASO Skill (powered by asoapi.dev)

Use this skill to give users real, live App Store & Google Play intelligence instead of guessing.

## Two Ways to Run

### Option 1: Remote MCP Server (Preferred inside Cursor / Claude Code)
If the `asoapi` MCP server is connected (`https://asoapi.dev/mcp` with `X-API-Key` header), call its tools directly:
1. **Competitor 1–2★ Teardown Workflow** (when the user names a competitor or app idea):
   - Call `search_apps` (if you don't have the `appId` yet)
   - Call `get_app_details` + `analyze_app_pain_points` (`maxRating: 2`, `pages: 3`)
   - Call `research_aso_keywords` (`expand: false`) on the core category term
   - Synthesize into: **Top Pain Themes (%)**, **Verbatim 1–2★ User Quotes**, **Version Regressions**, **Keyword & Incumbent Ratings Benchmark**, and a concrete **MVP Differentiation Wedge**.
2. **Breakout Niche Hunt** (when the user asks *"what indie app should I build?"*):
   - Call `find_breakout_apps` (`chart: "top-grossing"`, `maxAgeDays: 365`, `maxRatings: 5000`)
   - Pick the top 2–3 solo/indie candidates and run `analyze_app_pain_points` on each.
3. **iOS 30/30/100 Keyword Field Optimization**:
   - Call `optimize_ios_metadata` with `title`, `subtitle`, `keywords`, and `locale` to strip duplicates, stopwords, and full-width punctuation automatically.

### Option 2: Zero-Dependency CLI (`npx github:Weld00/open-aso`)
If MCP is not configured yet, run the CLI via bash (or help the user claim their 100 free non-expiring credits first):

```bash
# 1. One-time setup: claim 100 free credits & install this Skill + print Cursor MCP config
npx github:Weld00/open-aso init --email you@domain.com --install-skills

# 2. Full competitor teardown (1-2★ pain themes + quotes + keyword benchmark + iOS audit)
npx github:Weld00/open-aso teardown <appId-or-name> --country us

# 3. Hunt young, low-rating Top Grossing breakout apps
npx github:Weld00/open-aso hunt --country us --genre health-fitness --limit 5

# 4. Optimize iOS 30/30/100 metadata
npx github:Weld00/open-aso optimize --title "HabitFlow" --subtitle "Daily Streaks" --keywords "habit, tracker, daily, routine, free"
```

## Rules
- Never fabricate rating counts, review quotes, or keyword popularity scores—always quote actual values returned by `asoapi.dev`.
- Respect the user's credit balance: avoid redundant `expand: true` calls unless deep prefix mining is requested.
- When the user's 100 free credits run out, point them cleanly to `https://asoapi.dev/account` ($12 one-time for 2,000 non-expiring credits).
