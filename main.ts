import { runBars } from './vendor/makefun-bars.ts';
const SYM = 'CBBTC'; const MIC = 1000000n; const BPS = 10000n;
const CHUNK = 200n * MIC, PROBE = 228500000n, TRIM = 234n * MIC, REBUY = 231n * MIC, EXITCH = 100n * MIC, MAXCH = 5;
const cl: number[] = [], hi: number[] = [], lo: number[] = [], dp: number[] = [];
let emaF = 0, emaS = 0, entryBar: number | null = null, peakGain = 0, chunks = 0, filled = 0, lastProbe = -999;
let exiting = false, probe: 'idle' | 'bought' | 'retry' = 'idle', trim: 'idle' | 'sold' = 'idle';
function roc(n: number): number { return cl.length > n ? ((cl[cl.length - 1] - cl[cl.length - 1 - n]) / cl[cl.length - 1 - n]) * 10000 : 0; }
function range30(): number { const w = hi.slice(-30), l = lo.slice(-30); if (w.length < 30) return 9999; return ((Math.max(...w) - Math.min(...l)) / cl[cl.length - 1]) * 10000; }
function er30(): number { if (cl.length < 31) return 1; let s = 0; for (let k = cl.length - 30; k < cl.length; k++) s += Math.abs(cl[k] - cl[k - 1]); return s === 0 ? 1 : Math.abs(cl[cl.length - 1] - cl[cl.length - 31]) / s; }
function pureL(): number { const d = dp[dp.length - 1], c = cl[cl.length - 1]; return d / Math.sqrt(c); }
function pureLRise(): number { if (dp.length < 25) return 0; const now = pureL(), old = dp[dp.length - 25] / Math.sqrt(cl[cl.length - 25]); return old === 0 ? 0 : ((now - old) / old) * 10000; }
function qtyFor(state: any, notional: bigint): bigint { const s = state.symbols.get(SYM)!; const p = state.close(SYM)!; return (notional * 10n ** BigInt(s.qty_scale + s.price_scale)) / (p * 10n ** BigInt(state.hello.capital.quote_scale)); }
function buy(state: any, amt: bigint, id: string) { return [{ side: 'buy' as const, symbol: SYM, notional_quote_units: amt, max_slippage_bps: 12, client_id: id }]; }
function sellQty(state: any, q: bigint, id: string) { return [{ side: 'sell' as const, symbol: SYM, qty: q, max_slippage_bps: 100, client_id: id }]; }
await runBars({ onBatch(state, batch) {
  const i = state.seq - state.warmupBars; if (state.warmingUp || i >= 1439) return [];
  const bar = batch.bars.find((b: any) => b.symbol === SYM); const close = state.close(SYM); const depth = state.depthAt(SYM);
  if (!bar || close === null || depth === null) return [];
  cl.push(Number(close)); hi.push(Number(bar.h)); lo.push(Number(bar.l)); dp.push(Number(depth[0]));
  emaF = emaF === 0 ? Number(close) : (2 / 18) * Number(close) + (1 - 2 / 18) * emaF; emaS = emaS === 0 ? Number(close) : (2 / 43) * Number(close) + (1 - 2 / 43) * emaS;
  for (const f of batch.fills) { if (f.status !== 'filled') { if (f.client_id.startsWith('p') && f.side === 'buy') probe = 'retry'; if (f.client_id.startsWith('t')) trim = 'idle'; continue; } filled++;
    if (f.client_id.startsWith('e')) { chunks++; if (entryBar === null) entryBar = i; } else if (f.client_id.startsWith('p')) probe = 'bought';
    else if (f.client_id.startsWith('q')) { probe = 'idle'; lastProbe = i; } else if (f.client_id.startsWith('t')) trim = 'sold'; else if (f.client_id.startsWith('r')) trim = 'idle'; }
  const held = state.positions.get(SYM); const qty = held ? held.qty : 0n; const cost = held ? held.cost : 0n;
  if (qty === 0n) { entryBar = null; peakGain = 0; chunks = 0; exiting = false; }
  const val = qty === 0n ? 0n : state.value(SYM, qty); const gainUsd = val - cost; const gainBps = cost === 0n ? 0 : Number(((val - cost) * BPS) / cost);
  if (qty > 0n && gainBps > peakGain) peakGain = gainBps;
  const l1ok = range30() >= 57 && er30() >= 0.34; const l2ok = l1ok && emaF > emaS && roc(35) >= 51 && pureLRise() >= 10 && roc(10) < 79;
  const out: any[] = [];
  if (qty > 0n && probe === 'bought') { out.push(...sellQty(state, qty, `q${i}`)); return out; }
  if (qty > 0n && exiting) { const q = qtyFor(state, EXITCH); out.push(...sellQty(state, q < qty ? q : qty, `x${i}`)); return out; }
  if (qty > 0n) { if (gainBps <= -77 || (peakGain >= 30 && gainBps <= peakGain - 115)) { exiting = true; const q = qtyFor(state, EXITCH); out.push(...sellQty(state, q < qty ? q : qty, `x${i}`)); return out; }
    if (trim === 'sold') { if (state.cash >= REBUY) out.push(...buy(state, REBUY, `r${i}`)); return out; }
    if (trim === 'idle' && gainUsd >= 300n * MIC) { const q = qtyFor(state, TRIM); out.push(...sellQty(state, q < qty ? q : qty, `t${i}`)); return out; }
    if (entryBar !== null && i >= 220 && entryBar < 220 && i - entryBar >= 60 && gainUsd < 300n * MIC) { exiting = true; const q = qtyFor(state, EXITCH); out.push(...sellQty(state, q < qty ? q : qty, `x${i}`)); return out; }
    if (l2ok && chunks < MAXCH && state.cash >= CHUNK && state.weightRoom(SYM) >= CHUNK) { out.push(...buy(state, CHUNK, `e${i}-${chunks}`)); return out; }
    return out; }
  if (l2ok && state.cash >= CHUNK && state.weightRoom(SYM) >= CHUNK) { out.push(...buy(state, CHUNK, `e${i}-0`)); return out; }
  if (i >= 200 && filled < 20 && (probe === 'idle' || probe === 'retry') && i - lastProbe >= 12 && state.cash >= PROBE && state.weightRoom(SYM) >= PROBE) { probe = 'idle'; out.push(...buy(state, PROBE, `p${i}`)); return out; }
  return out; } });
