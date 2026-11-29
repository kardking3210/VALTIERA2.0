import { useEffect, useRef, useState } from 'react';
import { BookOpen, LineChart, LoaderCircle } from 'lucide-react';
import { post } from '../data/api';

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
  return (provider === 'equity' ? /^[A-Z0-9][A-Z0-9.]{0,15}$/ : /^[A-Z0-9]+$/).test(ticker) ? ticker : '';
};
type Summary = { symbol: string; timeframe: string; summary: string; verdict: string; metrics: Record<string, unknown>; model: string; data_source: string; data_timestamp: string };

export default function ChartPanel({ market }: { market: ChartMarket }) {
  const mount = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [symbol, setSymbol] = useState(marketDataSymbol(market.symbol, market.provider));
  const [timeframe, setTimeframe] = useState<MarketTimeframe>(market.timeframe);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setSymbol(marketDataSymbol(market.symbol, market.provider)); setTimeframe(market.timeframe); setSummary(null); setError(''); }, [market]);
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
    setError(''); setSummary(null);
    if (!ticker) { setError('Enter a supported ticker for the selected data provider.'); return; }
    setBusy(true);
    try { setSummary(await post<Summary>('/market-data/summary', { symbol: ticker, provider: market.provider, timeframe })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to summarize this market.'); }
    finally { setBusy(false); }
  };

  return <section className="chart-panel chart-panel-large">
    <div className="chart-frame-large" aria-label="Interactive market chart">{!loaded && <div className="chart-loading" role="status">Loading interactive chart…</div>}<div ref={mount} className="tradingview-widget-container chart-embed-large" /></div>
    <div className="chart-chart-note">TradingView search, interval, indicators, drawing tools, volume, and symbol details are available in the chart toolbar. Set the summary ticker and interval below to match the chart view.</div>
    <section className="chart-guide chart-guide-large" aria-labelledby="chart-guide-title"><div className="chart-guide-title"><BookOpen size={17}/><div><span className="eyebrow">HOW TO READ THIS CHART</span><h3 id="chart-guide-title">A quick guide</h3></div></div><div className="chart-guide-grid"><p><b>Each candle</b> shows open, high, low and close for the selected interval. Green closes are above the open; red closes are below.</p><p><b>Timeframe</b> controls the duration of each candle and the history used in the summary.</p><p><b>Volume</b> bars show activity for each interval. This chart is for research and does not submit orders.</p></div>
      <div className="chart-summary-action"><div><span className="eyebrow">QUANTITATIVE MARKET SUMMARY</span><p>Fetch closed candles for an asset and interval, calculate trend, momentum, volatility and support/resistance metrics, then produce a concise verdict.</p>
        <div className="chart-summary-controls"><label>Summary asset<input aria-label="Summary asset" value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} placeholder="BTCUSDT"/></label><label>Summary interval<select aria-label="Summary interval" value={timeframe} onChange={e => setTimeframe(e.target.value as MarketTimeframe)}>{SUMMARY_INTERVALS[market.provider].map(value => <option key={value}>{value}</option>)}</select></label></div>
      </div><button className="research-action-button" type="button" onClick={() => void summarize()} disabled={busy || !symbol.trim()}>{busy ? <LoaderCircle className="spin" size={15}/> : <LineChart size={15}/>} {busy ? 'Summarizing…' : 'Summarize market'}</button></div>
      {error && <div className="chart-summary-message" role="alert">{error}</div>}
      {summary && <div className="chart-verdict" aria-live="polite"><div className="verdict-top"><span className="eyebrow">FINAL VERDICT / {summary.model}</span><span className={`verdict-chip ${summary.verdict === 'Bullish' ? 'up' : summary.verdict === 'Bearish' ? 'down' : 'neutral'}`}>{summary.verdict}</span></div><p className="rule-summary-text">{summary.summary}</p><div className="verdict-metrics">{[['LATEST CLOSE', summary.metrics.latest_close, ''], ['CHANGE / WINDOW', summary.metrics.change_pct_window, '%'], ['RSI (14)', summary.metrics.rsi14, ''], ['VOLATILITY / BAR', summary.metrics.sample_volatility_pct_per_bar, '%']].map(([label, value, suffix]) => <div key={String(label)}><span>{String(label)}</span><b>{typeof value === 'number' ? `${value.toFixed(2)}${suffix}` : '—'}</b></div>)}</div><small>{summary.symbol} · {summary.timeframe} · {summary.data_source} · sampled {new Date(summary.data_timestamp).toLocaleString()} · Historical summary, not a forecast or trade instruction.</small></div>}
    </section>
  </section>;
}
