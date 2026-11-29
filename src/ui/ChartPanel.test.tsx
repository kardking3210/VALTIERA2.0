import { render, screen } from '@testing-library/react';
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

  it('does not summarize a stale symbol while the embedded widget exposes no chart events', () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    expect(screen.getByRole('button', { name: /summarize current chart/i })).toBeDisabled();
    expect(document.querySelector('.chart-summary-message')).toHaveTextContent(/does not expose its selected symbol or timeframe/i);
  });
});
