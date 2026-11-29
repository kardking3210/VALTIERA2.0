import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { BookOpen, LoaderCircle, LineChart } from 'lucide-react';
import { post } from '../data/api';

export type MarketProvider = 'crypto' | 'equity' | 'index' | 'forex' | 'futures' | 'commodities';
export type MarketTimeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';
export type ChartMarket = { symbol: string; provider: MarketProvider; timeframe: MarketTimeframe };

const TV_INTERVAL: Record<MarketTimeframe, string> = { '1m': '1', '5m': '5', '15m': '15', '1h': '60', '4h': '240', '1d': 'D', '1w': 'W' };
const SUMMARY_INTERVALS: Record<MarketProvider, MarketTimeframe[]> = {
  crypto: ['1m', '5m', '15m', '1h', '4h', '1d', '1w'],
  equity: ['1m', '5m', '15m', '1h', '4h', '1d', '1w'], index: ['1d', '1w'],
  forex: ['1d', '1w'], futures: ['1d', '1w'], commodities: ['1d', '1w'],
};
export const marketDataSymbol = (symbol: string, provider: MarketProvider) => {
  const parts = symbol.trim().split(':');
  if (provider === 'crypto' && parts.length > 1 && parts[0].toUpperCase() !== 'BINANCE') return '';
  let ticker = parts[parts.length - 1]?.toUpperCase() || '';
  if (provider === 'crypto' && /^[A-Z0-9]+\/[A-Z0-9]+$/.test(ticker)) ticker = ticker.replace('/', '');
  return (provider === 'equity' ? /^[A-Z0-9][A-Z0-9.]{0,15}$/ : /^[A-Z0-9]+$/).test(ticker) ? ticker : '';
};
const EXCHANGE = (symbol: string) => symbol.includes(':') ? symbol.split(':')[0] : 'Not specified';

