import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App, { ModelExplanation } from './App';

vi.mock('./ChartPanel', () => ({ default: () => <div>Chart preview</div>, marketDataSymbol: (symbol: string) => symbol.split(':').pop()?.toUpperCase() || '' }));

describe('quantitative terminal navigation', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const candles = Array.from({ length: 60 }, (_, index) => ({ time: 1_790_000_000 + index * 3600, open: 100 + index, high: 102 + index, low: 99 + index, close: 101 + index, volume: 10 + index, close_time: 1_790_003_599_000 + index * 3600_000 }));
      const payload = url.includes('/market-data/history')
        ? { symbol: 'BTCUSDT', timeframe: '1d', source: 'Public Spot', provider_status: 'AVAILABLE', fetched_at: new Date().toISOString(), observations: candles.length, candles, sample_volatility_pct: 0.7, annualized_volatility_pct: 13.4 }
        : { status: 'DEVELOPMENT', database: 'OPERATIONAL', worker: 'OFFLINE', engines: {} };
      return new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }));
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('renders normalized explanations without raw payloads or internal fallback codes', () => {
    render(<ModelExplanation summary={{
      explanation_origin: 'Local template explanation',
      disclosure: 'Research only.',
      status: 'FALLBACK_NO_API_KEY',
      raw: { metrics: [1, 2, 3] },
      explanation: {
        executive_summary: 'Gradient Boosting analyzed 100 historical observations.',
        market_outlook: { direction: 'Bullish', note: 'Reported signal only.', predicted_return_pct: 0.5, predicted_price: null, signal_strength: null },
        model_performance: { observations: 100, training_observations: 75, testing_observations: 25, out_of_sample_accuracy_pct: 52, rmse: 0.01, rmse_unit: 'log-return units', mae: 0.008, mae_unit: 'log-return units', other_metrics: [] },
        model_configuration: { parameters: [], inputs: [] },
        key_findings: ['Holdout accuracy was 52%.'],
        risk_assessment: { limitations: ['One chronological holdout.'], uncertainty: 'Sample dependent.', predictive_value: 'Not demonstrated.' },
        final_assessment: { direction: 'Bullish', confidence_level: null, conclusion: 'Requires validation.' },
        technical_explanation: 'Five lagged returns were used.'
      }
    }} />);
    expect(screen.getByText('EXECUTIVE SUMMARY')).toBeInTheDocument();
    expect(screen.getByText('MODEL PERFORMANCE')).toBeInTheDocument();
    expect(screen.getByText('Out-of-sample directional accuracy')).toBeInTheDocument();
    expect(screen.getByText((_, element) => element?.tagName === 'B' && element.textContent === '52 %')).toBeInTheDocument();
    expect(screen.queryByText(/FALLBACK_NO_API_KEY|\[1,2,3\]|\[object Object\]/)).not.toBeInTheDocument();
    expect(screen.getByText((_, element) => element?.tagName === 'SMALL' && element.textContent?.startsWith('Local template explanation') === true)).toBeInTheDocument();
  });

  it('renders the public landing page with a terminal entry point', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Launch terminal/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Explore the terminal/i })).toBeInTheDocument();
  });

  it('opens the market terminal from the primary entry point', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Launch terminal/i }));
    expect(screen.getByRole('heading', { name: 'Market terminal' })).toBeInTheDocument();
    expect(screen.getByText('Chart preview')).toBeInTheDocument();
  });

  it('does not expose the removed overview page', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Launch terminal/i }));
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Markets/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Overview/i })).not.toBeInTheDocument();
  });

  it('prefills backtest history from completed public candles', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Launch terminal/i }));
    fireEvent.click(screen.getByRole('button', { name: /Backtesting/i }));
    expect(await screen.findByText(/60 completed candles/)).toBeInTheDocument();
    expect((screen.getByLabelText('Historical close prices') as HTMLTextAreaElement).value.split(', ')).toHaveLength(60);
  });
});
