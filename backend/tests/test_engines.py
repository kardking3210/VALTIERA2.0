import os
os.environ["DATABASE_URL"] = "sqlite:///./test_valtiera.db"
from urllib.error import HTTPError, URLError

import numpy as np
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from starlette.requests import Request
from sqlalchemy.orm import Session
from app.auth import current_user, hash_password, issue_token, verify_password
from app.db import Base, SessionLocal, engine
from app.engines.core import ENGINES, calculate
from app.engines.explanations import normalize_explanation
from app.data.providers import http as provider_http
from app.main import (app, initialize_storage, health, run, RunRequest,
                      RiskRequest, update_risk, risk_view, PositionRequest, ExposureCheckRequest, check_proposed_exposure, add_position,
                      portfolio, delete_position, BacktestRequest, backtest, backtest_history,
                      JobRequest, enqueue_research, research_job,
                      change_password, PasswordChangeRequest, intelligence_consensus, IntelligenceRequest, logout,
                      summarize_engine_result, market_summary, MarketSummaryRequest)
from app import main as api_module
from app.models import User, EngineRun, Backtest as BacktestRow, AuditLog, RiskSettings
from app.worker import process_one


@pytest.fixture(scope="module")
def db():
    Base.metadata.drop_all(bind=engine)
    initialize_storage()
    session=SessionLocal()
    yield session
    session.close()

@pytest.fixture
def user(db):
    account=db.query(User).filter_by(email="researcher@test.local").first()
    if account is None:
        account=User(email="researcher@test.local",name="Test Researcher",password_hash=hash_password("A-strong-test-password"))
        db.add(account); db.flush(); db.add(RiskSettings(user_id=account.id)); db.commit(); db.refresh(account)
    return account

@pytest.fixture
def prices():
    t=np.arange(120,dtype=float)
    return (100*np.exp(.001*t+.02*np.sin(t/6))).tolist()


@pytest.mark.parametrize("engine_name",ENGINES)
def test_six_engines_return_structured_results(engine_name,prices):
    peer=np.array(prices)*np.exp(.01*np.sin(np.arange(len(prices))/9))
    data={"prices":prices,"peer_prices":peer.tolist(),"source":"test fixture","status":"historical"}
    if engine_name=="vwap": data["volumes"]=[100.]*len(prices)
    if engine_name=="volatility_breakout": data.update(highs=(np.asarray(prices)*1.01).tolist(),lows=(np.asarray(prices)*.99).tolist())
    if engine_name=="black_scholes": data.update(spot=100,strike=100,days_to_expiry=30,implied_volatility=.25)
    result=calculate(engine_name,data)
    assert result["engine"]==engine_name and result["observations"]==120 and result["metrics"]
    assert result["data_status"]=="historical"
    explanation=normalize_explanation(engine_name,result)
    assert all(key in explanation for key in ("executive_summary","market_outlook","model_performance","key_findings","risk_assessment","final_assessment","technical_explanation"))
    assert explanation["model_performance"]["observations"]==120
    assert explanation["final_assessment"]["confidence_level"] is None

def test_options_engine_has_bsm_baseline(prices):
    result=calculate("volatility_options",{"prices":prices,"spot":100,"strike":100,"days_to_expiry":30,"implied_volatility":.25})
    assert result["metrics"]["black_scholes_call_baseline"]>0
    assert 0<result["metrics"]["call_delta"]<1

def test_options_engine_inverts_market_price_and_returns_full_greeks(prices):
    source={"prices":prices,"spot":100,"strike":100,"days_to_expiry":45,"market_call_price":4.5}
    result=calculate("volatility_options",source)["metrics"]
    assert .01<result["implied_volatility"]<2
    assert result["implied_volatility_method"]=="Black-Scholes call price inversion"
    assert 0<result["gamma"] and result["vega_per_1pct"]>0
    assert len(result["scenario_call_prices"])==3

