"""Normalize quantitative outputs into factual, readable model explanations."""
from __future__ import annotations

ENGINE_NAMES = {
    "arima": "ARIMA Forecast", "garch": "GARCH Volatility Forecast", "heston": "Heston Stochastic Volatility",
    "sabr": "SABR Implied Volatility", "market_regime": "Two-State Hidden Markov Regime Model",
    "kalman_filter": "Kalman Filter", "ornstein_uhlenbeck": "Ornstein–Uhlenbeck Process",
    "moving_average": "Moving Average Crossover", "rsi": "Relative Strength Index",
    "macd": "Moving Average Convergence Divergence", "bollinger": "Bollinger Bands",
    "monte_carlo": "Monte Carlo Scenario Simulation", "black_scholes": "Black–Scholes Option Valuation",
    "volatility_options": "Options and Volatility Analysis", "cross_asset": "Cross-Asset Relationship Analysis",
    "pairs_trading": "Pairs Trading Diagnostics", "gradient_boosting": "Gradient Boosting Holdout Model",
    "vwap": "Volume-Weighted Average Price", "statistical_arbitrage": "Statistical Arbitrage Diagnostics",
    "mean_reversion": "Z-Score Mean Reversion", "momentum": "Momentum and Trend Analysis",
    "volatility_breakout": "Volatility Breakout Analysis",
}

