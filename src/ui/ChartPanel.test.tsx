import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ChartPanel from './ChartPanel';

describe('native TradingView chart presentation', () => {
  it('restores TradingView controls, details panel, and removes the external control bar', () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    const config = document.querySelector('.tradingview-widget-container script')?.textContent || '';
    expect(config).toContain('"allow_symbol_change":true');
    expect(config).toContain('"hide_top_toolbar":false');
    expect(config).toContain('"hide_side_toolbar":false');
    expect(config).toContain('"details":true');
    expect(config).toContain('"symbol":"NASDAQ:NVDA"');
    expect(config).toContain('"interval":"5"');
    expect(screen.queryByLabelText('Chart instrument controls')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Market data provider')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Chart instrument')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Chart timeframe')).not.toBeInTheDocument();
  });

  it('removes independent ticker and interval inputs and keeps one summarize action', () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    expect(screen.queryByRole('textbox', { name: 'Summary asset' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Summary interval' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /summarize market/i })).toBeEnabled();
    expect(document.querySelector('.chart-summary-action')).toHaveTextContent(/automatically analyse the instrument currently displayed/i);
  });

  it('fails safely without requesting guessed market data when chart sync is unavailable', async () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    fireEvent.click(screen.getByRole('button', { name: /summarize market/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/automatic chart synchronization is not available/i);
  });
});