def test_momentum_mean_reversion_and_hmm_metrics_are_real(prices):
    momentum=calculate("momentum",{"prices":prices})["metrics"]
    rng=np.random.default_rng(7); mr=[100.]
    for _ in range(119): mr.append(mr[-1]+.15*(105-mr[-1])+rng.normal(0,.25))
    mean=calculate("mean_reversion",{"prices":mr})["metrics"]
    regime=calculate("market_regime",{"prices":prices})["metrics"]
    assert momentum["fast_moving_average"]>0 and 0<=momentum["trend_persistence"]<=1
    assert len(mean["bands"])==4
    assert mean["estimated_half_life_observations"] is not None
    assert regime["method"]=="two_state_gaussian_hmm_on_returns"
    assert abs(sum(regime["state_posterior"].values())-1)<1e-6
    assert len(regime["historical_regime_labels"])==len(prices)-1
    assert len(regime["state_transition_matrix"])==2

def test_heston_scenario_paths_are_deterministic_and_labelled(prices):
    params={"horizon":8,"paths":200,"seed":19,"v0":.04,"theta":.06,"kappa":1.5,"xi":.35,"rho":-.6}
    first=calculate("heston",{"prices":prices},params)["metrics"]
    second=calculate("heston",{"prices":prices},params)["metrics"]
    assert first["calibration_status"]=="NOT_CALIBRATED"
    assert len(first["forecast_volatility_median_pct"])==8
    assert first["forecast_volatility_median_pct"]==second["forecast_volatility_median_pct"]
    assert np.all(np.asarray(first["forecast_volatility_p05_pct"])<=np.asarray(first["forecast_volatility_p95_pct"]))

def test_sabr_smile_is_parameter_scenario_not_market_calibration(prices):
    result=calculate("sabr",{"prices":prices,"forward":float(prices[-1])},{"expiry_years":.5,"strikes":15})["metrics"]
    assert len(result["strikes"])==15
    assert len(result["sabr_implied_volatility_pct"])==15
    assert all(value>0 and np.isfinite(value) for value in result["sabr_implied_volatility_pct"])
    assert result["calibration_status"]=="NOT_CALIBRATED_NO_OPTIONS_FEED"
    assert result["observed_market_implied_volatility"] is None

def test_sabr_rejects_invalid_parameters(prices):
    with pytest.raises(ValueError,match="beta"):
        calculate("sabr",{"prices":prices},{"beta":1.5})

@pytest.mark.parametrize("engine_name",["volatility_options","cross_asset"])
def test_legacy_quant_engine_explanation_schema(engine_name,prices):
    peer=(np.asarray(prices)*np.exp(.01*np.sin(np.arange(len(prices))/9))).tolist()
    data={"prices":prices,"peer_prices":peer,"spot":prices[-1],"strike":prices[-1],"days_to_expiry":30,"implied_volatility":.25}
    result=calculate(engine_name,data)
    explanation=normalize_explanation(engine_name,result)
    assert explanation["model_name"]
    assert explanation["risk_assessment"]["limitations"]
    assert explanation["final_assessment"]["confidence_level"] is None

