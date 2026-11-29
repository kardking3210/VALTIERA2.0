import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ChartPanel, { type ChartMarket } from './ChartPanel';

const post = vi.fn();
vi.mock('../data/api', () => ({ post: (...args: unknown[]) => post(...args) }));

function Harness() {
  const [market, setMarket] = useState<ChartMarket>({ symbol: 'BINANCE:BTCUSDT', provider: 'crypto', timeframe: '1h' });
  return <ChartPanel market={market} onMarketChange={setMarket}/>;
}

describe('chart synchronized market summary', () => {
  beforeEach(() => post.mockClear());
  it('uses the controlled chart symbol and timeframe in the summary request for three instruments', async () => {
    post.mockResolvedValue({
      symbol: 'BTCUSDT', provider: 'crypto', exchange: 'BINANCE', timeframe: '1h', summary: 'Historical data analyzed.', verdict: 'Neutral',
      metrics: { latest_close: 1, change_pct_window: 0, rsi14: 50, sample_volatility_pct_per_bar: 1, sma20: 1, sma50: 1, macd: 0, support: 1, resistance: 1, volume_vs_average_pct: 0, observations: 60 },
      model: 'rules', llm_status: 'UNCONFIGURED', data_source: 'Public', data_timestamp: new Date().toISOString(),
    });
    render(<Harness/>);
    expect(screen.getByLabelText('Chart instrument')).toHaveValue('BINANCE:BTCUSDT');
    expect(screen.getByText((_, element) => element?.tagName === 'P' && element.textContent?.includes('Instrument: BINANCE:BTCUSDT') === true)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/market-data/summary', { symbol: 'BTCUSDT', timeframe: '1h', provider: 'crypto', exchange: 'BINANCE' }));

    fireEvent.change(screen.getByLabelText('Chart instrument'), { target: { value: 'BINANCE:SOLUSDT' } });
    fireEvent.blur(screen.getByLabelText('Chart instrument'));
    fireEvent.change(screen.getByLabelText('Chart timeframe'), { target: { value: '15m' } });
    fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/market-data/summary', { symbol: 'SOLUSDT', timeframe: '15m', provider: 'crypto', exchange: 'BINANCE' }));

    fireEvent.change(screen.getByLabelText('Market data provider'), { target: { value: 'equity' } });
    fireEvent.change(screen.getByLabelText('Chart instrument'), { target: { value: 'NASDAQ:NVDA' } });
    fireEvent.blur(screen.getByLabelText('Chart instrument'));
    fireEvent.change(screen.getByLabelText('Chart timeframe'), { target: { value: '1d' } });
    fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/market-data/summary', { symbol: 'NVDA', timeframe: '1d', provider: 'equity', exchange: 'NASDAQ' }));
    const widgetConfig = document.querySelector('.tradingview-widget-container script')?.textContent;
    expect(widgetConfig).toContain('NASDAQ:NVDA');
    expect(widgetConfig).toContain('"allow_symbol_change":false');
    for (const ticker of ['TSLA', 'AAPL']) {
      fireEvent.change(screen.getByLabelText('Chart instrument'), { target: { value: `NASDAQ:${ticker}` } });
      fireEvent.blur(screen.getByLabelText('Chart instrument'));
      fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
      await waitFor(() => expect(post).toHaveBeenLastCalledWith('/market-data/summary', { symbol: ticker, timeframe: '1d', provider: 'equity', exchange: 'NASDAQ' }));
    }
    fireEvent.change(screen.getByLabelText('Chart instrument'), { target: { value: 'NYSE:BRK.B' } });
    fireEvent.blur(screen.getByLabelText('Chart instrument'));
    fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/market-data/summary', { symbol: 'BRK.B', timeframe: '1d', provider: 'equity', exchange: 'NYSE' }));
    expect(screen.queryByLabelText('Summary asset')).not.toBeInTheDocument();
  });

  it('does not silently strip an unsupported ticker format into a different provider symbol', async () => {
    render(<Harness/>);
    fireEvent.change(screen.getByLabelText('Chart instrument'), { target: { value: 'COINBASE:BTCUSD' } });
    fireEvent.blur(screen.getByLabelText('Chart instrument'));
    fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
    expect(await screen.findByText(/will not substitute another asset/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Market data provider'), { target: { value: 'futures' } });
    fireEvent.change(screen.getByLabelText('Chart instrument'), { target: { value: 'COMEX:GC1!' } });
    fireEvent.blur(screen.getByLabelText('Chart instrument'));
    fireEvent.click(screen.getByRole('button', { name: 'Summarize market' }));
    expect(await screen.findByText(/will not substitute another asset/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});