# label, key, unit; values remain numeric in the response and are not rescaled.
METRIC_FIELDS = {
    "arima": [("ARIMA order", "order", "p, d, q"), ("Forecast horizon", "forecast_steps", "observations"), ("Forecast return", "forecast_return_pct", "%"), ("Forecast price", "forecast_price", "price units"), ("95% conditional price interval", "confidence_95_price_interval", "price units"), ("AIC", "aic", "AIC"), ("Fit converged", "converged", "")],
    "garch": [("Omega", "omega_percent_squared", "%²/bar"), ("Alpha", "alpha", "dimensionless"), ("Beta", "beta", "dimensionless"), ("Current annualized conditional volatility", "conditional_volatility_pct", "%/year"), ("Next-observation volatility", "next_observation_volatility_pct", "%/bar"), ("Next annualized volatility", "annualized_next_volatility_pct", "%/year"), ("Persistence", "persistence", "ratio"), ("Log likelihood", "log_likelihood", "")],
    "heston": [("Calibration status", "calibration_status", ""), ("Current annualized volatility", "current_annualized_volatility_pct", "%/year"), ("Initial variance", "v0", "annual variance"), ("Long-run annualized volatility", "long_run_annualized_volatility_pct", "%/year"), ("Long-run variance", "theta", "annual variance"), ("Mean-reversion speed", "mean_reversion_speed", "per year"), ("Volatility of variance", "volatility_of_variance", "annualized"), ("Return/variance correlation", "return_variance_correlation", "correlation"), ("Scenario horizon", "forecast_horizon_observations", "observations"), ("Scenario paths", "scenario_paths", "paths"), ("Terminal price scenario 5th percentile", "terminal_price_p05", "price units"), ("Terminal price scenario median", "terminal_price_median", "price units"), ("Terminal price scenario 95th percentile", "terminal_price_p95", "price units")],
    "sabr": [("Forward input", "forward", "price units"), ("Expiry", "expiry_years", "years"), ("Alpha", "alpha", "volatility scale"), ("Beta", "beta", "dimensionless"), ("Rho", "rho", "correlation"), ("Nu", "nu", "volatility of volatility"), ("Calibration", "calibration_status", "")],
    "market_regime": [("Current regime", "regime", ""), ("Current state probabilities", "state_posterior", "probability"), ("Annualized sample volatility", "annualized_volatility", "fraction/year"), ("Calm-state annualized volatility", "state_annualized_volatility", "fraction/year"), ("High-volatility-state annualized volatility", "state_annualized_volatility", "fraction/year"), ("Estimated regime durations", "estimated_duration_observations", "bars")],
    "kalman_filter": [("Filtered price level", "filtered_price", "price units"), ("Latest innovation z-score", "latest_innovation_z_score", "standard deviations"), ("Filtered-state standard error", "state_standard_error_log", "log-price units"), ("Process variance", "process_variance", "log-price variance"), ("Observation variance", "observation_variance", "log-price variance"), ("Signal", "signal_direction", "")],
    "ornstein_uhlenbeck": [("Discrete autoregressive coefficient", "discrete_phi", "ratio"), ("Estimated equilibrium", "equilibrium_price", "price units"), ("Mean-reversion speed", "mean_reversion_speed_per_observation", "per observation"), ("Half-life", "half_life_observations", "observations"), ("Fit R-squared", "fit_r_squared", "ratio"), ("Current equilibrium z-score", "current_equilibrium_z_score", "standard deviations")],
    "moving_average": [("Average type", "average_type", ""), ("Fast-window length", "fast_window", "observations"), ("Slow-window length", "slow_window", "observations"), ("Fast average", "fast_average", "price units"), ("Slow average", "slow_average", "price units"), ("Signal", "signal_direction", "")],
    "rsi": [("Lookback window", "window", "observations"), ("RSI", "rsi", "index points"), ("Oversold threshold", "oversold_threshold", "index points"), ("Overbought threshold", "overbought_threshold", "index points"), ("Signal", "signal_direction", "")],
    "macd": [("Fast window", "fast_window", "observations"), ("Slow window", "slow_window", "observations"), ("Signal window", "signal_window", "observations"), ("MACD", "macd", "price units"), ("Signal line", "signal_line", "price units"), ("Histogram", "histogram", "price units"), ("Trend", "signal_direction", "")],
    "bollinger": [("Lookback window", "window", "observations"), ("Band width multiplier", "deviations", "standard deviations"), ("Latest z-score", "z_score", "standard deviations"), ("Lower band", "lower_band", "price units"), ("Middle band", "rolling_mean", "price units"), ("Upper band", "upper_band", "price units"), ("Signal", "signal_direction", "")],
    "monte_carlo": [("Scenario horizon", "horizon_observations", "bars"), ("Simulation paths", "simulations", "paths"), ("Sample mean log return", "sample_mean_log_return", "fraction/bar"), ("Sample volatility", "sample_volatility", "fraction/bar"), ("5th percentile scenario return", "return_05_pct", "%"), ("Median scenario return", "return_median_pct", "%"), ("95th percentile scenario return", "return_95_pct", "%"), ("Median terminal scenario price", "terminal_price_median", "price units"), ("5th percentile terminal scenario price", "terminal_price_05_pct", "price units"), ("95th percentile terminal scenario price", "terminal_price_95_pct", "price units"), ("Scenario paths below start", "fraction_below_start", "fraction")],
    "black_scholes": [("Spot", "spot", "price units"), ("Strike", "strike", "price units"), ("Time to expiry", "days_to_expiry", "days"), ("Implied volatility input", "implied_volatility", "fraction/year"), ("Theoretical call value", "call_price", "price units"), ("Theoretical put value", "put_price", "price units"), ("Call delta", "delta", "per unit spot"), ("Gamma", "gamma", "per price squared"), ("Vega per 1% volatility", "vega_per_1pct", "price units"), ("Theta per day", "theta_call_per_day", "price units/day")],
    "volatility_options": [("Realized volatility", "realized_volatility", "fraction/year"), ("Implied volatility", "implied_volatility", "fraction/year"), ("IV minus realized volatility", "iv_rv_spread", "fraction/year"), ("Options input status", "status", ""), ("Theoretical call value", "call_price", "price units")],
    "cross_asset": [("Return correlation", "correlation", "correlation"), ("Relative return", "relative_return", "log return"), ("Factor beta", "factor_beta", "ratio"), ("Yield spread", "yield_spread_bps", "basis points")],
    "pairs_trading": [("Hedge ratio", "hedge_ratio", "ratio"), ("Spread z-score", "z_score", "standard deviations"), ("Cointegration p-value", "cointegration_p_value", "p-value"), ("Signal", "signal_direction", "")],
    "gradient_boosting": [("Training observations", "training_observations", "observations"), ("Testing observations", "test_observations", "observations"), ("Out-of-sample directional accuracy", "out_of_sample_directional_accuracy_pct", "%"), ("Out-of-sample RMSE", "out_of_sample_rmse", "log-return units"), ("Out-of-sample MAE", "out_of_sample_mae", "log-return units"), ("Next estimated return", "next_return_estimate_pct", "%"), ("Next estimated price", "next_price_estimate", "price units")],
    "vwap": [("Lookback window", "window", "observations"), ("VWAP", "vwap", "price units"), ("Last price", "last_price", "price units"), ("Price/VWAP distance", "distance_pct", "%"), ("Total volume", "total_volume", "volume units"), ("Signal", "signal_direction", "")],
    "statistical_arbitrage": [("Pearson return correlation", "pearson", "correlation"), ("Spearman return correlation", "spearman", "correlation"), ("Spread z-score", "z_score", "standard deviations"), ("Cointegration p-value", "cointegration_p_value", "p-value"), ("OLS hedge ratio", "hedge_ratio", "ratio"), ("Kalman hedge ratio", "kalman_hedge_ratio", "ratio"), ("Signal", "signal", "")],
    "mean_reversion": [("Z-score", "z_score", "standard deviations"), ("Rolling mean", "rolling_mean", "price units"), ("Standard deviation", "standard_deviation", "price units"), ("Estimated equilibrium", "estimated_equilibrium", "price units"), ("Estimated half-life", "estimated_half_life_observations", "observations"), ("Signal", "signal", "")],
    "momentum": [("Momentum", "momentum", "log return"), ("Rate of change", "rate_of_change", "fraction"), ("Annualized volatility", "annualized_volatility", "fraction/year"), ("Volatility-adjusted score", "vol_adjusted_score", "ratio"), ("Trend persistence", "trend_persistence", "fraction"), ("Signal", "signal_direction", "")],
    "volatility_breakout": [("Average true range", "average_true_range", "price units"), ("Upper trigger", "upper_trigger", "price units"), ("Lower trigger", "lower_trigger", "price units"), ("Signal", "signal", "")],
}