def test_result_summary_uses_only_the_latest_structured_output(monkeypatch,user,db):
    monkeypatch.delenv("GEMINI_API_KEY",raising=False)
    result={"engine":"heston","model_version":"test","observations":120,"metrics":{"calibration_status":"NOT_CALIBRATED","current_annualized_volatility_pct":21.0,"forecast_volatility_median_pct":[21.0,22.0],"interpretation":"Scenario only."}}
    record=EngineRun(user_id=user.id,engine="heston",model_version="test",result=result); db.add(record); db.commit(); db.refresh(record)
    summary=summarize_engine_result("heston",RunRequest(data={"result":{**result,"execution_id":record.id}}),user,db)
    assert summary["explanation_origin"]=="Local template explanation"
    explanation=summary["explanation"]
    assert any(item["value"]=="NOT_CALIBRATED" for item in explanation["model_performance"]["other_metrics"])
    assert any(item["value"]==21.0 for item in explanation["model_performance"]["other_metrics"])
    assert "FALLBACK" not in str(summary)
    monkeypatch.setenv("GEMINI_API_KEY","test-only-secret")
    def unavailable(*args,**kwargs): raise URLError("internal provider debug detail")
    monkeypatch.setattr(api_module,"urlopen",unavailable)
    failed_llm=summarize_engine_result("heston",RunRequest(data={"result":{**result,"execution_id":record.id}}),user,db)
    assert failed_llm["explanation_origin"]=="Local template explanation"
    assert "test-only-secret" not in str(failed_llm)
    assert "internal provider debug detail" not in str(failed_llm)
    with pytest.raises(HTTPException) as error:
        summarize_engine_result("sabr",RunRequest(data={"result":result}),user,db)
    assert error.value.status_code==422


@pytest.mark.parametrize(("asset_provider","symbol","timeframe","source"),[
    ("crypto","SOLUSDT","15m","Binance SOL candles"),
    ("equity","NVDA","1d","Alpaca NVDA candles"),
    ("equity","TSLA","5m","Alpaca TSLA candles"),
    ("equity","TSLA","15m","Alpaca TSLA candles"),
    ("equity","AAPL","5m","Alpaca AAPL candles"),
    ("equity","AAPL","1h","Alpaca AAPL candles"),
    ("crypto","BTCUSDT","1h","Binance BTC candles"),
    ("crypto","ETHUSDT","4h","Binance ETH candles"),
    ("forex","EUR/USD","1d","Twelve Data EUR/USD candles"),
    ("forex","GBP/USD","30m","Twelve Data GBP/USD candles"),
    ("equity","BRK.B","1d","Alpaca NVDA candles"),
    ("forex","EURUSD","1d","FMP EURUSD candles"),
    ("index","^GSPC","1d","FMP S&P 500 index candles"),
])
def test_market_summary_fetches_the_requested_instrument_and_provider(monkeypatch,asset_provider,symbol,timeframe,source):
    candles=[]
    for index in range(80):
        close=100 + index * .2 + np.sin(index / 4)
        candles.append({"time":1_700_000_000 + index * 900,"open":close-.1,"high":close+.5,"low":close-.5,"close":close,"volume":1000+index,"close_time":1_700_000_899_000+index*900_000})
    market={"symbol":symbol,"timeframe":timeframe,"candles":candles,"source":source,"fetched_at":"2026-01-01T00:00:00+00:00"}
    if asset_provider=="crypto":
        fetch=monkeypatch.setattr(api_module,"fetch_candles",lambda requested,interval,limit: (assert_requested(requested,symbol,interval,timeframe),market)[1])
    elif asset_provider=="equity":
        monkeypatch.setattr(api_module.alpaca_provider,"fetch_bars",lambda requested,interval,limit: (assert_requested(requested,symbol,interval,timeframe),market)[1])
    elif asset_provider=="forex":
        monkeypatch.setattr(api_module.twelvedata_provider,"fetch_bars",lambda requested,interval,limit: (assert_requested(requested,symbol,interval,timeframe),market)[1])
    else:
        monkeypatch.setattr(api_module.fmp_provider,"fetch_bars",lambda provider,requested,interval,limit: (assert_requested(requested,symbol,interval,timeframe),market)[1])
    monkeypatch.delenv("GEMINI_API_KEY",raising=False)
    api_module.market_summary_attempts.clear()
    request=Request({"type":"http","method":"POST","path":"/market-data/summary","headers":[],"client":("summary-test",8000),"scheme":"http","server":("testserver",80),"query_string":b""})
    exchange="BINANCE" if asset_provider=="crypto" else "NYSE" if symbol=="BRK.B" else "NASDAQ" if asset_provider=="equity" else "TEST"
    result=market_summary(MarketSummaryRequest(symbol=symbol,timeframe=timeframe,provider=asset_provider,exchange=exchange),request)
    assert result["symbol"]==symbol
    assert result["timeframe"]==timeframe
    assert result["provider"]==asset_provider
    assert result["data_source"]==source
    assert result["metrics"]["observations"]==80
    assert result["metrics"]["support"]==min(c["low"] for c in candles[-50:])
    assert "macd" in result["metrics"] and "volume_vs_average_pct" in result["metrics"]


