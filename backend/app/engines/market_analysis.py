"""Deterministic technical analysis of validated, closed OHLCV observations."""
import numpy as np
from .core import _exponential, _wilder_rsi


def analyze(candles: list[dict]) -> dict:
    """Calculate indicators and transparent evidence from one candle series."""
    o = np.asarray([c["open"] for c in candles], dtype=float)
    h = np.asarray([c["high"] for c in candles], dtype=float)
    l = np.asarray([c["low"] for c in candles], dtype=float)
    c = np.asarray([c["close"] for c in candles], dtype=float)
    volume_available = any(c.get("volume") is not None for c in candles)
    v = np.asarray([0.0 if c.get("volume") is None else c["volume"] for c in candles], dtype=float)
    n = len(c)
    required = {"sma20": 20, "sma50": 50, "sma100": 100, "sma200": 200, "ema9": 9, "ema20": 20, "ema50": 50, "rsi14": 15, "stochastic14": 14, "atr14": 15, "adx14": 28, "bollinger20": 20}
    indicators = {}
    for name, window in (("sma20",20),("sma50",50),("sma100",100),("sma200",200)):
        indicators[name] = float(np.mean(c[-window:])) if n >= window else None
    for name, window in (("ema9",9),("ema20",20),("ema50",50)):
        indicators[name] = float(_exponential(c, window)[-1]) if n >= window else None
    rsi_series = _wilder_rsi(c, 14) if n >= 15 else np.array([])
    rsi = float(rsi_series[-1]) if len(rsi_series) and np.isfinite(rsi_series[-1]) else None
    fast, slow = _exponential(c,12), _exponential(c,26)
    macd_line = fast - slow
    signal = _exponential(macd_line,9)
    macd_hist = float(macd_line[-1]-signal[-1]) if n >= 35 else None
    prev = c[:-1]
    tr = np.maximum(h[1:]-l[1:], np.maximum(np.abs(h[1:]-prev), np.abs(l[1:]-prev)))
    atr = float(np.mean(tr[-14:])) if n >= 15 else None
    up, down = h[1:]-h[:-1], l[:-1]-l[1:]
    plus = np.where((up > down) & (up > 0), up, 0.0)
    minus = np.where((down > up) & (down > 0), down, 0.0)
    if n >= 28:
        tr_s = np.mean(tr[-14:]); pdi = 100*np.mean(plus[-14:])/tr_s if tr_s else 0; mdi = 100*np.mean(minus[-14:])/tr_s if tr_s else 0
        dx_series=[]
        for i in range(14, len(tr)+1):
            ts=np.mean(tr[i-14:i]); pi=100*np.mean(plus[i-14:i])/ts if ts else 0; mi=100*np.mean(minus[i-14:i])/ts if ts else 0
            dx_series.append(100*abs(pi-mi)/(pi+mi) if pi+mi else 0)
        adx=float(np.mean(dx_series[-14:])) if len(dx_series)>=14 else None
    else: pdi=mdi=adx=None
    if n >= 14:
        high14, low14 = np.max(h[-14:]), np.min(l[-14:]); stoch=float((c[-1]-low14)/(high14-low14)*100) if high14>low14 else 50.0
    else: stoch=None
    bb_mid=float(np.mean(c[-20:])) if n>=20 else None
    bb_std=float(np.std(c[-20:],ddof=1)) if n>=20 else None
    ret=np.diff(np.log(c))
    hv=float(np.std(ret[-50:],ddof=1)*100) if len(ret)>=2 else None
    vol_avg=float(np.mean(v[-20:])) if n>=20 and volume_available else None
    vol_pct=float((v[-1]/vol_avg-1)*100) if vol_avg and vol_avg>0 else None
    obv=np.r_[0.0, np.cumsum(np.sign(np.diff(c))*v[1:])]
    obv_trend="unavailable" if not volume_available else "rising" if len(obv)>=6 and obv[-1]>obv[-6] else "falling" if len(obv)>=6 and obv[-1]<obv[-6] else "flat"
    roc=float((c[-1]/c[-min(11,n)]-1)*100) if n>=2 else None
    change=float((c[-1]/c[-min(50,n)]-1)*100) if n>=2 else 0.0
    trend_up = indicators["sma20"] is not None and c[-1]>indicators["sma20"] and (indicators["sma50"] is None or c[-1]>indicators["sma50"])
    trend_down = indicators["sma20"] is not None and c[-1]<indicators["sma20"] and (indicators["sma50"] is None or c[-1]<indicators["sma50"])
    bullish=[]; bearish=[]
    if trend_up: bullish.append("Close is above the available 20/50-bar averages")
    if trend_down: bearish.append("Close is below the available 20/50-bar averages")
    if indicators["ema9"] and indicators["ema20"]:
        (bullish if indicators["ema9"]>indicators["ema20"] else bearish).append("EMA 9 is above EMA 20" if indicators["ema9"]>indicators["ema20"] else "EMA 9 is below EMA 20")
    if macd_hist is not None: (bullish if macd_hist>0 else bearish if macd_hist<0 else bullish).append("MACD histogram is positive" if macd_hist>0 else "MACD histogram is negative" if macd_hist<0 else "MACD histogram is near zero")
    if rsi is not None:
        if rsi>=55: bullish.append(f"RSI(14) shows positive momentum ({rsi:.1f})")
        elif rsi<=45: bearish.append(f"RSI(14) shows negative momentum ({rsi:.1f})")
    if change>0: bullish.append(f"Price rose {change:.2f}% across the sampled window")
    elif change<0: bearish.append(f"Price fell {abs(change):.2f}% across the sampled window")
    if vol_pct is not None and vol_pct>50: (bullish if c[-1]>=o[-1] else bearish).append(f"Latest bar volume is {vol_pct:.0f}% above its 20-bar average")
    score=sum(1 for x in bullish if any(k in x for k in ("above", "positive", "rose", "volume"))) - sum(1 for x in bearish if any(k in x for k in ("below", "negative", "fell", "volume")))
    verdict="STRONGLY BULLISH" if score>=4 else "BULLISH" if score>=2 else "STRONGLY BEARISH" if score<=-4 else "BEARISH" if score<=-2 else "NEUTRAL"
    window=min(100,n); support=float(np.min(l[-window:])); resistance=float(np.max(h[-window:]))
    # Identify local pivots in the latest 100 closed candles, clustered only by exact nearby levels.
    lo_idx=[i for i in range(max(1,n-window),n-1) if l[i]<=l[i-1] and l[i]<l[i+1]]
    hi_idx=[i for i in range(max(1,n-window),n-1) if h[i]>=h[i-1] and h[i]>h[i+1]]
    supports=sorted((float(l[i]) for i in lo_idx), key=lambda x:abs(c[-1]-x))[:3]
    resistances=sorted((float(h[i]) for i in hi_idx), key=lambda x:abs(c[-1]-x))[:3]
    levels={"support":supports or [support],"resistance":resistances or [resistance],"window_bars":window,"method":"Recent local swing pivots over the last 100 closed bars; extrema are fallback levels."}
    prior_high=max(h[-min(20,n):-1]); prior_low=min(l[-min(20,n):-1])
    structure="higher highs / higher lows" if n>=20 and c[-1]>np.mean(c[-10:])>np.mean(c[-20:-10]) else "lower highs / lower lows" if n>=20 and c[-1]<np.mean(c[-10:])<np.mean(c[-20:-10]) else "consolidating / mixed"
    indicators.update({"rsi14":rsi,"macd":float(macd_line[-1]) if n>=35 else None,"macd_signal":float(signal[-1]) if n>=35 else None,"macd_histogram":macd_hist,"stochastic14":stoch,"roc10_pct":roc,"adx14":adx,"plus_di14":pdi,"minus_di14":mdi,"bollinger20":{"middle":bb_mid,"upper":bb_mid+2*bb_std if bb_mid is not None else None,"lower":bb_mid-2*bb_std if bb_mid is not None else None},"atr14":atr,"atr_pct":atr/c[-1]*100 if atr is not None else None,"historical_volatility_pct_per_bar":hv,"volume_vs_20bar_average_pct":vol_pct,"obv":float(obv[-1]) if volume_available and n>=2 else None,"obv_trend":obv_trend,"volume_trend":"unavailable" if not volume_available else "rising" if n>=20 and np.mean(v[-5:])>np.mean(v[-20:]) else "falling" if n>=20 else "insufficient data","unusual_volume":bool(vol_pct is not None and vol_pct>=100),"latest_close":float(c[-1]),"change_pct_window":change,"structure":structure,"prior_20bar_high":float(prior_high),"prior_20bar_low":float(prior_low),"support_resistance":levels,"support":float(np.min(l[-min(50,n):])),"resistance":float(np.max(h[-min(50,n):])),"volume_vs_average_pct":vol_pct,"sample_volatility_pct_per_bar":hv,"volume_available":volume_available,"observations":n,"verdict":verdict,"direction_score":score,"direction_score_method":"One point per available price-vs-average, EMA alignment, MACD, RSI momentum and window-return signal; -5 to +5. This is a rule count, not a calibrated probability.","bullish_evidence":bullish,"bearish_evidence":bearish,"risk_factors":["Technical indicators describe historical prices and do not predict future returns.","A sharp volatility expansion or close through the nearest swing level can invalidate the current structure.","The score is a transparent rule count, not a calibrated probability."]})
    indicators["short_term_trend"]="Bullish" if c[-1]>np.mean(c[-min(20,n):]) else "Bearish" if c[-1]<np.mean(c[-min(20,n):]) else "Neutral"
    indicators["broader_trend"]="Unavailable: fewer than 50 bars" if n<50 else "Bullish" if indicators["sma50"] and c[-1]>indicators["sma50"] else "Bearish" if indicators["sma50"] else "Neutral"
    indicators["momentum_condition"]="Positive" if (rsi is not None and rsi>50 and macd_hist is not None and macd_hist>0) else "Negative" if rsi is not None and rsi<50 and macd_hist is not None and macd_hist<0 else "Mixed"
    indicators["volatility_condition"]="Elevated" if indicators["atr_pct"] is not None and indicators["atr_pct"]>2 else "Moderate / low" if indicators["atr_pct"] is not None else "Unavailable"
    indicators["signal_strength"]="Strong rule agreement" if abs(score)>=4 else "Moderate rule agreement" if abs(score)>=2 else "Mixed / weak agreement"
    indicators["breakout_level"]={"above":float(prior_high),"below":float(prior_low),"basis":"Prior 20-bar high/low, excluding the current bar."}
    return indicators