export default function ChartPanel({ market, onMarketChange }: { market: ChartMarket; onMarketChange: (market: ChartMarket) => void }) {
  const mount = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [summaryError, setSummaryError] = useState('');
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [symbolDraft, setSymbolDraft] = useState(market.symbol);
  const exchange = EXCHANGE(market.symbol);
  const providerLabel = { crypto: 'Crypto', equity: 'Equities', index: 'Indices', forex: 'Forex', futures: 'Futures', commodities: 'Commodities' }[market.provider];

  useEffect(() => { setSummary(null); setSummaryError(''); }, [market.symbol, market.provider, market.timeframe]);
  useEffect(() => { setSymbolDraft(market.symbol); }, [market.symbol]);

  useEffect(() => {
    const node = mount.current;
    if (!node) return;
    setLoaded(false);
    node.replaceChildren();
    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.async = true;
    script.type = 'text/javascript';
    script.innerHTML = JSON.stringify({
      autosize: true, symbol: market.symbol, interval: TV_INTERVAL[market.timeframe], timezone: 'Asia/Kolkata',
      theme: 'dark', style: '1', locale: 'en', allow_symbol_change: false, hide_top_toolbar: true,
      calendar: false, details: true, hotlist: false, hide_side_toolbar: false, withdateranges: true,
      save_image: false, studies: ['Volume@tv-basicstudies'], support_host: 'https://www.tradingview.com',
    });
    node.append(widget, script);
    const observer = new MutationObserver(() => {
      const frame = node.querySelector('iframe');
      if (frame) { frame.addEventListener('load', () => setLoaded(true), { once: true }); observer.disconnect(); }
    });
    observer.observe(node, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [market.symbol, market.timeframe]);

  const summarize = async () => {
    setSummaryBusy(true); setSummaryError(''); setSummary(null);
    try {
      const dataSymbol = marketDataSymbol(market.symbol, market.provider);
      if (!dataSymbol) throw new Error(`The chart ticker “${market.symbol}” does not map safely to a ${providerLabel} history symbol. Choose a provider-supported symbol; VALTIERA will not substitute another asset.`);
      const response = await post('/market-data/summary', { symbol: dataSymbol, timeframe: market.timeframe, provider: market.provider, exchange });
      setSummary(response);
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : 'Could not summarize market data.');
    } finally { setSummaryBusy(false); }
  };

  const update = (changes: Partial<ChartMarket>) => onMarketChange({ ...market, ...changes });
  const applySymbol = () => { const symbol = symbolDraft.trim().toUpperCase(); if (symbol) update({ symbol }); };
  const submitSymbolOnEnter = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === 'Enter') { event.preventDefault(); applySymbol(); } };
  return <section className="chart-panel chart-panel-large">
    <div className="chart-market-controls" aria-label="Chart instrument controls">
      <label>DATA PROVIDER<select aria-label="Market data provider" value={market.provider} onChange={event => {
        const provider = event.target.value as MarketProvider;
        const symbol = provider === 'crypto' ? 'BINANCE:BTCUSDT' : provider === 'equity' ? 'NASDAQ:AAPL' : provider === 'index' ? 'NSE:NIFTY' : provider === 'forex' ? 'FX:EURUSD' : provider === 'futures' ? 'COMEX:GC1!' : 'TVC:GOLD';
        const timeframe = SUMMARY_INTERVALS[provider].includes(market.timeframe) ? market.timeframe : '1d';
        onMarketChange({ ...market, provider, symbol, timeframe });
      }}><option value="crypto">Crypto · Binance history</option><option value="equity">US equities · Alpaca IEX</option><option value="index">Indices · feed unavailable</option><option value="forex">Forex · FMP history</option><option value="futures">Futures · FMP history</option><option value="commodities">Commodities · FMP history</option></select></label>
      <label>TRADINGVIEW SYMBOL<div className="chart-symbol-input"><input aria-label="Chart instrument" value={symbolDraft} onChange={event => setSymbolDraft(event.target.value.toUpperCase())} onKeyDown={submitSymbolOnEnter} onBlur={applySymbol} placeholder="Exchange:Symbol" spellCheck={false}/><button type="button" className="button-secondary" onClick={applySymbol}>Apply</button></div></label>
      <label>TIMEFRAME<select aria-label="Chart timeframe" value={market.timeframe} onChange={event => update({ timeframe: event.target.value as MarketTimeframe })}>{SUMMARY_INTERVALS[market.provider].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
    </div>
    <div className="chart-frame-large" aria-label="Interactive market chart">
      {!loaded && <div className="chart-loading" role="status">Loading interactive chart…</div>}
      <div ref={mount} className="tradingview-widget-container chart-embed-large" />
    </div>
    <div className="chart-chart-note">The controls above drive both the chart and the market summary. Provider history availability depends on symbol coverage and configured data entitlements.</div>
    <section className="chart-guide chart-guide-large" aria-labelledby="chart-guide-title"><div className="chart-guide-title"><BookOpen size={17}/><div><span className="eyebrow">HOW TO READ THIS CHART</span><h3 id="chart-guide-title">A quick guide</h3></div></div><div className="chart-guide-grid"><p><b>Each candle</b> shows open, high, low and close for the selected interval. Green closes are above the open; red closes are below.</p><p><b>Timeframe</b> controls the duration of each candle and the history used in the summary.</p><p><b>Volume</b> bars show activity for each interval. This chart is for research and does not submit orders.</p></div>
      <div className="chart-summary-action"><div><span className="eyebrow">QUANTITATIVE MARKET SUMMARY</span><p>Instrument: <b>{market.symbol}</b> · Exchange: <b>{exchange}</b> · Provider: <b>{providerLabel}</b> · Timeframe: <b>{market.timeframe}</b></p><p>Fetches completed historical candles for this instrument and calculates indicators from those observations.</p></div><button className="research-action-button" type="button" onClick={summarize} disabled={summaryBusy}>{summaryBusy ? <LoaderCircle size={15} className="spin"/> : <LineChart size={15}/>} {summaryBusy ? 'Analyzing market' : 'Summarize market'}</button></div>
      {summaryError && <div className="chart-summary-message" role="status">{summaryError}</div>}
      {summary && <div className="chart-verdict" aria-live="polite"><div className="verdict-top"><span className="eyebrow">MARKET SUMMARY / HISTORICAL SNAPSHOT</span><span className={`verdict-chip ${summary.verdict.toLowerCase() === 'bullish' ? 'up' : summary.verdict.toLowerCase() === 'bearish' ? 'down' : 'neutral'}`}>{summary.verdict}</span></div><p className="rule-summary-text">{summary.summary}</p><div className="verdict-metrics"><div><span>LATEST CLOSE</span><b>{summary.metrics.latest_close.toLocaleString(undefined, { maximumFractionDigits: 5 })}</b></div><div><span>CHANGE / WINDOW</span><b className={summary.metrics.change_pct_window >= 0 ? 'positive' : 'negative'}>{summary.metrics.change_pct_window >= 0 ? '+' : ''}{summary.metrics.change_pct_window.toFixed(2)}%</b></div><div><span>RSI (14)</span><b>{summary.metrics.rsi14.toFixed(1)}</b></div><div><span>VOLATILITY / BAR</span><b>{summary.metrics.sample_volatility_pct_per_bar.toFixed(3)}%</b></div><div><span>SMA 20 / 50</span><b>{summary.metrics.sma20.toPrecision(5)} / {summary.metrics.sma50.toPrecision(5)}</b></div><div><span>MACD</span><b>{summary.metrics.macd.toPrecision(5)}</b></div><div><span>SUPPORT / RESISTANCE</span><b>{summary.metrics.support.toPrecision(5)} / {summary.metrics.resistance.toPrecision(5)}</b></div><div><span>VOLUME VS 20-BAR AVG</span><b>{summary.metrics.volume_vs_average_pct === null ? 'Unavailable' : `${summary.metrics.volume_vs_average_pct.toFixed(1)}%`}</b></div><div><span>CLOSED CANDLES</span><b>{summary.metrics.observations}</b></div></div><small>{summary.symbol} · {summary.exchange} · {summary.provider} · {summary.timeframe} · {summary.data_source} · sampled {new Date(summary.data_timestamp).toLocaleString()}. Historical snapshot, not a forecast or trade instruction.</small></div>}
    </section>
  </section>;
}
