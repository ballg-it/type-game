# Changelog — Type Game

All notable changes to **Type Game** are documented in this file.

## [v1.5.0] — 2026-12-05
### Combat Overhaul, Settings Drawer, Mutators & PvP Clash

- **New**
  - **Functional Fever**: Combo 10+ reduces stamina drain by 30% and boosts Ult gain by +15%; Combo 20+ ignores elemental resistance (`< 1.0` clamped to `1.0`) and grants +15% damage.
  - **Speed-Crit (`⚡`)**: Completing a word (`len >= 2`) with 0 mistakes within `max(0.9, len * 0.24)s` triggers `×1.25` crit (`×1.35` for Airin).
  - **Elemental Weakness Side-Effects**: 🔥 Fire applies 2-tick Burn DoT; 💧 Water applies 4s Chill (`-20%` charge speed); 🌪️ Wind grants Gust (`+15` SP & `+5%` Ult).
  - **Elite Affixes & Combat Scrolls**: Elites roll 1 of 4 affixes (`armored`, `shifter`, `hasted`, `trapper`); Miaomi's Shop now stocks 3 typed mid-fight Scrolls (`ice`, `clean`, `surge`, max 2 held).
  - **Settings Drawer, Run Mutators, Endless Draft & Custom Word Pack**: Added `⚙️` Settings modal (BGM/SFX volume, Thock/Synth/Off keystrokes, Visual FX, Shake, Large Font, Haptics, Decoys, Parry Assist), toggleable Story/Boss Run Mutators (`+15% 💎` each), 2-card Endless Modifier Draft (`+25 🪙`), and Custom Word Pack modal (`📝` / `#pack=`).
  - **PvP Sabotage & Clash Word**: Landing Heavy attacks or reaching 10-combo sends a Trap/Stealth disruption; every 25s both players race a Clash Word (`+45` burst dmg & steal `+20%` Ult); added rematch series score & PvP shard rewards.
  - **Patch Notes System**: Added version badge modal (`#patchBtn` / `#patchModal`) with unread indicator.
- **Balance**
  - Gave **Airin** a real passive (`+15%` fast slot damage, `×1.35` Speed-Crit).
  - Added hero-specific Ultimates (Airin consumes counter buff for `×1.35` + resets enemy charge; Sola applies 3-tick Solar Burn + 6s Fire-infused slots) and partial Ult gauge refund on timeout (`progress × 40%`).
  - Expanded `DEF` defense word pool from 4 to 14 words per language and mixed `home`/`bottom` pools into regular encounters.
- **Polish**
  - Two-pass PixelFX layering (back/front around fighters), on-stage contracting parry timing ring, hero companions in PvP, Overlord BGM track + beat-synced stage pulse, Reduced Motion / flash-safe mode, and compressed SFX bus with BGM ducking.
- **Fixes**
  - Fixed `META.best` to record furthest floor reached (`1–7`) instead of fights cleared; added career `bestWpm`, `bestAcc`, `bossClears`, `pvp`, and `endlessByDiff` stats.
  - Strictly reset all hero perks in `startPvpFight()` for fair PvP.

## [v1.4.0] — 2026-12-05
### New Hero Sola (Solar Overload) & HUD v5 Polish

- **New**: Added playable hero **Sola** (`+25%` Heavy slot, `+20%` Ult gain) with painted poses, floating solar orb companion, and video Ultimate cutscene.
- **Polish**: Polished title screen grid alignment, combat HUD v5 layout, audio cues, and dynamic hero names in story dialogue.

## [v1.3.0] — 2026-12-04
### 4-Act Story, True Final Boss & Adaptive Training

- **New**: Added 4-Act Story Theater, True Final Boss (**Silent Overlord**), Endless Modifiers, and Adaptive Training with live Thai numeral hints.
- **Fixes**: Modularized CSS/JS files, added auto-save Continue Run, and fixed WPM & keyboard focus bugs.
