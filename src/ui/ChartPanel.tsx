import { useEffect, useRef, useState } from 'react';
import { BookOpen, LineChart, LoaderCircle } from 'lucide-react';
import { api } from '../data/api';

export type MarketProvider = 'crypto' | 'equity' | 'index' | 'forex' | 'futures' | 'commodities';
export type MarketTimeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';
export type ChartMarket = { symbol: string; provider: MarketProvider; timeframe: MarketTimeframe };

const TV_INTERVAL: Record<MarketTimeframe, string> = { '1m': '1', '5m': '5', '15m': '15', '1h': '60', '4h': '240', '1d': 'D', '1w': 'W' };
const SUMMARY_INTERVALS: Record<MarketProvider, MarketTimeframe[]> = {
  crypto: ['1m', '5m', '15m', '1h', '4h', '1d', '1w'], equity: ['1m', '5m', '15m', '1h', '4h', '1d', '1w'],
  index: ['1d', '1w'], forex: ['1d', '1w'], futures: ['1d', '1w'], commodities: ['1d', '1w'],
};
export const marketDataSymbol = (symbol: string, provider: MarketProvider) => {
  const parts = symbol.trim().split(':');
  if (provider === 'crypto' && parts.length > 1 && parts[0].toUpperCase() !== 'BINANCE') return '';
  if (provider === 'equity' && parts.length > 1 && !['NASDAQ', 'NYSE', 'NYSEARCA', 'NYSE ARCA', 'ARCA', 'AMEX', 'NYSEAMERICAN', 'NYSE AMERICAN'].includes(parts[0].toUpperCase())) return '';
  let ticker = parts[parts.length - 1]?.toUpperCase() || '';
  if (provider === 'crypto' && /^[A-Z0-9]+\/[A-Z0-9]+$/.test(ticker)) ticker = ticker.replace('/', '');
  if (provider === 'index') ticker = ({ SPX: '^GSPC', DJI: '^DJI', NDX: '^NDX', IXIC: '^IXIC', VIX: '^VIX' } as Record<string, string>)[ticker] || ticker;
  const validTicker = provider === 'equity'
    ? /^[A-Z0-9][A-Z0-9.]{0,15}$/.test(ticker)
    : provider === 'index'
      ? /^\^?[A-Z0-9][A-Z0-9._-]{0,19}$/.test(ticker)
      : /^[A-Z0-9]+$/.test(ticker);
  return validTicker ? ticker : '';
};
type Summary = { symbol: string; provider: string; exchange: string; timeframe: string; summary: string; verdict: string; metrics: Record<string, unknown>; model: string; data_source: string; data_timestamp: string };
const display = (value: unknown, digits = 2) => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: digits }) : typeof value === 'string' ? value : 'Unavailable';