def assert_requested(actual_symbol,expected_symbol,actual_timeframe,expected_timeframe):
    assert (actual_symbol,actual_timeframe)==(expected_symbol,expected_timeframe)


def test_alpaca_four_hour_timeframe_aggregates_hourly_session_candles(monkeypatch):
    from datetime import datetime, timedelta
    from zoneinfo import ZoneInfo
    exchange_tz=ZoneInfo("America/New_York"); rows=[]; trading_day=datetime(2026,1,5)
    for day_offset in range(30):
        day=trading_day+timedelta(days=day_offset)
        if day.weekday()>=5: continue
        for hour in range(7):
            timestamp=datetime(day.year,day.month,day.day,9,30,tzinfo=exchange_tz)+timedelta(hours=hour)
            value=100+len(rows)
            rows.append({"t":timestamp.isoformat(),"o":value,"h":value+1,"l":value-1,"c":value,"v":10})
    monkeypatch.setattr(api_module.alpaca_provider,"configured",lambda:True)
    def get(_path,params):
        assert params["timeframe"]=="1Hour" and params["limit"]==120
        return {"bars":rows}
    monkeypatch.setattr(api_module.alpaca_provider,"_get",get)
    result=api_module.alpaca_provider.fetch_bars("AAPL","4h",30)
    assert result["timeframe"]=="4h"
    assert len(result["candles"])>=30
    assert result["candles"][0]["volume"]==40
    assert result["candles"][0]["close"]==result["candles"][0]["open"]+3
    assert result["candles"][1]["open"]==result["candles"][0]["open"]+4


def test_index_summary_reports_missing_fmp_credentials_clearly(monkeypatch):
    monkeypatch.delenv("FMP_API_KEY",raising=False)
    api_module.market_summary_attempts.clear()
    request=Request({"type":"http","method":"POST","path":"/market-data/summary","headers":[],"client":("index-check",8000),"scheme":"http","server":("testserver",80),"query_string":b""})
    with pytest.raises(HTTPException) as error:
        market_summary(MarketSummaryRequest(symbol="NIFTY",timeframe="1d",provider="index",exchange="NSE"),request)
    assert error.value.status_code==502
    assert "FMP_API_KEY" in error.value.detail


def test_crypto_summary_rejects_exchange_mismatch_instead_of_querying_binance():
    api_module.market_summary_attempts.clear()
    request=Request({"type":"http","method":"POST","path":"/market-data/summary","headers":[],"client":("exchange-check",8000),"scheme":"http","server":("testserver",80),"query_string":b""})
    with pytest.raises(HTTPException) as error:
        market_summary(MarketSummaryRequest(symbol="BTCUSD",timeframe="1h",provider="crypto",exchange="COINBASE"),request)
    assert error.value.status_code==422
    assert "no other exchange data was substituted" in error.value.detail.lower()