MODEL_NOTES = {
    "arima": "The price estimate and interval are conditional on this fitted ARIMA specification.",
    "garch": "This is a conditional volatility estimate, not a return or price-direction forecast.",
    "heston": "These are Monte Carlo scenarios under supplied Heston parameters; they are not calibrated option-implied estimates or price-direction forecasts.",
    "sabr": "This is a model-implied volatility scenario. No market option surface was available for calibration.",
    "market_regime": "Regime classification describes return and volatility states; state probabilities are not price-direction probabilities.",
    "gradient_boosting": "The reported holdout is a single chronological split. Its results do not demonstrate a durable predictive edge.",
    "monte_carlo": "The reported distribution is a seeded scenario under the stated return assumptions, not a forecast or confidence interval.",
    "black_scholes": "Values are theoretical outputs from the supplied assumptions, not market quotes.",
    "volatility_options": "Options metrics depend on the supplied option inputs; no live options chain is implied.",
    "kalman_filter": "The latent level and innovation signal are conditional on the selected observation and process-noise assumptions.",
    "ornstein_uhlenbeck": "Mean-reversion estimates depend on a stable discrete fit; the data may not remain stationary.",
    "moving_average": "Moving averages lag price changes and do not establish a validated trading edge.",
    "rsi": "RSI is a bounded historical momentum oscillator; threshold readings can persist and do not guarantee reversal.",
    "macd": "MACD is a lagging trend indicator; crossover signals can reverse or arrive late.",
    "bollinger": "Band position is a historical dispersion measure; touching a band does not imply mean reversion.",
    "pairs_trading": "Pair relationships can break down; this calculation does not include borrow, funding, or execution costs.",
    "cross_asset": "Correlation and relative returns are historical associations and do not establish causation or future co-movement.",
    "statistical_arbitrage": "Cointegration and spread diagnostics are sample-dependent and vulnerable to structural breaks and multiple testing.",
    "vwap": "VWAP is a historical price-volume comparison; supplied bars do not model venue depth or execution quality.",
    "mean_reversion": "A historical z-score and conditional half-life do not ensure that a deviation will revert.",
    "momentum": "Historical return persistence and trend filters can weaken or reverse without notice.",
    "volatility_breakout": "Range triggers are historical levels, not execution instructions; gaps and transaction costs can change outcomes.",
}


