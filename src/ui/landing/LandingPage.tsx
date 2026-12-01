import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import BlueprintReveal, { type BlueprintKind } from './BlueprintReveal';
import LiquidCursorLens from './LiquidCursorLens';
import { useClipPathReveals } from './useClipPathReveals';
import { useJellyScroll } from './useJellyScroll';
import ValtieraEmblem3D from './ValtieraEmblem3D';
import './landing.css';

type Props = {
  onExplore: () => void;
  onSignIn: () => void;
};

const TERMINAL_URL = 'https://valtiera-2-0.vercel.app/';

const FUNDAMENTAL_AREAS = [
  {
    num: '01',
    title: 'Market Data',
    detail: 'Structured historical OHLCV series across supported equities and cryptocurrency feeds with explicit provenance and sample diagnostics.',
  },
  {
    num: '02',
    title: 'Quantitative Modelling',
    detail: 'Deterministic stochastic volatility, implied volatility smiles, and latent-state regime inference built on transparent mathematical assumptions.',
  },
  {
    num: '03',
    title: 'Statistical Research',
    detail: 'Time-series estimation, mean-reversion half-life diagnostics, cointegration testing, and out-of-sample holdout validation.',
  },
  {
    num: '04',
    title: 'Strategy Simulation',
    detail: 'Historical backtesting with configurable capital, fee, and slippage parameters — measuring drawdown, exposure, and variance without return promises.',
  },
  {
    num: '05',
    title: 'Paper Execution',
    detail: 'Isolated simulated order workflows and portfolio risk accounting with zero live broker routing or custody.',
  },
];

const MODEL_CATEGORIES: {
  code: string;
  label: string;
  kind: BlueprintKind;
  category: string;
  models: string;
  summary: string;
  status: string;
}[] = [
  {
    code: 'SV-01',
    label: 'STOCHASTIC VOLATILITY',
    kind: 'stochastic',
    category: 'Stochastic Volatility',
    models: 'Heston Model · GARCH(1,1) Forecasting',
    summary:
      'Simulates coupled price and variance dynamics under mean-reverting stochastic volatility, alongside Gaussian GARCH(1,1) conditional variance persistence.',
    status: 'IMPLEMENTED IN TERMINAL',
  },
  {
    code: 'IV-02',
    label: 'IMPLIED VOLATILITY',
    kind: 'sabr',
    category: 'Implied Volatility',
    models: 'SABR Model (Stochastic Alpha Beta Rho)',
    summary:
      'Computes strike-dependent implied-volatility smiles via the Hagan lognormal approximation for scenario analysis across moneyness and skew.',
    status: 'IMPLEMENTED IN TERMINAL',
  },
  {
    code: 'HM-03',
    label: 'MARKET REGIME ANALYSIS',
    kind: 'hmm',
    category: 'Market Regime Analysis',
    models: 'Hidden Markov Models · Regime Transition Probabilities',
    summary:
      'Fits a two-state Gaussian Hidden Markov Model via deterministic Baum–Welch expectation-maximization to infer filtered posterior regime probabilities.',
    status: 'IMPLEMENTED IN TERMINAL',
  },
  {
    code: 'ML-04',
    label: 'MACHINE LEARNING & NLP',
    kind: 'ml',
    category: 'Machine Learning',
    models: 'Gradient Boosting · XGBoost · Random Forest · NLP Research',
    summary:
      'Evaluates boosted decision stumps on lagged log returns with chronological holdout reporting, alongside ongoing research into XGBoost, Random Forest, and financial NLP.',
    status: 'BOOSTING LIVE · XGBOOST / NLP IN RESEARCH',
  },
];

const MARKET_COVERAGE = [
  {
    asset: 'Equities',
    status: 'Supported',
    note: 'Historical equity series and OHLCV research feeds available inside the Market Terminal.',
  },
  {
    asset: 'Cryptocurrency',
    status: 'Supported',
    note: 'Public spot OHLCV series for historical volatility, regime, and backtest evaluation.',
  },
  {
    asset: 'Futures',
    status: 'Planned Integration',
    note: 'Term-structure and continuous-contract research support scheduled for upcoming terminal releases.',
  },
  {
    asset: 'Options',
    status: 'Planned Integration',
    note: 'Live option-chain quote surfaces for empirical SABR and Heston calibration (theoretical pricing & smiles currently active).',
  },
];