def test_twelvedata_forex_adapter_normalizes_provider_response_and_missing_volume(monkeypatch):
    from datetime import datetime, timedelta, timezone
    from app.data.providers import twelvedata
    monkeypatch.setenv("TWELVE_DATA_API_KEY","test-key")
    start=datetime.now(timezone.utc)-timedelta(days=5)
    values=[]
    for index in range(50):
        stamp=(start+timedelta(hours=index)).strftime("%Y-%m-%d %H:%M:%S")
        value=1.08+index*.0001
        values.append({"datetime":stamp,"open":str(value),"high":str(value+.0002),"low":str(value-.0002),"close":str(value+.0001)})
    def fake_fetch(request,timeout):
        assert "symbol=EUR%2FUSD" in request.full_url
        assert "interval=1h" in request.full_url
        assert "apikey=test-key" in request.full_url
        return {"meta":{"symbol":"EUR/USD"},"values":values}
    monkeypatch.setattr(twelvedata,"fetch_json",fake_fetch)
    result=twelvedata.fetch_bars("EUR/USD","1h",30)
    assert result["symbol"]=="EUR/USD"
    assert result["provider_symbol"]=="EUR/USD"
    assert result["source"]=="Twelve Data Forex"
    assert result["volume_available"] is False
    assert len(result["candles"])==30
    assert result["candles"][-1]["volume"] is None
    metrics=api_module.analyze_market(result["candles"])
    assert metrics["rsi14"] is not None
    assert metrics["volume_available"] is False
    assert metrics["volume_trend"]=="unavailable"
    assert metrics["volume_vs_20bar_average_pct"] is None

def test_twelvedata_forex_requires_backend_key(monkeypatch):
    from app.data.providers import twelvedata
    monkeypatch.delenv("TWELVE_DATA_API_KEY",raising=False)
    with pytest.raises(RuntimeError,match="TWELVE_DATA_API_KEY"):
        twelvedata.fetch_bars("GBPUSD","1d",30)

def test_equity_summary_rejects_foreign_exchange_instead_of_mapping_to_us_ticker(monkeypatch):
    called=[]
    monkeypatch.setattr(api_module.alpaca_provider,"fetch_bars",lambda *args: called.append(args))
    api_module.market_summary_attempts.clear()
    request=Request({"type":"http","method":"POST","path":"/market-data/summary","headers":[],"client":("equity-exchange-check",8000),"scheme":"http","server":("testserver",80),"query_string":b""})
    with pytest.raises(HTTPException) as error:
        market_summary(MarketSummaryRequest(symbol="VOD",timeframe="1d",provider="equity",exchange="LSE"),request)
    assert error.value.status_code==422
    assert "no other listing was substituted" in error.value.detail.lower()
    assert called==[]

def test_provider_http_retries_transient_but_never_access_denied(monkeypatch):
    calls=[]
    class Response:
        def __enter__(self): return self
        def __exit__(self,*args): return False
        def read(self): return b'{"ok":true}'
    def transient_then_ok(request,timeout):
        calls.append(1)
        if len(calls)==1: raise HTTPError("https://provider.invalid",503,"busy",{},None)
        return Response()
    monkeypatch.setattr(provider_http,"urlopen",transient_then_ok)
    monkeypatch.setattr(provider_http.time,"sleep",lambda _:None)
    assert provider_http.fetch_json(object())=={"ok":True}
    assert len(calls)==2
    calls.clear()
    def forbidden(request,timeout):
        calls.append(1)
        raise HTTPError("https://provider.invalid",403,"forbidden",{},None)
    monkeypatch.setattr(provider_http,"urlopen",forbidden)
    with pytest.raises(HTTPError): provider_http.fetch_json(object())
    assert len(calls)==1

def test_kalman_pairs_and_cross_asset_factor_metrics(prices):
    x=np.asarray(prices); peer=(80*np.exp(.7*np.log(x/100)+.01*np.sin(np.arange(len(x))/4))).tolist()
    pair=calculate("statistical_arbitrage",{"prices":prices,"peer_prices":peer})["metrics"]
    relative=calculate("cross_asset",{"prices":prices,"peer_prices":peer,"yield_a":.04,"yield_b":.035})["metrics"]
    assert np.isfinite(pair["kalman_hedge_ratio"])
    assert relative["factor_beta"] is not None
    assert relative["yield_spread_bps"]==pytest.approx(50)