def _direction(engine: str, metrics: dict) -> str:
    if engine in ("pairs_trading", "statistical_arbitrage", "cross_asset"):
        return "Neutral"  # relative-value direction is not an outright market outlook
    value = metrics.get("signal_direction") or metrics.get("direction")
    if value in ("long", "long_relative", "long_spread", "up", "bullish", "upside_break"):
        return "Bullish"
    if value in ("short", "short_relative", "short_spread", "down", "bearish", "downside_break"):
        return "Bearish"
    return "Neutral"


def _present_fields(engine: str, metrics: dict) -> list[dict]:
    fields = METRIC_FIELDS.get(engine, [])
    seen = set(); result = []
    for label, key, unit in fields:
        if key not in metrics or metrics[key] is None: continue
        if key in seen:
            if key=="state_annualized_volatility" and isinstance(metrics[key],dict) and label.startswith("Calm-state"): value = metrics[key].get("calm")
            elif key=="state_annualized_volatility" and isinstance(metrics[key],dict) and label.startswith("High-volatility-state"): value = metrics[key].get("high_volatility")
            else: continue
        elif isinstance(metrics[key],dict):
            value=metrics[key]
        else: value = metrics[key]
        if value is None: continue
        seen.add(key)
        # Arrays are summarized as explicitly named intervals or counts, never serialized into the explanation.
        if isinstance(value, list):
            if len(value) == 2: value = {"lower": value[0], "upper": value[1]}
            else: value = {"observation_count": len(value)}
        result.append({"label": label, "value": value, "unit": unit})
    return result


def _configuration(result: dict) -> dict:
    parameters=result.get("parameters") or {}; raw_inputs=result.get("model_inputs") or {}
    param_units={"window":"observations","lookback":"observations","fast_window":"observations","slow_window":"observations","signal_window":"observations","steps":"observations","horizon":"observations","paths":"paths","simulations":"paths","estimators":"estimators","seed":"seed","alpha":"model units","beta":"dimensionless","rho":"correlation","xi":"annualized","kappa":"per year","theta":"annual variance","v0":"annual variance","nu":"volatility of volatility","expiry_years":"years","process_variance":"variance","observation_variance":"variance","risk_free_rate":"fraction/year"}
    input_units={"spot":"price units","strike":"price units","days_to_expiry":"days","implied_volatility":"fraction/year","market_call_price":"price units","forward":"price units","expiry_years":"years"}
    def entries(values,units):
        return [{"label":str(key).replace("_"," ").title(),"value":value,"unit":units.get(key,"model units")} for key,value in values.items() if isinstance(value,(str,int,float,bool,list)) and value is not None]
    return {"parameters":entries(parameters,param_units),"inputs":entries(raw_inputs,input_units)}


