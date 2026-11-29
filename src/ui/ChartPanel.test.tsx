import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../data/api';
import ChartPanel from './ChartPanel';

vi.mock('../data/api', () => ({ api: vi.fn() }));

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

  it('provides explicit summary inputs and discloses that the embedded chart selection is not readable', () => {
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    expect(screen.getByRole('textbox', { name: 'Summary asset' })).toHaveValue('NVDA');
    expect(screen.getByRole('combobox', { name: 'Summary interval' })).toHaveValue('5m');
    expect(screen.getByRole('button', { name: /summarize market/i })).toBeEnabled();
    expect(document.querySelector('.chart-summary-action')).toHaveTextContent(/confirm they match the chart/i);
  });

  it('requests a summary for the selected explicit instrument and interval', async () => {
    vi.mocked(api).mockResolvedValue({ symbol:'TSLA', provider:'equity', exchange:'NASDAQ', timeframe:'15m', summary:'Historical trend summary.', verdict:'BULLISH', metrics:{latest_close:100,change_pct_window:1,observations:220, direction_score:2,signal_strength:'Moderate',short_term_trend:'Bullish',broader_trend:'Bearish',structure:'mixed',momentum_condition:'Mixed',multi_timeframe:{agreement:false,selected:{timeframe:'15m',verdict:'BULLISH',trend:'Bullish'},broader:{timeframe:'1d',observations:220,source:'Alpaca'}},sma20:99,sma50:98,sma100:95,sma200:90,ema9:99,ema20:98,ema50:97,rsi14:56,macd_histogram:1,stochastic14:60,roc10_pct:1,adx14:20,atr14:2,atr_pct:2,historical_volatility_pct_per_bar:1,volume_vs_20bar_average_pct:10,obv_trend:'rising',volume_trend:'rising',bollinger20:{middle:99,upper:103,lower:95},unusual_volume:false,support_resistance:{support:[95],resistance:[105]},breakout_level:{above:105,below:95},bullish_evidence:['positive momentum'],bearish_evidence:[],risk_factors:['technical uncertainty']},model:'deterministic rules',data_source:'Alpaca IEX',data_timestamp:'2026-11-29T00:00:00Z' });
    render(<ChartPanel market={{ symbol: 'NASDAQ:NVDA', provider: 'equity', timeframe: '5m' }}/>);
    fireEvent.change(screen.getByRole('textbox', { name: 'Summary asset' }), { target: { value: 'TSLA' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Summary interval' }), { target: { value: '15m' } });
    fireEvent.click(screen.getByRole('button', { name: /summarize market/i }));
    expect(await screen.findByText('Historical trend summary.')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/market-data/summary', expect.objectContaining({ method:'POST', body:expect.stringContaining('"symbol":"TSLA"') }));
    expect(api).toHaveBeenCalledWith('/market-data/summary', expect.objectContaining({ body:expect.stringContaining('"timeframe":"15m"') }));
  });
});