const SIMULATION_STAGES = [
  { step: '01', name: 'Historical Data Exploration', desc: 'Inspect completed candles, stationarity, and sample dispersion.' },
  { step: '02', name: 'Strategy Configuration', desc: 'Define model parameters, lookback windows, and signal lags.' },
  { step: '03', name: 'Historical Backtesting', desc: 'Replay deterministic rules across chronological observations.' },
  { step: '04', name: 'Model Evaluation', desc: 'Review out-of-sample error, convergence status, and assumptions.' },
  { step: '05', name: 'Risk Analysis', desc: 'Measure drawdown, exposure, and variance sensitivity.' },
  { step: '06', name: 'Paper Execution', desc: 'Stage simulated orders in an isolated paper ledger.' },
];

export default function LandingPage({ onExplore, onSignIn }: Props) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [introVisible, setIntroVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });

  useJellyScroll();
  useClipPathReveals();

  useEffect(() => {
    if (!introVisible) return;
    const timer = window.setTimeout(() => setIntroVisible(false), 620);
    return () => window.clearTimeout(timer);
  }, [introVisible]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.from('.vlt-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.vlt-sections',
          start: 'top 85%',
          once: true,
        },
      });
    });

    const refreshId = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      window.cancelAnimationFrame(refreshId);
      ctx.revert();
    };
  }, []);

  return (
    <div className="vlt-landing">
      {introVisible && (
        <div className="vlt-loader" aria-hidden="true">
          <img src="/images/valtiera-logo.png" alt="" className="vlt-loader-logo" />
          <span className="vlt-loader-caption">VALTIÉRA // INITIALIZING RESEARCH ENVIRONMENT</span>
        </div>
      )}

      {/* TOP NAVIGATION */}
      <header className="vlt-nav-wrap">
        <div className="vlt-nav">
          <a href="#top" className="vlt-brand" aria-label="VALTIÉRA home">
            <img src="/images/valtiera-logo.png" alt="" className="vlt-brand-img" />
            <span>VALTIÉRA</span>
          </a>

          <nav className="vlt-nav-links" aria-label="Primary navigation">
            <a href="#platform">Platform</a>
            <a href="#models">Quant Models</a>
            <a href="#research">Research</a>
            <a href="#about">About</a>
          </nav>

          <div className="vlt-nav-actions">
            <button type="button" className="vlt-btn-ghost" onClick={onSignIn}>
              Sign In
            </button>
            <button type="button" className="vlt-btn-terminal" onClick={onExplore}>
              Launch Terminal <ArrowUpRight size={14} />
            </button>
            <button
              type="button"
              className="vlt-mobile-toggle"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileMenuOpen(v => !v)}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="vlt-mobile-drawer">
            <a href="#platform" onClick={() => setMobileMenuOpen(false)}>Platform</a>
            <a href="#models" onClick={() => setMobileMenuOpen(false)}>Quant Models</a>
            <a href="#research" onClick={() => setMobileMenuOpen(false)}>Research</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
            <button
              type="button"
              className="vlt-btn-ghost"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignIn();
              }}
            >
              Sign In
            </button>
          </div>
        )}
      </header>

      <main id="top">
        {/* HERO SECTION */}
        <section className="vlt-hero" aria-label="Hero">
          <LiquidCursorLens variant="hero" />
          <div className="vlt-hero-bg-type" aria-hidden="true">
            <span>MATHEMATICS</span>
            <span>MODELS</span>
          </div>

          <div className="vlt-hero-grid">
            <div className="vlt-hero-copy">
              <div className="vlt-eyebrow">
                <span className="vlt-eyebrow-dot" />
                QUANTITATIVE INTELLIGENCE. ALGORITHMIC PRECISION.
              </div>

              <h1 className="vlt-hero-title">
                Markets are mathematical.
                <span className="vlt-serif-line">We build the models.</span>
              </h1>

              <p className="vlt-hero-desc">
                Research market behaviour through mathematical models, statistical methods and systematic strategy simulation.
              </p>

              <div className="vlt-hero-ctas">
                <button type="button" className="vlt-btn-primary" onClick={onExplore}>
                  Explore the terminal <ArrowRight size={15} />
                </button>
                <a
                  href={TERMINAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vlt-btn-outline"
                >
                  ENTER THE TERMINAL <ArrowUpRight size={14} />
                </a>
                <a href="#models" className="vlt-link-subtle">
                  Discover Quant Models <ArrowUpRight size={13} />
                </a>
              </div>
            </div>

            <div className="vlt-hero-emblem-col" data-clip="circle">
              <ValtieraEmblem3D variant="hero" className="vlt-hero-emblem" />
              <div className="vlt-emblem-caption">
                <span>DRAG TO ROTATE</span>
                <span>HOVER TO SCATTER</span>
              </div>
            </div>
          </div>

          <div className="vlt-hero-meta" data-jelly="text">
            <span>01 / MATHEMATICS</span>
            <span>02 / MARKET DATA</span>
            <span>03 / PAPER EXECUTION</span>
          </div>
        </section>

        <div className="vlt-sections">
          {/* POST-HERO BLUEPRINT TRANSITION */}
          <section className="vlt-blueprint-transition" data-clip="diagonal" aria-label="Geometric blueprint transition">
            <div className="vlt-blueprint-transition-inner" data-jelly="visual" data-jelly-parallax="0.035">
              <BlueprintReveal
                kind="hero-transition"
                code="BP-00 // DATUM"
                label="MATHEMATICAL CONSTRUCTION · V-AXIS"
                className="bp-frame-wide"
              />
            </div>
          </section>

          {/* 01. PRODUCT — FIVE FUNDAMENTAL AREAS */}
          <section id="platform" className="vlt-section vlt-platform">
            <div className="vlt-section-head vlt-reveal" data-jelly="text">
              <div>
                <span className="vlt-kicker">01 / RESEARCH ARCHITECTURE</span>
                <h2>
                  One structured environment.
                  <span className="vlt-serif-inline"> Five core disciplines.</span>
                </h2>
              </div>
              <p className="vlt-philosophy-note">
                Core principle: <strong>Research before execution.</strong> VALTIÉRA unifies data, models, statistical validation, and paper simulation without brokerage claims.
              </p>
            </div>

            <div className="vlt-areas-list" data-jelly="visual">
              {FUNDAMENTAL_AREAS.map(area => (
                <article key={area.num} className="vlt-area-row vlt-reveal">
                  <span className="vlt-area-num">{area.num}</span>
                  <h3>{area.title}</h3>
                  <p>{area.detail}</p>
                </article>
              ))}
            </div>
          </section>

          {/* 02. QUANTITATIVE MODELS — BLUEPRINT REVEAL */}
          <section id="models" className="vlt-section vlt-models">
            <LiquidCursorLens variant="models" />
            <div className="vlt-section-head vlt-reveal" data-jelly="text">
              <div>
                <span className="vlt-kicker">02 / QUANTITATIVE MODELS</span>
                <h2>Mathematics at the core.</h2>
              </div>
              <p className="vlt-section-sub">
                Each model family is formulated explicitly—reporting convergence, parameter assumptions, and out-of-sample diagnostics rather than opaque scores.
              </p>
            </div>

            <div className="vlt-models-grid" data-jelly="visual">
              {MODEL_CATEGORIES.map(item => (
                <article key={item.code} className="vlt-model-block vlt-reveal" data-clip="polygon">
                  <BlueprintReveal kind={item.kind} code={item.code} label={item.label} />
                  <div className="vlt-model-body">
                    <span className="vlt-model-status">{item.status}</span>
                    <h3>{item.category}</h3>
                    <div className="vlt-model-names">{item.models}</div>
                    <p>{item.summary}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* 03. MARKET RESEARCH COVERAGE */}
          <section id="research" className="vlt-section vlt-coverage">
            <div className="vlt-section-head vlt-reveal" data-jelly="text">
              <div>
                <span className="vlt-kicker">03 / MARKET COVERAGE</span>
                <h2>Study behaviour across markets.</h2>
              </div>
              <p className="vlt-section-sub">
                We distinguish active historical market feeds from planned asset-class integrations. No fabricated live quotes or simulated returns are displayed here.
              </p>
            </div>

            <div className="vlt-coverage-table" data-jelly="visual">
              {MARKET_COVERAGE.map((row, idx) => (
                <div key={row.asset} className="vlt-coverage-row vlt-reveal">
                  <span className="vlt-coverage-idx">0{idx + 1}</span>
                  <strong className="vlt-coverage-asset">{row.asset}</strong>
                  <span className={`vlt-coverage-badge ${row.status === 'Supported' ? 'is-live' : ''}`}>
                    {row.status}
                  </span>
                  <p className="vlt-coverage-note">{row.note}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 04. STRATEGY SIMULATION & RESEARCH PHILOSOPHY */}
          <section id="about" className="vlt-section vlt-simulation">
            <div className="vlt-section-head vlt-reveal" data-jelly="text">
              <div>
                <span className="vlt-kicker">04 / STRATEGY SIMULATION</span>
                <h2>Test the hypothesis. Measure the outcome.</h2>
              </div>
              <p className="vlt-section-sub">
                A disciplined six-stage workflow from historical series inspection to paper-only execution.
              </p>
            </div>

            <div className="vlt-pipeline" data-jelly="visual">
              {SIMULATION_STAGES.map(stage => (
                <div key={stage.step} className="vlt-pipeline-step vlt-reveal">
                  <span>{stage.step}</span>
                  <b>{stage.name}</b>
                  <p>{stage.desc}</p>
                </div>
              ))}
            </div>

            <div className="vlt-philosophy-band vlt-reveal" data-clip="diagonal">
              <div className="vlt-philosophy-lead">
                <div data-jelly="text">
                  <span className="vlt-kicker">05 / RESEARCH PHILOSOPHY</span>
                  <h2>
                    Evidence before
                    <span className="vlt-serif-inline"> execution.</span>
                  </h2>
                </div>
                <div className="vlt-philosophy-blueprint" data-jelly="visual" data-jelly-parallax="0.03" data-clip="polygon">
                  <BlueprintReveal
                    kind="philosophy"
                    code="BP-05 // AXIOMS"
                    label="SYMMETRY · INVARIANCE · PROOF"
                    className="bp-frame-philosophy"
                  />
                </div>
              </div>

              <div className="vlt-principles-col" data-jelly="text">
                <article>
                  <h4>MATHEMATICAL DISCIPLINE</h4>
                  <p>Use established mathematical and statistical frameworks to investigate market behaviour.</p>
                </article>
                <article>
                  <h4>SYSTEMATIC RESEARCH</h4>
                  <p>Evaluate assumptions through structured experimentation and model analysis.</p>
                </article>
                <article>
                  <h4>TRANSPARENT EVALUATION</h4>
                  <p>Focus on interpretable outputs, measurable results and simulated workflows.</p>
                </article>
              </div>
            </div>
          </section>

          {/* 05. PRODUCT TERMINAL SHOWCASE */}
          <section className="vlt-section vlt-terminal-entry vlt-reveal" data-jelly="visual" data-clip="fullscreen">
            <div className="vlt-terminal-card">
              <div className="vlt-terminal-copy">
                <span className="vlt-kicker">06 / VALTIÉRA 2.0 ENVIRONMENT</span>
                <h2>Research, brought together.</h2>
                <p>
                  All market feeds, mathematical engines, historical backtests, portfolio risk diagnostics, and paper-trading workflows live inside the VALTIÉRA Terminal.
                </p>
                <div className="vlt-terminal-actions">
                  <a
                    href={TERMINAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vlt-btn-primary"
                  >
                    ENTER THE TERMINAL <ArrowRight size={15} />
                  </a>
                  <button type="button" className="vlt-btn-outline" onClick={onExplore}>
                    Open Workspace Here <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
              <div className="vlt-terminal-spec">
                <div><span>WORKSPACES</span><b>Markets · Models · Backtest · Risk · Paper</b></div>
                <div><span>EXECUTION MODE</span><b>Paper-only simulation · Zero live routing</b></div>
                <div><span>ENVIRONMENT</span><b>valtiera-2-0.vercel.app</b></div>
              </div>
            </div>
          </section>

          {/* 06. FINAL PARTICLE RECONSTRUCTION & CTA */}
          <section className="vlt-section vlt-closing" data-clip="fullscreen">
            <div className="vlt-closing-emblem" data-jelly="visual" data-jelly-parallax="0.045">
              <ValtieraEmblem3D variant="closing" className="vlt-closing-3d" />
            </div>
            <div className="vlt-closing-copy vlt-reveal" data-jelly="text">
              <span className="vlt-kicker">VALTIÉRA</span>
              <h2>
                Research before
                <span className="vlt-serif-inline"> execution.</span>
              </h2>
              <p>Explore a more systematic approach to financial markets.</p>
              <div className="vlt-closing-actions">
                <button type="button" className="vlt-btn-primary" onClick={onExplore}>
                  Explore VALTIÉRA <ArrowRight size={15} />
                </button>
                <a
                  href={TERMINAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vlt-btn-outline"
                >
                  Launch Terminal <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* MINIMAL EUROPEAN RESEARCH FOOTER */}
      <footer className="vlt-footer">
        <div className="vlt-footer-inner">
          <a href="#top" className="vlt-brand">
            <img src="/images/valtiera-logo.png" alt="" className="vlt-brand-img" />
            <span>VALTIÉRA</span>
          </a>

          <nav className="vlt-footer-links" aria-label="Footer navigation">
            <a href="#platform">Platform</a>
            <a href="#models">Quant Models</a>
            <a href="#research">Research</a>
            <a href="#about">About</a>
            <a href={TERMINAL_URL} target="_blank" rel="noopener noreferrer">Terminal</a>
          </nav>

          <small className="vlt-footer-note">
            Quantitative research environment only. Historical simulations are not live performance or investment advice.
          </small>
        </div>
      </footer>
    </div>
  );
}