def test_engine_input_validation(prices):
    for series in ([1]*29,[1]*29+[0],[1]*30):
        with pytest.raises(ValueError): calculate("momentum",{"prices":series})
    with pytest.raises(ValueError,match="align"):
        calculate("statistical_arbitrage",{"prices":prices,"peer_prices":prices[:-1]})

def test_user_data_cannot_claim_live_provenance(prices):
    result=calculate("momentum",{"prices":prices,"source":"licensed exchange feed","status":"live"})
    assert result["input_source"]=="caller_supplied" and result["data_status"]=="historical"

def test_auth_password_and_signed_session(db,user):
    hashed=hash_password("A-strong-test-password")
    assert verify_password("A-strong-test-password",hashed)
    assert not verify_password("wrong-password",hashed)
    token=issue_token(user)
    assert current_user(HTTPAuthorizationCredentials(scheme="Bearer",credentials=token),db).id==user.id
    broken=token[:-2]+"xx"
    with pytest.raises(HTTPException): current_user(HTTPAuthorizationCredentials(scheme="Bearer",credentials=broken),db)
    logout(user,HTTPAuthorizationCredentials(scheme="Bearer",credentials=token),db)
    with pytest.raises(HTTPException): current_user(HTTPAuthorizationCredentials(scheme="Bearer",credentials=token),db)

def test_health_and_market_feed_is_not_configured(db):
    assert health(db)["database"]=="OPERATIONAL"
    assert "market_data" not in health(db)

def test_engine_execution_is_persisted(db,user,prices):
    result=run("momentum",RunRequest(data={"prices":prices,"status":"historical"}),user,db)
    assert result["execution_id"]
    assert db.query(EngineRun).filter_by(user_id=user.id,engine="momentum").count()==1
    with pytest.raises(HTTPException) as error: run("momentum",RunRequest(data={"prices":[1,2]}),user,db)
    assert error.value.status_code==422

def test_durable_worker_job_lifecycle(db,user,prices):
    queued=enqueue_research(JobRequest(engine="momentum",data={"prices":prices,"status":"historical"},parameters={}),user,db)
    assert queued["status"]=="PENDING"
    assert process_one(db) is True
    job=research_job(queued["job_id"],user,db)
    assert job["status"]=="COMPLETED" and job["result"]["metrics"]["direction"] in ("up","down","flat")

def test_risk_limits_and_portfolio_are_enforced_and_persisted(db,user):
    req=RiskRequest(max_position_pct=10,max_drawdown_pct=15,daily_loss_limit_pct=2,max_gross_exposure_pct=90,portfolio_nav=10000)
    assert update_risk(req,user,db)["portfolio_nav"]==10000
    result=add_position(PositionRequest(symbol="TEST",asset_class="equity",quantity=20,average_cost=100,current_price=110),user,db)
    assert result["summary"]["unrealized_pnl"]==200
    assert result["summary"]["exposure_pct"]==22
    assert len(result["risk_warnings"])==1
    review=check_proposed_exposure(ExposureCheckRequest(market_value=2000),user,db)
    assert review["eligible_for_review"] is False and review["action"].startswith("REVIEW ONLY")
    pid=result["positions"][0]["id"]
    assert delete_position(pid,user,db)["summary"]["position_count"]==0
    assert portfolio(user,db)["positions"]==[]

