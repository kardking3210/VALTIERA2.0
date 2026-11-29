import { useEffect, useRef, useState } from 'react';
import { BookOpen, LineChart, LoaderCircle } from 'lucide-react';
import { api } from '../data/api';

export type MarketProvider = 'crypto' | 'equity' | 'index' | 'forex' | 'futures' | 'commodities';
export type MarketTimeframe = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d' | '1w';
export type ChartMarket = { symbol: string; provider: MarketProvider; timeframe: MarketTimeframe };

const TV_INTERVAL: Record<MarketTimeframe, string> = { '1m': '1', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '4h': '240', '1d': 'D', '1w': 'W' };
const SUMMARY_INTERVALS: Record<MarketProvider, MarketTimeframe[]> = {
  crypto: ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'],
  equity: ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'],
  forex: ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'],
  index: ['1d', '1w'], futures: ['1d', '1w'], commodities: ['1d', '1w'],
};
const KNOWN_CURRENCIES = new Set('USD EUR GBP JPY CHF CAD AUD NZD CNY HKD SGD INR KRW MXN BRL ZAR SEK NOK DKK PLN TRY RUB AED SAR THB IDR PHP ILS CZK HUF'.split(' '));
const FOREX_EXCHANGES = new Set(['FX', 'FOREX', 'FOREXCOM', 'FX_IDC', 'OANDA', 'FXCM', 'SAXO', 'CAPITALCOM']);
const EQUITY_EXCHANGES = new Set(['NASDAQ', 'NYSE', 'NYSEARCA', 'NYSE ARCA', 'ARCA', 'AMEX', 'NYSEAMERICAN', 'NYSE AMERICAN']);
const CRYPTO_QUOTES = ['USDT', 'USDC', 'BUSD', 'FDUSD', 'TUSD', 'BTC', 'ETH', 'BNB', 'USD'];

export function inferMarketProvider(value: string): MarketProvider {
  const normalized = value.trim().toUpperCase();
  const parts = normalized.split(':');
  const exchange = parts.length > 1 ? parts[0] : '';
  const ticker = parts[parts.length - 1] || '';
  if (FOREX_EXCHANGES.has(exchange)) return 'forex';
  if (exchange === 'BINANCE') return 'crypto';
  if (ticker.includes('/')) {
    const [base, quote] = ticker.split('/');
    if (KNOWN_CURRENCIES.has(base) && KNOWN_CURRENCIES.has(quote)) return 'forex';
    if (CRYPTO_QUOTES.includes(quote)) return 'crypto';
  }
  if (/^[A-Z]{6}$/.test(ticker) && KNOWN_CURRENCIES.has(ticker.slice(0, 3)) && KNOWN_CURRENCIES.has(ticker.slice(3))) return 'forex';
  if (exchange === 'BINANCE' || CRYPTO_QUOTES.some(quote => ticker.length > quote.length && ticker.endsWith(quote))) return 'crypto';
  if (ticker.startsWith('^') || ['SPX', 'DJI', 'NDX', 'IXIC', 'VIX'].includes(ticker)) return 'index';
  return 'equity';
}

export const marketDataSymbol = (symbol: string, provider: MarketProvider) => {
  const parts = symbol.trim().split(':');
  const exchange = parts.length > 1 ? parts[0].toUpperCase() : '';
  let ticker = parts[parts.length - 1]?.toUpperCase() || '';
  if (provider === 'crypto' && exchange && exchange !== 'BINANCE') return '';
  if (provider === 'equity' && exchange && !EQUITY_EXCHANGES.has(exchange)) return '';
  if (provider === 'forex') {
    if (exchange && !FOREX_EXCHANGES.has(exchange)) return '';
    ticker = ticker.replace(/\s/g, '');
    if (/^[A-Z]{6}$/.test(ticker)) ticker = `${ticker.slice(0, 3)}/${ticker.slice(3)}`;
    return /^[A-Z]{3}\/[A-Z]{3}$/.test(ticker) ? ticker : '';
  }
  if (provider === 'crypto' && /^[A-Z0-9]+\/[A-Z0-9]+$/.test(ticker)) ticker = ticker.replace('/', '');
  if (provider === 'index') ticker = ({ SPX: '^GSPC', DJI: '^DJI', NDX: '^NDX', IXIC: '^IXIC', VIX: '^VIX' } as Record<string, string>)[ticker] || ticker;
  const validTicker = provider === 'equity'
    ? /^[A-Z0-9][A-Z0-9.]{0,15}$/.test(ticker)
    : provider === 'index'
      ? /^\^?[A-Z0-9][A-Z0-9._-]{0,19}$/.test(ticker)
      : provider === 'crypto'
        ? /^[A-Z0-9]{5,20}$/.test(ticker)
        : false;
  return validTicker ? ticker : '';
};

