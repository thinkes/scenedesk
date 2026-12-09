# 1978–2025 中国各省 GDP 47 年风云录

## Premise & Genre

A 34-second silent-narrator, acoustic-music-driven data cinema short (`data-chronicle`, commercial pacing, **60 fps**) tracing 47 years of China's provincial GDP rankings from Reform and Opening-up (1978) to 2025. Built to demonstrate how one verified JSON dataset (`shots/series.js`) drives a fluid three-act data story with zero external images and zero background hiss.

## Three-Act Structure

1. **Act I — Living Contrast Hook (`0.0 – 3.2 s`, `s01.js`, `kit.dataHook`)**: Opens visible from frame 0 with an immediate cognitive surprise (*"1978 年中国 GDP 第一省 / 既不是广东，也不是江苏"*) paired with three live count-up contrast stat cards (`3,679 亿` → `140.2 万亿` → `约 381 倍`) and rising ambient preview bars.
2. **Act II — 60 fps Liquid-Silk Horizontal Bar Chart Race (`3.2 – 27.2 s`, `s02.js`, `kit.barRace`)**: Directional `data-wipe` (`means: chapter`, why: sweep from premise into the live 47-year timeline) opens the top-10 provincial race across 15 tracked provinces grouped by 5 regional colors (华南 coral, 华东 cyan, 中西部 emerald, 华北 violet, 东北 slate). Monotone Cubic Hermite Spline (`PCHIP`) interpolation in log-space, 41-point analytic continuous rank gliding, uniform tabular `Barlow Semi Condensed` numerals, and a live bottom timeline scrubber rail deliver unbroken 60 fps flow with milestone cards surfacing cleanly at `1978`, `1993`, `2001`, `2010`, `2020`, and `2025`.
3. **Act III — Animated Rank-Trajectory Ribbon Finale (`27.2 – 34.0 s`, `s03.js`, `kit.bumpChart`)**: Directional `data-wipe` (`means: scale`, why: pull back from a single-year ranking to the 47-year geographic arc) sweeps smooth cubic-bezier rank ribbons with glowing comet-head dots for 8 emblematic provinces (`广东 #5→#1`, `江苏 #2→#2`, `山东 #4→#3`, `浙江 #12→#4`, `福建 #15→#8`, `四川 #6→#5`, `上海 #1→#9`, `辽宁 #3→#14`) alongside a clear closing insight card and source attribution.

## Camera, Light & Sound

- **Camera**: Locked razor-sharp tripod (zero sub-pixel scale shimmer) keeps crisp 1px horizontal bars, gridlines, and tabular numbers completely steady at 60 fps.
- **Light**: Clean neutral `day` lighting preserves dark fintech `#050a14` contrast and WCAG compliance on all typography.
- **Sound & Music**: Airy, uplifting acoustic `chrono-pulse` chamber score (`mood: bright`, `bed: null`, `-91 dB` digital-zero bed floor) built from real CC0 concert samples (bright upright piano melody, light wooden claves & tambourine clockwork, breathing acoustic cello, soaring climax violins, and crystalline glockenspiel accents on milestones) synced to a 108 BPM beat grid with zero low-end drone.

## Data Sources & Methodology

- Provincial and national nominal GDP figures (RMB 亿元) compiled from the National Bureau of Statistics of China (*China Statistical Yearbook*, 1978–2024 editions) and 2025 provincial statistical communiqués (2025 national GDP `1,401,879` 亿元; Guangdong `145,847` 亿元; Jiangsu `142,352` 亿元; Shandong `103,198` 亿元).
- Note on continuity: pre-1997 Sichuan figures reflect historical provincial jurisdiction (prior to Chongqing's 1997 elevation to direct-administered municipality), noted explicitly on screen in Act III.