def _template(engine: str, result: dict) -> dict:
    metrics = result.get("metrics") or {}; name = ENGINE_NAMES.get(engine, engine.replace("_", " ").title())
    fields=_present_fields(engine,{**(result.get("parameters") or {}),**(result.get("model_inputs") or {}),**metrics})
    direction = _direction(engine, metrics)
    forecast_return = metrics.get("forecast_return_pct")
    forecast_price = metrics.get("forecast_price")
    if engine == "gradient_boosting":
        forecast_return = metrics.get("next_return_estimate_pct"); forecast_price = metrics.get("next_price_estimate")
    if engine in ("monte_carlo", "heston", "sabr", "market_regime", "garch", "black_scholes"):
        forecast_return = None; forecast_price = None
    if engine == "market_regime":
        direction = "Neutral"
        outlook_note = f"The current inferred state is {metrics.get('regime', 'unavailable')}. The HMM does not produce a price-direction outlook."
    elif engine in ("heston", "monte_carlo"):
        direction = "Neutral"; outlook_note = "This model produces simulated scenarios, not a directional price prediction."
    elif engine in ("garch", "sabr", "black_scholes", "volatility_options"):
        direction = "Neutral"; outlook_note = "This model does not calculate a directional return forecast."
    else:
        outlook_note = "Direction reflects the model's reported signal or point estimate; it is not a probability of profit."
    if forecast_return is not None:
        outlook_note += f" Reported return estimate: {forecast_return}% (model output)."
    if forecast_price is not None:
        outlook_note += f" Reported price estimate: {forecast_price} (price units)."
    n = result.get("observations")
    performance = {
        "observations": n,
        "training_observations": metrics.get("training_observations"),
        "testing_observations": metrics.get("test_observations"),
        "out_of_sample_accuracy_pct": metrics.get("out_of_sample_directional_accuracy_pct"),
        "rmse": metrics.get("out_of_sample_rmse"),
        "rmse_unit": "log-return units" if metrics.get("out_of_sample_rmse") is not None else None,
        "mae": metrics.get("out_of_sample_mae"),
        "mae_unit": "log-return units" if metrics.get("out_of_sample_mae") is not None else None,
        "other_metrics": fields,
    }
    note = MODEL_NOTES.get(engine, metrics.get("method") or "Interpretation is limited to the supplied historical sample and the model's assumptions.")
    if metrics.get("interpretation") and engine not in MODEL_NOTES:
        note = str(metrics["interpretation"])
    findings = [f"Analysis used {n} historical observations." if n is not None else "Observation count was not reported."]
    if engine == "gradient_boosting":
        findings += [f"The chronological holdout contained {metrics.get('test_observations')} observations." if metrics.get("test_observations") is not None else "Holdout size was not reported.",
                     f"Out-of-sample directional accuracy was {metrics.get('out_of_sample_directional_accuracy_pct')}%." if metrics.get("out_of_sample_directional_accuracy_pct") is not None else "Out-of-sample directional accuracy was unavailable."]
        importance=metrics.get("feature_importance_lag_1_to_5") or []
        if len(importance)==5:
            top=max(range(5),key=lambda index:importance[index])
            findings.append(f"Lag {top+1} accounted for {importance[top]} of normalized split counts; this is not causal feature importance.")
    elif engine == "market_regime":
        findings += [f"The fitted current state is {metrics.get('regime', 'unavailable')}.", f"Estimated state probabilities: calm {metrics.get('state_posterior', {}).get('calm')} and high volatility {metrics.get('state_posterior', {}).get('high_volatility')}." if metrics.get("state_posterior") else "State posterior probabilities were not reported."]
    elif engine == "sabr":
        vols=metrics.get("sabr_implied_volatility_pct") or []; strikes=metrics.get("strikes") or []
        findings += [f"Calibration status: {metrics.get('calibration_status', 'unavailable')}.", str(metrics.get("forward_source") or "The forward input source was not reported."),
                     f"The model smile spans {min(vols)}% to {max(vols)}% across {len(strikes)} modeled strikes." if vols and strikes else "A strike-by-strike smile was not available."]
    elif engine == "heston":
        findings += [f"The simulation used {metrics.get('scenario_paths')} paths over {metrics.get('forecast_horizon_observations')} observations.", f"Calibration status: {metrics.get('calibration_status', 'unavailable')}."]
        for key,label in (("forecast_volatility_p05_pct","5th percentile ending volatility scenario"),("forecast_volatility_median_pct","Median ending volatility scenario"),("forecast_volatility_p95_pct","95th percentile ending volatility scenario")):
            values=metrics.get(key) or []
            if values: findings.append(f"{label}: {values[-1]}% annualized.")
    elif engine == "garch":
        findings += [f"Estimated GARCH persistence is {metrics.get('persistence')}.", f"Annualized next-step conditional volatility is {metrics.get('annualized_next_volatility_pct')}%." if metrics.get('annualized_next_volatility_pct') is not None else "Next-step volatility was unavailable."]
    else:
        for card in performance["other_metrics"][:3]:
            if isinstance(card["value"], (int, float, str, bool)):
                findings.append(f"{card['label']}: {card['value']}{(' ' + card['unit']) if card['unit'] else ''}.")
    if engine == "monte_carlo":
        findings += [f"Median terminal scenario price: {metrics.get('terminal_price_median')} price units.",
                     f"The modeled fraction of paths below the starting price is {metrics.get('fraction_below_start')}." if metrics.get("fraction_below_start") is not None else "The fraction of paths below the start was unavailable."]
    if engine in ("pairs_trading", "statistical_arbitrage", "cross_asset"):
        findings.append(f"Relative-value model output: {metrics.get('signal_direction') or metrics.get('signal') or 'no signal reported'}; this is not an outright bullish or bearish market outlook.")
    validated = metrics.get("out_of_sample_directional_accuracy_pct") is not None
    predictive_value = ("A chronological holdout metric is available for this run, but one holdout does not establish durable predictive value." if validated
                        else "This run has not established predictive value; no applicable out-of-sample accuracy metric was produced.")
    uncertainty = "No calibrated prediction interval was produced for this output." 
    if engine == "arima" and metrics.get("confidence_95_price_interval") is not None:
        uncertainty = "A 95% conditional model interval was reported; it is conditional on the fitted specification and is not a guarantee."
    elif engine in ("heston", "monte_carlo"):
        uncertainty = "Scenario percentiles describe the simulated assumptions and are not statistical confidence bounds for future market prices."
    elif engine == "sabr":
        uncertainty = "Market calibration error and observed implied volatilities are unavailable because no options quote surface was retrieved."
    elif engine == "gradient_boosting":
        uncertainty = "Holdout error is sample-dependent; model and feature selection have not been independently validated."
    final_direction = direction
    final_conclusion = (f"{direction} is the model's reported direction. Treat it as a research lead only; independent validation is still required."
                        if direction != "Neutral" else "Neutral: this calculation did not establish a supported bullish or bearish conclusion. Further validation is required before drawing a directional view.")
    return {
        "model_name": name,
        "executive_summary": f"{name} analyzed {n if n is not None else 'an unreported number of'} historical observations. {outlook_note} {note}",
        "market_outlook": {"direction": direction, "note": outlook_note, "predicted_return_pct": forecast_return,
                           "predicted_price": forecast_price, "signal_strength": metrics.get("signal_strength"),
                           "confidence_level": None},
        "model_performance": performance,
        "model_configuration": _configuration(result),
        "key_findings": findings,
        "risk_assessment": {"limitations": [note], "uncertainty": uncertainty, "predictive_value": predictive_value},
        "final_assessment": {"direction": final_direction, "confidence_level": None, "conclusion": final_conclusion},
        "technical_explanation": f"{name} used {metrics.get('method', 'the engine implementation and supplied parameters')}. The run contains {n if n is not None else 'an unreported number of'} historical observations. Reported model-specific values are listed individually below; missing metrics remain unavailable.",
    }


def normalize_explanation(engine: str, result: dict) -> dict:
    """Return a stable presentation schema, never a raw engine payload."""
    return _template(engine, result)
