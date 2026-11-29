import { useEffect, useRef, useState } from 'react';
import { BookOpen, LineChart } from 'lucide-react';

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
  // Alpaca IEX is a US equity feed. Stripping a foreign exchange prefix can
  // silently turn (for example) LSE:VOD into the unrelated US ADR ticker VOD.
  if (provider === 'equity' && parts.length > 1 && !['NASDAQ', 'NYSE', 'NYSEARCA', 'NYSE ARCA', 'ARCA', 'AMEX', 'NYSEAMERICAN', 'NYSE AMERICAN'].includes(parts[0].toUpperCase())) return '';
  let ticker = parts[parts.length - 1]?.toUpperCase() || '';
  if (provider === 'crypto' && /^[A-Z0-9]+\/[A-Z0-9]+$/.test(ticker)) ticker = ticker.replace('/', '');
  return (provider === 'equity' ? /^[A-Z0-9][A-Z0-9.]{0,15}$/ : /^[A-Z0-9]+$/).test(ticker) ? ticker : '';
};
export default function ChartPanel({ market }: { market: ChartMarket }) {
  const mount = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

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
      theme: 'dark', style: '1', locale: 'en', allow_symbol_change: true, hide_top_toolbar: false,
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

  return <section className="chart-panel chart-panel-large">
    <div className="chart-frame-large" aria-label="Interactive market chart">
      {!loaded && <div className="chart-loading" role="status">Loading interactive chart…</div>}
      <div ref={mount} className="tradingview-widget-container chart-embed-large" />
    </div>
    <div className="chart-chart-note">TradingView search, interval, indicators, drawing tools, volume, and symbol details are available in the chart toolbar. Market data coverage and delay depend on TradingView and exchange entitlements.</div>
    <section className="chart-guide chart-guide-large" aria-labelledby="chart-guide-title"><div className="chart-guide-title"><BookOpen size={17}/><div><span className="eyebrow">HOW TO READ THIS CHART</span><h3 id="chart-guide-title">A quick guide</h3></div></div><div className="chart-guide-grid"><p><b>Each candle</b> shows open, high, low and close for the selected interval. Green closes are above the open; red closes are below.</p><p><b>Timeframe</b> controls the duration of each candle and the history used in the summary.</p><p><b>Volume</b> bars show activity for each interval. This chart is for research and does not submit orders.</p></div>
      <div className="chart-summary-action"><div><span className="eyebrow">QUANTITATIVE MARKET SUMMARY</span><p>Summaries will use the chart’s selected symbol and interval after native chart events are connected.</p></div><button className="research-action-button" type="button" disabled title="Requires the TradingView Advanced Charts library and an authorized market datafeed"><LineChart size={15}/> Summarize current chart</button></div>
      <div className="chart-summary-message" role="status">Summary is temporarily unavailable because the embedded chart does not expose its selected symbol or timeframe. VALTIERA will not send a request using a stale instrument. Connect the approved Advanced Charts library and market datafeed to enable this action.</div>
    </section>
  </section>;
}
