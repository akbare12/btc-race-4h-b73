# Apex-Ultra V8 V69 — BTC scalp race bot (btc-race-4h-20261129-1500)

Bot trading BTC 4h untuk make.fun btc-race-4h-20261129-1500: arsitektur 5-layer Apex-Ultra V8 — L1 anti-chop (range 30m + Kaufman ER), L2 trend + pure liquidity (EMA 17/42, ROC 35, pureL, anti-chase), L3 scale-in per-bar chunk $200, L4 stop 77 bps + trailing 115 bps dari peak + staged exit $100/bar, L5 quota engine (micro-probe $228.50 dengan cooldown 12 bar, trim/re-buy 234/231 saat gain ≥ $300, staged exit hold basi bentuk b42: entryBar < 220 dan dipegang ≥ 60 bar).

Jalankan dengan harness make.fun bars-replay/v1 (`main.ts` + `vendor/makefun-bars.ts`). Dev window 1440 bar; gate PnL > $0, ≥ 20 trade, max DD ≤ 25%.