type Summary = {
  symbol: string; provider: string; exchange: string; timeframe: string; summary: string;
  verdict: string; metrics: Record<string, any>; model: string; data_source: string;
  data_timestamp: string; volume_available?: boolean;
};
const display = (value: unknown, digits = 2) => typeof value === 'number' && Number.isFinite(value)
  ? value.toLocaleString(undefined, { maximumFractionDigits: digits })
  : typeof value === 'string' ? value : 'Unavailable';

export default function ChartPanel({ market }: { market: ChartMarket }) {
  const mount = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [symbol, setSymbol] = useState('');
  const [timeframe, setTimeframe] = useState<MarketTimeframe>(market.timeframe);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const provider = inferMarketProvider(symbol);
  const availableIntervals = SUMMARY_INTERVALS[provider];

  useEffect(() => () => request.current?.abort(), []);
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

  const resetSummary = () => {
    request.current?.abort(); requestId.current++; setBusy(false); setSummary(null); setError('');
  };
  const updateSymbol = (value: string) => {
    resetSummary(); setSymbol(value);
    const nextProvider = inferMarketProvider(value);
    if (!SUMMARY_INTERVALS[nextProvider].includes(timeframe)) setTimeframe(SUMMARY_INTERVALS[nextProvider][0]);
  };
  const summarize = async () => {
    resetSummary();
    const ticker = marketDataSymbol(symbol, provider);
    if (!ticker) { setError('Enter a supported instrument, such as NVDA, BTCUSDT, or EUR/USD. Use BINANCE: before a crypto pair if its quote currency makes it ambiguous.'); return; }
    if (!availableIntervals.includes(timeframe)) { setError(`The selected interval is not available for ${provider} data. Choose one of the listed intervals.`); return; }
    const controller = new AbortController(); request.current = controller; const id = requestId.current;
    setBusy(true);
    const prefix = symbol.includes(':') ? symbol.trim().split(':')[0].toUpperCase() : '';
    const exchange = provider === 'crypto' ? 'BINANCE' : provider === 'forex' ? 'TWELVE DATA' : provider === 'equity' ? (EQUITY_EXCHANGES.has(prefix) ? prefix : 'NOT SPECIFIED') : 'FMP';
    try {
      const result = await api<Summary>('/market-data/summary', { method: 'POST', body: JSON.stringify({ symbol: ticker, provider, timeframe, exchange }), signal: controller.signal });
      if (id === requestId.current) setSummary(result);
    } catch (e) {
      if (!controller.signal.aborted && id === requestId.current) {
        const message = e instanceof Error ? e.message : 'Unable to summarize this market.';
        if (/ALPACA_API_KEY.*ALPACA_SECRET_KEY|ALPACA_SECRET_KEY.*ALPACA_API_KEY/i.test(message)) setError('Equity summaries need ALPACA_API_KEY and ALPACA_SECRET_KEY configured on the backend.');
        else if (/TWELVE_DATA_API_KEY/i.test(message)) setError('Forex summaries need TWELVE_DATA_API_KEY configured on the backend.');
        else if (/FMP_API_KEY/i.test(message)) setError('This index summary needs FMP_API_KEY configured on the backend.');
        else setError(message);
      }
    } finally { if (id === requestId.current) setBusy(false); }
  };

  return <section className="chart-panel chart-panel-large">
    <div className="chart-frame-large" aria-label="Interactive market chart">{!loaded && <div className="chart-loading" role="status">Loading interactive chart…</div>}<div ref={mount} className="tradingview-widget-container chart-embed-large" /></div>
    <div className="chart-chart-note">TradingView search, interval, indicators, drawing tools, volume, and symbol details are available in the chart toolbar.</div>
    <section className="chart-guide chart-guide-large" aria-labelledby="chart-guide-title"><div className="chart-guide-title"><BookOpen size={17}/><div><span className="eyebrow">HOW TO READ THIS CHART</span><h3 id="chart-guide-title">A quick guide</h3></div></div><div className="chart-guide-grid"><p><b>Each candle</b> shows open, high, low and close for the selected interval. Green closes are above the open; red closes are below.</p><p><b>Timeframe</b> controls the duration represented by each candle. Choose the summary interval to match the chart.</p><p><b>Volume</b> bars show activity for each interval. This chart is for research and does not submit orders.</p></div>
      <div className="chart-summary-action"><div className="chart-summary-copy"><span className="eyebrow">QUANTITATIVE MARKET SUMMARY</span><p>Enter the instrument shown in the chart and choose its interval. The matching data provider will be selected from the symbol format.</p>
        <div className="chart-summary-controls"><label>Chart instrument<input aria-label="Summary asset" value={symbol} onChange={event => updateSymbol(event.target.value)} placeholder="NVDA, BTCUSDT, or EUR/USD" autoComplete="off"/></label><label>Chart interval<select aria-label="Summary interval" value={timeframe} onChange={event => { resetSummary(); setTimeframe(event.target.value as MarketTimeframe); }}>{availableIntervals.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
        <small className="chart-summary-provider">Data provider: {provider === 'equity' ? 'Alpaca IEX equities' : provider === 'crypto' ? 'Binance Spot' : provider === 'forex' ? 'Twelve Data forex' : provider === 'index' ? 'FMP indices' : 'unsupported market class'}</small>
      </div><button className="research-action-button" type="button" onClick={() => void summarize()} disabled={busy}>{busy ? <LoaderCircle className="spin" size={15}/> : <LineChart size={15}/>} {busy ? 'Summarizing…' : 'Summarize market'}</button></div>
      {error && <div className="chart-summary-message" role="alert">{error}</div>}
      {summary && <div className="chart-verdict analysis-report" aria-live="polite">
        <section><div className="verdict-top"><div><span className="eyebrow">MARKET OVERVIEW</span><h3>{summary.symbol} · {summary.timeframe}</h3></div><span className={`verdict-chip ${summary.verdict.includes('BULLISH') ? 'up' : summary.verdict.includes('BEARISH') ? 'down' : 'neutral'}`}>{summary.verdict}</span></div><div className="verdict-metrics">{[['LATEST CLOSE',summary.metrics.latest_close],['CHANGE / WINDOW %',summary.metrics.change_pct_window],['EXCHANGE',summary.exchange],['OBSERVATIONS',summary.metrics.observations]].map(([label,value])=><div key={String(label)}><span>{String(label)}</span><b>{display(value)}</b></div>)}</div><small>{summary.data_source} · fetched {new Date(summary.data_timestamp).toLocaleString()} · closed candles{summary.volume_available === false ? ' · volume not provided by source' : ''}</small></section>
        <section><span className="eyebrow">QUANTITATIVE VERDICT</span><p className="rule-summary-text">{summary.summary}</p><p>RSI(14): {display(summary.metrics.rsi14)} · MACD histogram: {display(summary.metrics.macd_histogram)} · SMA 20: {display(summary.metrics.sma20)} · EMA 20: {display(summary.metrics.ema20)} · Historical volatility per bar: {display(summary.metrics.historical_volatility_pct_per_bar)}%</p></section>
        <section><span className="eyebrow">RISK ASSESSMENT</span><ul>{(summary.metrics.risk_factors as string[] || []).map(item => <li key={item}>{item}</li>)}</ul></section>
      </div>}
    </section>
  </section>;
}