def test_personalized_risk_limits_include_asset_allocation_and_leverage(db,user):
    req=RiskRequest(max_position_pct=50,max_drawdown_pct=20,daily_loss_limit_pct=3,max_gross_exposure_pct=200,portfolio_nav=10000,risk_profile="conservative",max_leverage_pct=80,asset_class_limits={"equity":40},volatility_tolerance="low",liquidity_floor_usd=100000,investment_horizon_months=36)
    saved=update_risk(req,user,db)
    assert saved["risk_profile"]=="conservative" and saved["max_leverage_pct"]==80
    add_position(PositionRequest(symbol="ALPHA",asset_class="equity",quantity=10,average_cost=100,current_price=100),user,db)
    assessment=risk_view(db.query(RiskSettings).filter_by(user_id=user.id).one())
    assert assessment["asset_class_limits"]["equity"]==40
    check=check_proposed_exposure(ExposureCheckRequest(market_value=5000,asset_class="equity"),user,db)
    assert check["eligible_for_review"] is False
    assert any("asset-class" in w for w in check["warnings"])

def test_backtest_is_lagged_and_saved(db,user,prices):
    # Walk-forward requires at least 180 observations for its initial calibration window.
    t=np.arange(240,dtype=float); prices=(100*np.exp(.001*t+.02*np.sin(t/6))).tolist()
    req=BacktestRequest(engine="momentum",prices=prices,benchmark_prices=prices,initial_capital=10000,fee_bps=5,slippage_bps=2,position_size=.5)
    result=backtest(req,user,db)
    assert result["data_status"]=="historical_simulation"
    assert result["input_provenance"]["source"]=="CALLER_SUPPLIED"
    assert len(result["input_provenance"]["series_sha256"])==64
    assert result["exposure"][:20]==[0]*20
    assert "Not live performance" in result["disclosure"]
    assert "out_of_sample" in result and "risk_check" in result
    assert result["benchmark"]["relative_return_pct"] is not None
    assert result["walk_forward"]["folds"] and result["sortino_ratio"] is not None
    assert result["cost_assumptions_bps"]["slippage"]==2 and result["position_size_fraction"]==.5
    assert len(backtest_history(user,db))==1
    assert db.query(BacktestRow).filter_by(user_id=user.id).count()==1
    with pytest.raises(HTTPException): backtest(BacktestRequest(engine="statistical_arbitrage",prices=prices),user,db)
    with pytest.raises(HTTPException): backtest(BacktestRequest(engine="momentum",prices=[100]*31),user,db)

def test_backtest_saves_caller_supplied_input_fingerprint(db,user,prices):
    result=backtest(BacktestRequest(engine="momentum",prices=prices),user,db)
    saved=next(row for row in backtest_history(user,db) if row["id"]==result["id"])["result"]["input_provenance"]
    assert saved["source"]=="CALLER_SUPPLIED"
    assert saved["observations"]==len(prices) and len(saved["series_sha256"])==64

def test_password_change_is_audited(db,user):
    changed=change_password(PasswordChangeRequest(current_password="A-strong-test-password",new_password="Another-strong-password-2026"),user,db)
    assert changed["changed"] is True
    assert verify_password("Another-strong-password-2026",user.password_hash)
    assert db.query(AuditLog).filter_by(user_id=user.id).count()>=1

def test_central_intelligence_persists_independent_outputs(db,user,prices):
    peer=(np.asarray(prices)*np.exp(.01*np.sin(np.arange(len(prices))/9))).tolist()
    result=intelligence_consensus(IntelligenceRequest(data={"prices":prices,"peer_prices":peer,"volumes":[100.]*len(prices),"highs":(np.asarray(prices)*1.01).tolist(),"lows":(np.asarray(prices)*.99).tolist(),"spot":100,"strike":100,"days_to_expiry":30,"implied_volatility":.25,"status":"historical"}),user,db)
    assert len(result["models"])==len(ENGINES)
    assert all(x.get("execution_id") for x in result["models"])
    assert "not a probability" in result["summary"]["interpretation"].lower()

def test_required_api_routes_are_registered():
    paths={route.path for route in app.routes}
    assert {"/auth/register","/auth/login","/auth/password","/health","/engines/{engine_name}/run","/intelligence/consensus","/jobs","/backtests","/risk/settings","/risk/position-check","/portfolio","/audit","/events"}.issubset(paths)
