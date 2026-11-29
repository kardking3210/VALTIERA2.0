import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../data/api';
import ChartPanel, { inferMarketProvider, marketDataSymbol } from './ChartPanel';

vi.mock('../data/api', () => ({ api: vi.fn() }));

const marketSummary = (symbol: string, provider: string, timeframe: string) => ({
  symbol, provider, exchange: 'TEST', timeframe, summary: 'Historical technical summary.', verdict: 'NEUTRAL',
  metrics: { latest_close: 10, change_pct_window: 1, observations: 80, rsi14: 52, macd_histogram: 0.1, sma20: 9.9, ema20: 9.8, historical_volatility_pct_per_bar: 0.4, risk_factors: [] },
  model: 'deterministic rules', data_source: 'Test market data', data_timestamp: '2026-11-29T00:00:00Z', volume_available: true,
});

describe('TradingView chart and manual quantitative market summary', () => {
  it('preserves the embedded TradingView chart controls, dark theme, and details panel', () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    const config = document.querySelector('.tradingview-widget-container script')?.textContent || '';
    expect(config).toContain('"allow_symbol_change":true');
    expect(config).toContain('"hide_top_toolbar":false');
    expect(config).toContain('"hide_side_toolbar":false');
    expect(config).toContain('"details":true');
    expect(config).toContain('"theme":"dark"');
    expect(config).toContain('"symbol":"NASDAQ:NVDA"');
    expect(config).toContain('"interval":"5"');
  });

  it('offers manual instrument and timeframe inputs for the summary', () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    expect(screen.getByRole('textbox', { name: 'Summary asset' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Summary interval' })).toHaveValue('5m');
    expect(screen.getByRole('button', { name: /summarize market/i })).toBeEnabled();
  });

  it.each([
    ['NVDA', 'NVDA', 'equity', 'NOT SPECIFIED', '5m'],
    ['BINANCE:BTCUSDT', 'BTCUSDT', 'crypto', 'BINANCE', '1h'],
    ['EUR/USD', 'EUR/USD', 'forex', 'TWELVE DATA', '1d'],
  ])('routes %s through its matching backend data provider', async (entered, expectedSymbol, provider, exchange, timeframe) => {
    vi.mocked(api).mockResolvedValue(marketSummary(expectedSymbol, provider, timeframe));
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    fireEvent.change(screen.getByRole('textbox', { name: 'Summary asset' }), { target: { value: entered } });
    if (timeframe !== '5m') fireEvent.change(screen.getByRole('combobox', { name: 'Summary interval' }), { target: { value: timeframe } });
    fireEvent.click(screen.getByRole('button', { name: /summarize market/i }));
    expect(await screen.findByText('Historical technical summary.')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/market-data/summary', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ symbol: expectedSymbol, provider, timeframe, exchange }),
    }));
  });

  it.each([
    ['NVDA', 'equity', 'NVDA'], ['BTCUSDT', 'crypto', 'BTCUSDT'], ['BTC/USDT', 'crypto', 'BTCUSDT'], ['SOLUSDT', 'crypto', 'SOLUSDT'],
    ['EUR/USD', 'forex', 'EUR/USD'], ['GBPUSD', 'forex', 'GBP/USD'], ['^GSPC', 'index', '^GSPC'],
  ])('resolves %s to the %s market data symbol', (input, provider, expected) => {
    expect(inferMarketProvider(input)).toBe(provider);
    expect(marketDataSymbol(input, provider as any)).toBe(expected);
  });

  it('does not request data when the instrument format is invalid', async () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    fireEvent.change(screen.getByRole('textbox', { name: 'Summary asset' }), { target: { value: 'not a market' } });
    fireEvent.click(screen.getByRole('button', { name: /summarize market/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/enter a supported instrument/i);
    expect(api).not.toHaveBeenCalled();
  });
});