export default function ChartPanel({ market }: { market: ChartMarket }) {
  const mount = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [symbol, setSymbol] = useState(marketDataSymbol(market.symbol, market.provider));
  const [timeframe, setTimeframe] = useState<MarketTimeframe>(market.timeframe);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const requestId = useRef(0);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => { request.current?.abort(); requestId.current++; setBusy(false); setSymbol(marketDataSymbol(market.symbol, market.provider)); setTimeframe(market.timeframe); setSummary(null); setError(''); }, [market.symbol, market.provider, market.timeframe]);
  useEffect(() => {
    const node = mount.current;
    if (!node) return;
    setLoaded(false); node.replaceChildren();
    const widget = document.createElement('div'); widget.className = 'tradingview-widget-container__widget';
    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'; script.async = true; script.type = 'text/javascript';
    script.innerHTML = JSON.stringify({ autosize: true, symbol: market.symbol, interval: TV_INTERVAL[market.timeframe], timezone: 'Asia/Kolkata', theme: 'dark', style: '1', locale: 'en', allow_symbol_change: true, hide_top_toolbar: false, calendar: false, details: true, hotlist: false, hide_side_toolbar: false, withdateranges: true, save_image: false, studies: ['Volume@tv-basicstudies'], support_host: 'https://www.tradingview.com' });
    node.append(widget, script);
    const observer = new MutationObserver(() => { const frame = node.querySelector('iframe'); if (frame) { frame.addEventListener('load', () => setLoaded(true), { once: true }); observer.disconnect(); } });
    observer.observe(node, { childList: true, subtree: true }); return () => observer.disconnect();
  }, [market.symbol, market.timeframe]);

  const summarize = async () => {
    const ticker = marketDataSymbol(symbol, market.provider);
    request.current?.abort(); const controller = new AbortController(); request.current = controller; const id = ++requestId.current;
    setError(''); setSummary(null);
    if (!ticker) { setError('Enter a supported ticker for the selected data provider.'); return; }
    setBusy(true);
    try { const result = await api<Summary>('/market-data/summary', { method: 'POST', body: JSON.stringify({ symbol: ticker, provider: market.provider, timeframe, exchange: market.symbol.includes(':') ? market.symbol.split(':')[0] : 'Not specified' }), signal: controller.signal }); if (id === requestId.current) setSummary(result); }
    catch (e) {
      if (!controller.signal.aborted && id === requestId.current) {
        const message = e instanceof Error ? e.message : 'Unable to summarize this market.';
        if (/ALPACA_API_KEY.*ALPACA_SECRET_KEY|ALPACA_SECRET_KEY.*ALPACA_API_KEY/i.test(message)) {
          setError('Equity summaries are temporarily unavailable. Configure Alpaca market-data credentials on the backend to enable analysis.');
        } else if (/FMP_API_KEY/i.test(message)) {
          setError('This market summary needs FMP historical-data access. Configure FMP_API_KEY on the backend to enable it.');
        } else setError(message);
      }
    }
    finally { if (id === requestId.current) setBusy(false); }
  };

  return <section className="chart-panel chart-panel-large">
    <div className="chart-frame-large" aria-label="Interactive market chart">{!loaded && <div className="chart-loading" role="status">Loading interactive chart…</div>}<div ref={mount} className="tradingview-widget-container chart-embed-large" /></div>
    <div className="chart-chart-note">TradingView search, interval, indicators, drawing tools, volume, and symbol details are available in the chart toolbar. Set the summary ticker and interval below to match the chart view.</div>
    <section className="chart-guide chart-guide-large" aria-labelledby="chart-guide-title"><div className="chart-guide-title"><BookOpen size={17}/><div><span className="eyebrow">HOW TO READ THIS CHART</span><h3 id="chart-guide-title">A quick guide</h3></div></div><div className="chart-guide-grid"><p><b>Each candle</b> shows open, high, low and close for the selected interval. Green closes are above the open; red closes are below.</p><p><b>Timeframe</b> controls the duration of each candle and the history used in the summary.</p><p><b>Volume</b> bars show activity for each interval. This chart is for research and does not submit orders.</p></div>
      <div className="chart-summary-action"><div><span className="eyebrow">QUANTITATIVE MARKET SUMMARY</span><p>Fetch closed candles for an asset and interval, calculate trend, momentum, volatility and support/resistance metrics, then produce a concise verdict.</p>
        <div className="chart-summary-controls"><label>Summary asset<input aria-label="Summary asset" value={symbol} onChange={e => { request.current?.abort(); requestId.current++; setBusy(false); setSummary(null); setError(''); setSymbol(e.target.value.toUpperCase()); }} placeholder="BTCUSDT"/></label><label>Summary interval<select aria-label="Summary interval" value={timeframe} onChange={e => { request.current?.abort(); requestId.current++; setBusy(false); setSummary(null); setError(''); setTimeframe(e.target.value as MarketTimeframe); }}>{SUMMARY_INTERVALS[market.provider].map(value => <option key={value}>{value}</option>)}</select></label></div><p className="chart-selection-limit">The embedded TradingView chart does not expose its current symbol or interval. These summary controls are the actual analysis inputs; confirm they match the chart.</p>
      </div><button className="research-action-button" type="button" onClick={() => void summarize()} disabled={busy || !symbol.trim()}>{busy ? <LoaderCircle className="spin" size={15}/> : <LineChart size={15}/>} {busy ? 'Summarizing…' : 'Summarize market'}</button></div>
      {error && <div className="chart-summary-message" role="alert">{error}</div>}
      {summary && <div className="chart-verdict analysis-report" aria-live="polite">
        <section><div className="verdict-top"><div><span className="eyebrow">SECTION A / MARKET OVERVIEW</span><h3>{summary.symbol} · {summary.timeframe}</h3></div><span className={`verdict-chip ${summary.verdict.includes('BULLISH') ? 'up' : summary.verdict.includes('BEARISH') ? 'down' : 'neutral'}`}>{summary.verdict}</span></div><div className="verdict-metrics">{[['LATEST CLOSE',summary.metrics.latest_close],['CHANGE / WINDOW %',summary.metrics.change_pct_window],['EXCHANGE',summary.exchange],['OBSERVATIONS',summary.metrics.observations]].map(([label,value])=><div key={String(label)}><span>{String(label)}</span><b>{display(value)}</b></div>)}</div><small>{summary.data_source} · fetched {new Date(summary.data_timestamp).toLocaleString()} · closed candles · {summary.model === 'deterministic rules' ? 'Deterministic explanation' : `Explanation: ${summary.model}`}</small></section>
        <section><span className="eyebrow">SECTION B / MARKET VERDICT</span><p className="rule-summary-text">{summary.summary}</p><p>Rule score: {display(summary.metrics.direction_score,0)} / ±5 · {String(summary.metrics.signal_strength)}. This is a transparent rule count, not a calibrated probability.</p></section>
        <section><span className="eyebrow">SECTION C / TREND ANALYSIS</span><div className="verdict-metrics">{[['SHORT TERM',summary.metrics.short_term_trend],['BROADER TIMEFRAME',summary.metrics.broader_trend],['PRICE STRUCTURE',summary.metrics.structure],['MOMENTUM',summary.metrics.momentum_condition],['TIMEFRAME AGREEMENT',(summary.metrics.multi_timeframe as any)?.agreement === null ? 'Unavailable' : (summary.metrics.multi_timeframe as any)?.agreement ? 'Aligned' : 'Conflicting']].map(([label,value])=><div key={String(label)}><span>{String(label)}</span><b>{display(value)}</b></div>)}</div><p>Selected interval: {display((summary.metrics.multi_timeframe as any)?.selected?.timeframe)} ({display((summary.metrics.multi_timeframe as any)?.selected?.verdict)}) · broader sample: {display((summary.metrics.multi_timeframe as any)?.broader?.timeframe)} ({display((summary.metrics.multi_timeframe as any)?.broader?.observations)} bars). {display((summary.metrics.multi_timeframe as any)?.broader?.source)}</p></section>
        <section><span className="eyebrow">SECTION D / TECHNICAL INDICATORS</span><div className="verdict-metrics">{[['SMA 20',summary.metrics.sma20],['SMA 50',summary.metrics.sma50],['SMA 100',summary.metrics.sma100],['SMA 200',summary.metrics.sma200],['EMA 9',summary.metrics.ema9],['EMA 20',summary.metrics.ema20],['EMA 50',summary.metrics.ema50],['RSI 14',summary.metrics.rsi14],['MACD HISTOGRAM',summary.metrics.macd_histogram],['STOCHASTIC 14',summary.metrics.stochastic14],['ROC 10 %',summary.metrics.roc10_pct],['ADX 14',summary.metrics.adx14],['ATR 14',summary.metrics.atr14],['ATR %',summary.metrics.atr_pct],['HIST. VOL / BAR %',summary.metrics.historical_volatility_pct_per_bar],['VOLUME VS AVG %',summary.metrics.volume_vs_20bar_average_pct],['OBV TREND',summary.metrics.obv_trend],['VOLUME TREND',summary.metrics.volume_trend]].map(([label,value])=><div key={String(label)}><span>{String(label)}</span><b>{display(value)}</b></div>)}</div><p>Bollinger bands · middle {display((summary.metrics.bollinger20 as any)?.middle)} / upper {display((summary.metrics.bollinger20 as any)?.upper)} / lower {display((summary.metrics.bollinger20 as any)?.lower)} · Volatility: {display(summary.metrics.volatility_condition)} · unusual volume: {summary.metrics.unusual_volume ? 'Yes' : 'No'}</p></section>
        <section><span className="eyebrow">SECTION E / SUPPORT & RESISTANCE</span><p>Support swing levels: {Array.isArray((summary.metrics.support_resistance as any)?.support) ? (summary.metrics.support_resistance as any).support.map((x:number)=>display(x)).join(' · ') : 'Unavailable'}</p><p>Resistance swing levels: {Array.isArray((summary.metrics.support_resistance as any)?.resistance) ? (summary.metrics.support_resistance as any).resistance.map((x:number)=>display(x)).join(' · ') : 'Unavailable'}</p><p>Breakout reference: above {display((summary.metrics.breakout_level as any)?.above)} · breakdown reference: below {display((summary.metrics.breakout_level as any)?.below)}. Levels use recent local pivots and prior 20-bar high/low, as labeled in the method.</p></section>
        <section className="evidence-columns"><div><span className="eyebrow">SECTION F / BULLISH EVIDENCE</span>{(summary.metrics.bullish_evidence as string[]).length ? <ul>{(summary.metrics.bullish_evidence as string[]).map(x=><li key={x}>{x}</li>)}</ul> : <p>No bullish evidence met the reporting rules.</p>}</div><div><span className="eyebrow">BEARISH EVIDENCE</span>{(summary.metrics.bearish_evidence as string[]).length ? <ul>{(summary.metrics.bearish_evidence as string[]).map(x=><li key={x}>{x}</li>)}</ul> : <p>No bearish evidence met the reporting rules.</p>}</div></section>
        <section><span className="eyebrow">SECTION G / RISK ASSESSMENT</span><ul>{(summary.metrics.risk_factors as string[]).map(x=><li key={x}>{x}</li>)}</ul></section>
        <section><span className="eyebrow">SECTION H / RESEARCH CONCLUSION</span><p>{summary.verdict} · {String(summary.metrics.short_term_trend)} short term, {String(summary.metrics.broader_trend).toLowerCase()} broader view, {String(summary.metrics.momentum_condition).toLowerCase()} momentum. Indicator availability depends on the number of returned candles. No future return is implied.</p><small>Active chart symbol/timeframe are not exposed by TradingView’s embedded widget. This analysis uses the explicit summary controls above; confirm they match the chart before interpreting it.</small></section>
      </div>}
    </section>
  </section>;
}
