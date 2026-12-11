import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart } from 'lightweight-charts';
import { Activity, ArrowUpRight, Bell, ChevronDown, Clock3, LockKeyhole, Search, ShieldCheck, Wallet } from 'lucide-react';

const PAIRS = ['BTC-USDT-SWAP', 'ETH-USDT-SWAP', 'SOL-USDT-SWAP', 'XRP-USDT-SWAP'];
const FRAMES = ['15m', '1H', '4H', '1D'];
const price = n => Number.isFinite(Number(n)) ? Number(n).toLocaleString('en-US', { maximumFractionDigits: Number(n) >= 1000 ? 2 : 5 }) : '—';
const compact = n => Number.isFinite(Number(n)) ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(n)) : '—';
const symbol = id => id.startsWith('BTC') ? '₿' : id.startsWith('ETH') ? 'Ξ' : id.startsWith('SOL') ? '◎' : 'X';
async function getOKX(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`OKX HTTP ${response.status}`);
  const payload = await response.json();
  if (payload.code !== '0') throw new Error(payload.msg || 'OKX API error');
  return payload.data ?? [];
}

export default function App() {
  const [pair, setPair] = useState(PAIRS[0]);
  const [frame, setFrame] = useState('1H');
  const [ticker, setTicker] = useState(null);
  const [derivatives, setDerivatives] = useState({ fundingRate: null, openInterest: null });
  const [markets, setMarkets] = useState([]);
  const [candles, setCandles] = useState([]);
  const [book, setBook] = useState({ asks: [], bids: [] });
  const [calcSide, setCalcSide] = useState('LONG');
  const [calcMargin, setCalcMargin] = useState('100');
  const [calcLeverage, setCalcLeverage] = useState('5');
  const [calcEntry, setCalcEntry] = useState('');
  const [calcExit, setCalcExit] = useState('');
  const [calcFee, setCalcFee] = useState('0.05');
  const [simMargin, setSimMargin] = useState('100');
  const [simLeverage, setSimLeverage] = useState('5');
  const [simSide, setSimSide] = useState('LONG');
  const [simFee, setSimFee] = useState('0.05');
  const [simStopLoss, setSimStopLoss] = useState('');
  const [simTakeProfit, setSimTakeProfit] = useState('');
  const [simTrailingPct, setSimTrailingPct] = useState('');
  const [simAccount, setSimAccount] = useState(() => { try { const saved = JSON.parse(localStorage.getItem('cadillac-sim-v1')); return saved && Number.isFinite(saved.balance) && Array.isArray(saved.positions) ? { ...saved, history: Array.isArray(saved.history) ? saved.history : [] } : { balance: 10000, positions: [], history: [] }; } catch { return { balance: 10000, positions: [], history: [] }; } });
  const [simNotice, setSimNotice] = useState('');
  const [status, setStatus] = useState('Connecting to OKX');
  const [updated, setUpdated] = useState(null);
  const chartHost = useRef(null);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const data = await getOKX('https://www.okx.com/api/v5/market/tickers?instType=SWAP');
        if (!live) return;
        setMarkets(data.filter(x => PAIRS.includes(x.instId)));
        setStatus('Live market feed');
        setUpdated(new Date());
      } catch { if (live) setStatus('Feed unavailable'); }
    };
    load(); const id = setInterval(load, 15000);
    return () => { live = false; clearInterval(id); };
  }, []);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const [a,b] = await Promise.all([
          fetch(`https://www.okx.com/api/v5/market/ticker?instId=${pair}`),
          fetch(`https://www.okx.com/api/v5/market/candles?instId=${pair}&bar=${frame}&limit=120`)
        ]);
        const [tickerData,candleData] = await Promise.all([a.json(),b.json()]);
        if (!a.ok || !b.ok || tickerData.code !== '0' || candleData.code !== '0') throw new Error('OKX market data unavailable');
        if (!live) return;
        setTicker(tickerData.data?.[0] || null);
        setCandles((candleData.data || []).filter(c => c.length >= 5 && Number.isFinite(Number(c[0]))).map(c => ({time:Math.floor(Number(c[0])/1000),open:+c[1],high:+c[2],low:+c[3],close:+c[4]})).reverse());
        setUpdated(new Date());
      } catch { if (live) setStatus('Market feed temporarily unavailable'); }
    };
    load(); const id = setInterval(load, 20000);
    return () => { live = false; clearInterval(id); };
  }, [pair,frame]);

  useEffect(() => {
    let live = true;
    const loadDerivatives = async () => {
      try {
        const [funding, interest] = await Promise.all([
          getOKX(`https://www.okx.com/api/v5/public/funding-rate?instId=${pair}`),
          getOKX(`https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=${pair}`)
        ]);
        if (!live) return;
        setDerivatives({
          fundingRate: funding[0]?.fundingRate != null ? Number(funding[0].fundingRate) * 100 : null,
          openInterest: interest[0]?.oiCcy != null ? Number(interest[0].oiCcy) : (interest[0]?.oi != null ? Number(interest[0].oi) : null)
        });
      } catch {
        if (live) setDerivatives({ fundingRate: null, openInterest: null });
      }
    };
    loadDerivatives();
    const id = setInterval(loadDerivatives, 30000);
    return () => { live = false; clearInterval(id); };
  }, [pair]);

  useEffect(() => {
    let live = true;
    const loadBook = async () => {
      try {
        const response = await fetch(`https://www.okx.com/api/v5/market/books?instId=${pair}&sz=8`);
        if (!response.ok) throw new Error('Order book unavailable');
        const payload = await response.json();
        if (payload.code !== '0') throw new Error(payload.msg || 'Order book unavailable');
        const snapshot = payload.data?.[0];
        if (!live || !snapshot) return;
        setBook({
          asks: (snapshot.asks || []).slice(0, 6).reverse().map(level => ({ price: Number(level[0]), size: Number(level[1]) })),
          bids: (snapshot.bids || []).slice(0, 6).map(level => ({ price: Number(level[0]), size: Number(level[1]) }))
        });
      } catch { if (live) setBook({ asks: [], bids: [] }); }
    };
    loadBook();
    const id = setInterval(loadBook, 5000);
    return () => { live = false; clearInterval(id); };
  }, [pair]);

  useEffect(() => {
    if (!chartHost.current || !candles.length) return;
    const chart = createChart(chartHost.current, {
      width: chartHost.current.clientWidth, height: 390,
      layout:{background:{color:'#0a1018'},textColor:'#8291a5',fontFamily:'IBM Plex Mono,monospace'},
      grid:{vertLines:{color:'#172330'},horzLines:{color:'#172330'}},
      rightPriceScale:{borderColor:'#243242'},
      timeScale:{borderColor:'#243242',timeVisible:true},
      crosshair:{vertLine:{color:'#62748a'},horzLine:{color:'#62748a'}}
    });
    const series = chart.addCandlestickSeries({upColor:'#62d6b0',downColor:'#f07883',borderUpColor:'#62d6b0',borderDownColor:'#f07883',wickUpColor:'#62d6b0',wickDownColor:'#f07883'});
    series.setData(candles); chart.timeScale().fitContent();
    const observer = new ResizeObserver(entries => chart.applyOptions({width:entries[0].contentRect.width}));
    observer.observe(chartHost.current);
    return () => { observer.disconnect(); chart.remove(); };
  }, [candles]);

  const change = ticker?.open24h ? (Number(ticker.last)/Number(ticker.open24h)-1)*100 : null;
  const calc = useMemo(() => {
    const margin = Number(calcMargin), leverage = Number(calcLeverage), entry = Number(calcEntry), exit = Number(calcExit), feeRate = Number(calcFee) / 100;
    if (![margin, leverage, entry, exit, feeRate].every(Number.isFinite) || margin <= 0 || leverage <= 0 || entry <= 0 || exit <= 0 || feeRate < 0) return null;
    const notional = margin * leverage, quantity = notional / entry;
    const gross = (calcSide === 'LONG' ? exit - entry : entry - exit) * quantity;
    const fees = (notional + quantity * exit) * feeRate;
    return { notional, quantity, gross, fees, net: gross - fees, roi: gross / margin * 100 };
  }, [calcSide, calcMargin, calcLeverage, calcEntry, calcExit, calcFee]);
  const rows = useMemo(() => PAIRS.map(id => markets.find(m => m.instId === id)).filter(Boolean), [markets]);
  const simMarks = useMemo(() => Object.fromEntries(PAIRS.map(id => [id, Number(markets.find(m => m.instId === id)?.last) || (id === pair ? Number(ticker?.last) : 0)])), [markets, pair, ticker]);
  const simUsedMargin = simAccount.positions.reduce((sum, p) => sum + p.margin, 0);
  const simUnrealized = simAccount.positions.reduce((sum, p) => { const mark = simMarks[p.pair]; return sum + (mark > 0 ? (p.side === 'LONG' ? mark - p.entry : p.entry - mark) * p.quantity : 0); }, 0);
  const simEquity = simAccount.balance + simUnrealized;
  const simAvailable = simEquity - simUsedMargin;
  const simExposure = simAccount.positions.reduce((sum, p) => sum + p.margin * p.leverage, 0);
  const simMarginUse = simEquity > 0 ? simUsedMargin / simEquity * 100 : 0;
  const simRiskState = simAccount.positions.length === 0 ? 'NO OPEN EXPOSURE' : simMarginUse >= 80 ? 'HIGH MARGIN USE' : simMarginUse >= 50 ? 'ELEVATED MARGIN USE' : 'WITHIN SIMULATOR LIMIT';
  const simHistory = Array.isArray(simAccount.history) ? simAccount.history : [];
  const simStats = useMemo(() => {
    const wins = simHistory.filter(t => t.netPnl > 0);
    const losses = simHistory.filter(t => t.netPnl < 0);
    const net = simHistory.reduce((sum, t) => sum + t.netPnl, 0);
    const grossWins = wins.reduce((sum, t) => sum + t.netPnl, 0);
    const grossLosses = Math.abs(losses.reduce((sum, t) => sum + t.netPnl, 0));
    return { count: simHistory.length, wins: wins.length, losses: losses.length, winRate: simHistory.length ? wins.length / simHistory.length * 100 : 0, net, profitFactor: grossLosses ? grossWins / grossLosses : (grossWins ? Infinity : 0), best: simHistory.length ? Math.max(...simHistory.map(t => t.netPnl)) : 0, worst: simHistory.length ? Math.min(...simHistory.map(t => t.netPnl)) : 0 };
  }, [simHistory]);
  const simCurve = useMemo(() => {
    let running = 0;
    return [...simHistory].slice().reverse().map(t => { running += t.netPnl; return { ...t, cumulative: running }; });
  }, [simHistory]);
  useEffect(() => { try { localStorage.setItem('cadillac-sim-v1', JSON.stringify(simAccount)); } catch {} }, [simAccount]);
  const openSimPosition = () => {
    const margin = Number(simMargin), leverage = Number(simLeverage), fee = Number(simFee) / 100, entry = Number(simMarks[pair]);
    if (!Number.isFinite(margin) || !Number.isFinite(leverage) || !Number.isFinite(fee) || margin <= 0 || leverage <= 0 || fee < 0 || !Number.isFinite(entry) || entry <= 0) { setSimNotice('Enter valid margin, leverage and wait for a live market price.'); return; }
    if (margin > simAvailable) { setSimNotice('Insufficient available virtual margin.'); return; }
    const stopLoss = simStopLoss.trim() === '' ? null : Number(simStopLoss);
    const takeProfit = simTakeProfit.trim() === '' ? null : Number(simTakeProfit);
    const trailingPct = simTrailingPct.trim() === '' ? null : Number(simTrailingPct);
    if (trailingPct !== null && (!Number.isFinite(trailingPct) || trailingPct <= 0 || trailingPct >= 100)) { setSimNotice('Trailing stop distance must be greater than 0% and below 100%.'); return; }
    if ((stopLoss !== null && (!Number.isFinite(stopLoss) || stopLoss <= 0)) || (takeProfit !== null && (!Number.isFinite(takeProfit) || takeProfit <= 0))) { setSimNotice('Stop loss and take profit must be positive prices, or left blank.'); return; }
    if (simSide === 'LONG' && ((stopLoss !== null && stopLoss >= entry) || (takeProfit !== null && takeProfit <= entry))) { setSimNotice('For LONG: stop loss must be below entry and take profit above entry.'); return; }
    if (simSide === 'SHORT' && ((stopLoss !== null && stopLoss <= entry) || (takeProfit !== null && takeProfit >= entry))) { setSimNotice('For SHORT: stop loss must be above entry and take profit below entry.'); return; }
    const notional = margin * leverage, quantity = notional / entry, openFee = notional * fee;
    if (openFee >= margin) { setSimNotice('Fee is too large for this margin.'); return; }
    setSimAccount(prev => ({ ...prev, balance: prev.balance - openFee, positions: [...prev.positions, { id: `${Date.now()}-${Math.random().toString(36).slice(2,7)}`, pair, side: simSide, entry, quantity, margin, leverage, openFee, feeRate: fee, stopLoss, takeProfit, trailingPct, bestPrice: entry, openedAt: new Date().toISOString() }] }));
    setSimNotice(`${simSide} ${pair.replace('-USDT-SWAP','')} position opened in simulation.`);
  };
  const closeSimPosition = (id, triggerMark = null, closeReason = 'MANUAL') => {
    const position = simAccount.positions.find(p => p.id === id);
    if (!position) return;
    const mark = triggerMark ?? simMarks[position.pair];
    if (!Number.isFinite(mark) || mark <= 0) { setSimNotice('Cannot close: live price is unavailable.'); return; }
    const gross = (position.side === 'LONG' ? mark - position.entry : position.entry - mark) * position.quantity;
    const closeFee = position.quantity * mark * position.feeRate;
    const net = gross - position.openFee - closeFee;
    const trade = { id: position.id, pair: position.pair, side: position.side, entry: position.entry, exit: mark, quantity: position.quantity, margin: position.margin, leverage: position.leverage, openedAt: position.openedAt, closedAt: new Date().toISOString(), closeReason, grossPnl: gross, openFee: position.openFee, closeFee, netPnl: net, roi: position.margin > 0 ? net / position.margin * 100 : 0 };
    setSimAccount(prev => ({ ...prev, balance: prev.balance + gross - closeFee, positions: prev.positions.filter(p => p.id !== id), history: [trade, ...(prev.history || [])].slice(0, 100) }));
    setSimNotice(`${closeReason === 'STOP_LOSS' ? 'Stop loss triggered' : closeReason === 'TAKE_PROFIT' ? 'Take profit triggered' : closeReason === 'TRAILING_STOP' ? 'Trailing stop triggered' : 'Position closed'}. Realized PnL: ${net >= 0 ? '+' : ''}${price(net)} USDT.`);
  };
  useEffect(() => {
    simAccount.positions.forEach(position => {
      const mark = simMarks[position.pair];
      if (!Number.isFinite(mark) || mark <= 0) return;
      const best = Number(position.bestPrice) > 0 ? Number(position.bestPrice) : position.entry;
      const improvedBest = position.side === 'LONG' ? Math.max(best, mark) : Math.min(best, mark);
      const trailingPrice = position.trailingPct ? improvedBest * (position.side === 'LONG' ? 1 - position.trailingPct / 100 : 1 + position.trailingPct / 100) : null;
      if (improvedBest !== best) setSimAccount(prev => ({ ...prev, positions: prev.positions.map(p => p.id === position.id ? { ...p, bestPrice: improvedBest } : p) }));
      const stopHit = position.stopLoss != null && (position.side === 'LONG' ? mark <= position.stopLoss : mark >= position.stopLoss);
      const trailingHit = trailingPrice != null && (position.side === 'LONG' ? mark <= trailingPrice : mark >= trailingPrice);
      const targetHit = position.takeProfit != null && (position.side === 'LONG' ? mark >= position.takeProfit : mark <= position.takeProfit);
      if (stopHit) closeSimPosition(position.id, mark, 'STOP_LOSS');
      else if (trailingHit) closeSimPosition(position.id, mark, 'TRAILING_STOP');
      else if (targetHit) closeSimPosition(position.id, mark, 'TAKE_PROFIT');
    });
  }, [simMarks, simAccount.positions]);
  const resetSimAccount = () => { if (window.confirm('Reset simulator to 10,000 USDT and close all virtual positions?')) { setSimAccount({ balance: 10000, positions: [], history: [] }); setSimNotice('Virtual account and trade history reset to 10,000 USDT.'); } };
  const exportSimHistory = () => {
    if (!simHistory.length) return;
    const columns = ['Closed At','Opened At','Instrument','Side','Entry Price','Exit Price','Quantity','Margin USDT','Leverage','Close Reason','Gross PnL USDT','Open Fee USDT','Close Fee USDT','Net PnL USDT','Net ROI %'];
    const cell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const records = simHistory.map(t => [t.closedAt,t.openedAt,t.pair,t.side,t.entry,t.exit,t.quantity,t.margin,t.leverage,t.closeReason || 'MANUAL',t.grossPnl,t.openFee,t.closeFee,t.netPnl,t.roi]);
    const csv = [columns, ...records].map(row => row.map(cell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cadillac-paper-trades-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return <main className="terminal">
    <header className="masthead">
      <a className="wordmark" href="#"><span className="brand-glyph">C</span><span>CADILLAC<small>DERIVATIVES TERMINAL</small></span></a>
      <nav><a className="nav-active" href="#terminal">Terminal</a><a href="#markets">Markets</a><a href="#risk">Risk desk</a><a href="/manifesto">Manifesto</a></nav>
      <div className="mast-actions"><span className="feed-state"><i/> {status}</span><button className="quiet-icon" aria-label="Notifications"><Bell size={16}/></button><button className="account-button" disabled><Wallet size={14}/> ACCOUNT <LockKeyhole size={12}/></button></div>
    </header>

    <div className="ticker-strip"><span className="strip-label">MARKET PULSE</span>{rows.map(m=>{const pct=m.open24h?(Number(m.last)/Number(m.open24h)-1)*100:null;return <button key={m.instId} onClick={()=>setPair(m.instId)} className={pair===m.instId?'pulse-active':''}><b>{m.instId.split('-')[0]}</b><strong>{price(m.last)}</strong><em className={pct>=0?'positive':'negative'}>{pct==null?'—':`${pct>=0?'+':''}${pct.toFixed(2)}%`}</em></button>})}<span className="strip-source">SOURCE · OKX / PUBLIC API</span></div>

    <section className="page-heading">
      <div><div className="kicker"><span/> MARKET INTELLIGENCE <b>01 / PERPETUALS</b></div><h1>Trading <i>floor.</i></h1><p>One screen for market structure, price action and risk context.</p></div>
      <div className="session-card"><small>SESSION STATUS</small><strong><i/> PUBLIC DATA STREAM</strong><span>Read-only environment · Order routing offline</span></div>
    </section>

    <section className="instrument-bar">
      <div className="instrument-name"><span className="coin-mark">{symbol(pair)}</span><div><b>{pair.replace('-SWAP','').replace('-',' / ')}</b><small>USDT PERPETUAL <span>·</span> LINEAR CONTRACT</small></div><ChevronDown size={14}/></div>
      <div className="instrument-price"><strong>{price(ticker?.last)}</strong><span className={change>=0?'positive':'negative'}>{change==null?'—':`${change>=0?'+':''}${change.toFixed(2)}%`} <small>24H</small></span></div>
      <div className="instrument-meta"><Metric label="24H HIGH" value={price(ticker?.high24h)}/><Metric label="24H LOW" value={price(ticker?.low24h)}/><Metric label="VOLUME (USDT)" value={compact(ticker?.volCcy24h)}/><Metric label="FUNDING RATE" value={derivatives.fundingRate == null ? "—" : `${derivatives.fundingRate >= 0 ? "+" : ""}${derivatives.fundingRate.toFixed(4)}%`}/><Metric label="OPEN INTEREST" value={derivatives.openInterest == null ? "—" : compact(derivatives.openInterest)}/></div>
    </section>

    <section className="main-grid" id="terminal">
      <div className="left-stack">
        <section className="module chart-module">
          <div className="module-heading"><div><span className="module-index">A / 01</span><div><h2>Price action</h2><p>OHLC · {pair} · OKX perpetual contract</p></div></div><div className="time-controls">{FRAMES.map(f=><button className={frame===f?'time-active':''} onClick={()=>setFrame(f)} key={f}>{f}</button>)}</div></div>
          <div className="chart-canvas"><div ref={chartHost} className="chart-host"/>{!candles.length&&<div className="loading">Waiting for price data…</div>}</div>
          <div className="chart-legend"><span><i className="bull"/> BULLISH</span><span><i className="bear"/> BEARISH</span><span><Activity size={12}/> LIVE CANDLES</span><span className="chart-updated"><Clock3 size={12}/> {updated?updated.toLocaleTimeString():'SYNCING'}</span></div>
        </section>
        <section className="module market-module" id="markets">
          <div className="module-heading"><div><span className="module-index">A / 02</span><div><h2>Market watch</h2><p>Selected USDT-margined perpetual contracts</p></div></div><span className="watch-label"><Search size={13}/> WATCHLIST / 04</span></div>
          <div className="table-scroll"><table><thead><tr><th>INSTRUMENT</th><th>LAST PRICE</th><th>24H CHANGE</th><th>24H HIGH</th><th>24H LOW</th><th>TURNOVER</th></tr></thead><tbody>{rows.map(m=>{const pct=m.open24h?(Number(m.last)/Number(m.open24h)-1)*100:null;return <tr key={m.instId} onClick={()=>setPair(m.instId)} className={m.instId===pair?'row-active':''}><td><span className="table-coin">{symbol(m.instId)}</span><b>{m.instId.replace('-USDT-SWAP','')}</b></td><td>{price(m.last)}</td><td className={pct>=0?'positive':'negative'}>{pct==null?'—':`${pct>=0?'+':''}${pct.toFixed(2)}%`}</td><td>{price(m.high24h)}</td><td>{price(m.low24h)}</td><td>{compact(m.volCcy24h)}</td></tr>})}</tbody></table>{!rows.length&&<div className="loading-row">Connecting to exchange…</div>}</div>
        </section>
      </div>

      <aside className="right-stack">
        <section className="module execution-module"><div className="module-heading"><div><span className="module-index">B / 01</span><div><h2>Execution desk</h2><p>Order entry interface</p></div></div><LockKeyhole size={15}/></div><div className="execution-lock"><ShieldCheck size={17}/><div><b>SIMULATION ONLY</b><span>Live order routing is not connected.</span></div></div><div className="direction-tabs"><button>BUY / LONG</button><button>SELL / SHORT</button></div><Field label="ORDER TYPE" value="Limit order"/><Field label="LIMIT PRICE" value="— USDT"/><Field label="CONTRACT SIZE" value="— contracts"/><div className="leverage-row"><span>LEVERAGE</span><b>— x</b></div><div className="leverage-track"><i/></div><div className="execution-summary"><span>Available margin <b>Not connected</b></span><span>Est. liquidation <b>—</b></span><span>Trading fee <b>—</b></span></div><button className="route-disabled" disabled><LockKeyhole size={13}/> ORDER ROUTING DISABLED</button><p className="desk-foot"><ShieldCheck size={12}/> No exchange credentials stored or requested.</p></section>
        <section className="module book-module">
          <div className="module-heading"><div><span className="module-index">B / 03</span><div><h2>Order book</h2><p>Aggregated public depth · {pair}</p></div></div><span className="book-live">LIVE</span></div>
          <div className="book-columns"><span>PRICE (USDT)</span><span>SIZE</span></div>
          <div className="book-side asks">{book.asks.map((level,i)=><div className="book-row" key={`a-${i}`}><i style={{width:`${Math.min(100,level.size/(Math.max(...book.asks.map(x=>x.size),1))*100)}%`}}/><b>{price(level.price)}</b><span>{level.size.toFixed(3)}</span></div>)}</div>
          <div className="book-mid">{book.asks.length && book.bids.length ? price((book.asks[book.asks.length-1].price + book.bids[0].price)/2) : '—'} <small>MID PRICE</small></div>
          <div className="book-side bids">{book.bids.map((level,i)=><div className="book-row" key={`b-${i}`}><i style={{width:`${Math.min(100,level.size/(Math.max(...book.bids.map(x=>x.size),1))*100)}%`}}/><b>{price(level.price)}</b><span>{level.size.toFixed(3)}</span></div>)}</div>
          {!book.asks.length&&!book.bids.length&&<div className="book-empty">Waiting for order book snapshot…</div>}
        </section>
        <section className="module calculator-module" id="calculator">
          <div className="module-heading"><div><span className="module-index">B / 04</span><div><h2>Position calculator</h2><p>Linear USDT perpetual · estimated values</p></div></div><span className="calc-tag">NO ORDERS</span></div>
          <div className="calc-directions"><button className={calcSide==='LONG'?'calc-long active':'calc-long'} onClick={()=>setCalcSide('LONG')}>LONG</button><button className={calcSide==='SHORT'?'calc-short active':'calc-short'} onClick={()=>setCalcSide('SHORT')}>SHORT</button></div>
          <div className="calc-input-grid">
            <label>INITIAL MARGIN (USDT)<input type="number" min="0" step="any" value={calcMargin} onChange={e=>setCalcMargin(e.target.value)} /></label>
            <label>LEVERAGE (X)<input type="number" min="0" step="any" value={calcLeverage} onChange={e=>setCalcLeverage(e.target.value)} /></label>
            <label>ENTRY PRICE<input type="number" min="0" step="any" placeholder={ticker?.last || 'Enter price'} value={calcEntry} onChange={e=>setCalcEntry(e.target.value)} /></label>
            <label>EXIT / MARK PRICE<input type="number" min="0" step="any" placeholder="Enter price" value={calcExit} onChange={e=>setCalcExit(e.target.value)} /></label>
            <label>TAKER FEE (%)<input type="number" min="0" step="any" value={calcFee} onChange={e=>setCalcFee(e.target.value)} /></label>
          </div>
          <div className="calc-results">
            <div><small>POSITION NOTIONAL</small><b>{calc?price(calc.notional)+' USDT':'—'}</b></div>
            <div><small>POSITION SIZE</small><b>{calc?calc.quantity.toFixed(6)+' '+pair.split('-')[0]:'—'}</b></div>
            <div><small>GROSS PNL</small><b className={calc?(calc.gross>=0?'positive':'negative'):''}>{calc?(calc.gross>=0?'+':'')+price(calc.gross)+' USDT':'—'}</b></div>
            <div><small>EST. ROUND-TRIP FEES</small><b>{calc?price(calc.fees)+' USDT':'—'}</b></div>
            <div className="calc-net"><small>ESTIMATED NET PNL</small><b className={calc?(calc.net>=0?'positive':'negative'):''}>{calc?(calc.net>=0?'+':'')+price(calc.net)+' USDT':'—'}</b></div>
            <div><small>GROSS ROI ON MARGIN</small><b className={calc?(calc.roi>=0?'positive':'negative'):''}>{calc?(calc.roi>=0?'+':'')+calc.roi.toFixed(2)+'%':'—'}</b></div>
          </div>
          <p className="calc-note">Illustrative estimate only. Assumes a linear USDT contract and the fee rate entered above. Excludes funding, slippage, tiered fees and maintenance margin. No liquidation price is shown; actual liquidation depends on exchange risk tiers and account settings.</p>
        </section>
        <section className="module simulator-module" id="simulator">
          <div className="module-heading"><div><span className="module-index">B / 05</span><div><h2>Trading simulator</h2><p>Virtual USDT account · saved on this device</p></div></div><span className="calc-tag">PAPER MODE</span></div>
          <div className="sim-account-grid">
            <div><small>ACCOUNT EQUITY</small><b>{price(simEquity)} <i>USDT</i></b></div>
            <div><small>AVAILABLE MARGIN</small><b>{price(simAvailable)} <i>USDT</i></b></div>
            <div><small>USED MARGIN</small><b>{price(simUsedMargin)} <i>USDT</i></b></div>
            <div><small>UNREALIZED PNL</small><b className={simUnrealized>=0?'positive':'negative'}>{simUnrealized>=0?'+':''}{price(simUnrealized)} <i>USDT</i></b></div>
          </div>
          <div className="sim-create">
            <div className="sim-subhead"><b>OPEN VIRTUAL POSITION</b><span>{pair.replace('-USDT-SWAP','')} · MARK {price(simMarks[pair])}</span></div>
            <div className="calc-directions"><button className={simSide==='LONG'?'calc-long active':'calc-long'} onClick={()=>setSimSide('LONG')}>LONG</button><button className={simSide==='SHORT'?'calc-short active':'calc-short'} onClick={()=>setSimSide('SHORT')}>SHORT</button></div>
            <div className="calc-input-grid">
              <label>MARGIN (USDT)<input type="number" min="0" step="any" value={simMargin} onChange={e=>setSimMargin(e.target.value)}/></label>
              <label>LEVERAGE (X)<input type="number" min="0" max="125" step="any" value={simLeverage} onChange={e=>setSimLeverage(e.target.value)}/></label>
              <label>TAKER FEE (%)<input type="number" min="0" step="any" value={simFee} onChange={e=>setSimFee(e.target.value)}/></label>
              <label>STOP LOSS (OPTIONAL)<input type="number" min="0" step="any" placeholder="Price trigger" value={simStopLoss} onChange={e=>setSimStopLoss(e.target.value)}/></label>
              <label>TAKE PROFIT (OPTIONAL)<input type="number" min="0" step="any" placeholder="Price target" value={simTakeProfit} onChange={e=>setSimTakeProfit(e.target.value)}/></label>
              <label>TRAILING STOP (%)<input type="number" min="0" max="99.99" step="any" placeholder="e.g. 1.5" value={simTrailingPct} onChange={e=>setSimTrailingPct(e.target.value)}/></label>
              <div className="sim-estimate"><small>POSITION NOTIONAL</small><b>{Number(simMargin)>0&&Number(simLeverage)>0?price(Number(simMargin)*Number(simLeverage)):'—'} USDT</b></div>
            </div>
            <button className="sim-open-button" onClick={openSimPosition} disabled={!simMarks[pair]}>OPEN {simSide} POSITION <ArrowUpRight size={13}/></button>
            {simNotice&&<p className="sim-notice" role="status">{simNotice}</p>}
          </div>
          <div className="sim-positions-head"><b>OPEN POSITIONS <span>{simAccount.positions.length}</span></b><button onClick={resetSimAccount}>RESET ACCOUNT</button></div>
          {simAccount.positions.length ? <div className="sim-position-list">{simAccount.positions.map(p=>{const mark=simMarks[p.pair];const pnl=mark>0?(p.side==='LONG'?mark-p.entry:p.entry-mark)*p.quantity:0;return <div className="sim-position" key={p.id}><div className="sim-position-title"><b>{p.pair.replace('-USDT-SWAP','')} <i className={p.side==='LONG'?'positive':'negative'}>{p.side}</i></b><span>{p.leverage}x · {price(p.margin)} USDT margin</span></div><div className="sim-position-data"><span>ENTRY <b>{price(p.entry)}</b></span><span>MARK <b>{mark>0?price(mark):'—'}</b></span><span>SIZE <b>{p.quantity.toFixed(6)}</b></span><span>STOP / TARGET <b>{p.stopLoss ? price(p.stopLoss) : '—'} / {p.takeProfit ? price(p.takeProfit) : '—'}</b></span><span>TRAILING STOP <b>{p.trailingPct ? `${p.trailingPct}% · ${price((Number(p.bestPrice) || p.entry) * (p.side === 'LONG' ? 1 - p.trailingPct / 100 : 1 + p.trailingPct / 100))}` : 'OFF'}</b></span><span>UNREALIZED <b className={pnl>=0?'positive':'negative'}>{pnl>=0?'+':''}{price(pnl)} USDT</b></span></div><button onClick={()=>closeSimPosition(p.id)} disabled={!mark}>CLOSE POSITION</button></div>})}</div> : <div className="sim-empty">No open virtual positions. Open a simulated Long or Short to begin.</div>}
          <p className="calc-note">Stop loss, take profit and trailing stop are local simulated triggers evaluated against the public OKX price feed. Trailing distance follows the best observed price in the favorable direction. They only operate while this page is open and market data is updating; gaps and polling delay can cause execution beyond the trigger. Paper trading only. Starts with 10,000 virtual USDT. Positions and balance are stored in this browser on this device. Market prices come from the public OKX feed. Fees are estimates; funding, slippage, liquidation and exchange margin tiers are not simulated.</p>
        </section>
        <section className="module performance-module" id="performance">
          <div className="module-heading"><div><span className="module-index">B / 06</span><div><h2>Performance & trade history</h2><p>Closed paper trades · latest 100 records</p></div></div><span className="calc-tag">ANALYTICS</span></div>
          <div className="performance-grid">
            <div><small>CLOSED TRADES</small><b>{simStats.count}</b></div>
            <div><small>WIN RATE</small><b>{simStats.count ? simStats.winRate.toFixed(1)+'%' : '—'}</b></div>
            <div><small>REALIZED NET PNL</small><b className={simStats.net>=0?'positive':'negative'}>{simStats.count?(simStats.net>=0?'+':'')+price(simStats.net)+' USDT':'—'}</b></div>
            <div><small>PROFIT FACTOR</small><b>{simStats.count?(Number.isFinite(simStats.profitFactor)?simStats.profitFactor.toFixed(2):'∞'):'—'}</b></div>
            <div><small>WIN / LOSS</small><b><i className="positive">{simStats.wins}</i> / <i className="negative">{simStats.losses}</i></b></div>
            <div><small>BEST / WORST</small><b>{simStats.count?<><i className="positive">+{price(simStats.best)}</i> / <i className="negative">{price(simStats.worst)}</i></>:'—'}</b></div>
          </div>
          {simCurve.length ? <div className="performance-chart"><div className="performance-chart-head"><b>CUMULATIVE REALIZED PNL</b><span>{simCurve.length} CLOSED TRADES</span></div><div className="performance-bars">{simCurve.slice(-24).map((t,i)=>{const max=Math.max(1,...simCurve.slice(-24).map(x=>Math.abs(x.cumulative)));return <div className="performance-bar-slot" key={t.id} title={`Trade ${i+1}: ${t.cumulative>=0?'+':''}${price(t.cumulative)} USDT cumulative`}><i className={t.cumulative>=0?'bar-positive':'bar-negative'} style={{height:`${Math.max(3,Math.abs(t.cumulative)/max*100)}%`}}/></div>})}</div><div className="performance-chart-foot"><span>OLDEST</span><span>NEWEST</span></div></div> : <div className="sim-empty">Performance chart will appear after your first virtual position is closed.</div>}
          <div className="sim-positions-head"><b>CLOSED TRADE LOG <span>{simHistory.length}</span></b><div className="history-actions"><span className="history-retention">UP TO 100 · LOCAL</span><button className="history-export" onClick={exportSimHistory} disabled={!simHistory.length}>EXPORT CSV</button></div></div>
          {simHistory.length ? <div className="trade-history-list">{simHistory.slice(0,20).map(t=><div className="trade-history-row" key={t.id}><div className="trade-history-main"><b>{t.pair.replace('-USDT-SWAP','')} <i className={t.side==='LONG'?'positive':'negative'}>{t.side}</i></b><span>{new Date(t.closedAt).toLocaleString()} · {t.closeReason || 'MANUAL'}</span></div><div className="trade-history-detail"><span>ENTRY <b>{price(t.entry)}</b></span><span>EXIT <b>{price(t.exit)}</b></span><span>LEVERAGE <b>{t.leverage}x</b></span><span>NET ROI <b className={t.roi>=0?'positive':'negative'}>{t.roi>=0?'+':''}{t.roi.toFixed(2)}%</b></span></div><strong className={t.netPnl>=0?'positive':'negative'}>{t.netPnl>=0?'+':''}{price(t.netPnl)} USDT</strong></div>)}</div> : <div className="sim-empty">No closed trades yet. Your completed paper trades will be recorded here.</div>}
          <p className="calc-note">Analytics use realized PnL after estimated opening and closing taker fees. Profit factor excludes zero-PnL trades. The cumulative chart follows the chronological close order; this is local paper-trading data, not exchange account performance.</p>
        </section>
        <section className="module risk-module" id="risk">
          <div className="module-heading"><div><span className="module-index">B / 02</span><div><h2>Risk monitor</h2><p>Paper account exposure · local estimates</p></div></div><span className="calc-tag">PAPER RISK</span></div>
          <div className="risk-status"><i className={simMarginUse>=80?'risk-alert':simMarginUse>=50?'risk-warn':'risk-ok'}/><b>{simRiskState}</b><span>{simAccount.positions.length} OPEN</span></div>
          <div className="risk-meter"><div><span>MARGIN UTILIZATION</span><b>{simMarginUse.toFixed(1)}%</b></div><i><span style={{width:`${Math.min(100,Math.max(0,simMarginUse))}%`}}/></i><small>Used margin relative to current simulator equity</small></div>
          <div className="risk-metrics">
            <div><small>GROSS EXPOSURE</small><b>{price(simExposure)} <i>USDT</i></b></div>
            <div><small>USED MARGIN</small><b>{price(simUsedMargin)} <i>USDT</i></b></div>
            <div><small>AVAILABLE MARGIN</small><b>{price(simAvailable)} <i>USDT</i></b></div>
            <div><small>UNREALIZED PNL</small><b className={simUnrealized>=0?'positive':'negative'}>{simUnrealized>=0?'+':''}{price(simUnrealized)} <i>USDT</i></b></div>
          </div>
          <div className="risk-open-head">POSITION EXPOSURE</div>
          {simAccount.positions.length ? <div className="risk-position-list">{simAccount.positions.map(p=><div className="risk-position-row" key={p.id}><span><b>{p.pair.split('-')[0]}</b><i className={p.side==='LONG'?'positive':'negative'}>{p.side}</i></span><strong>{price(p.margin*p.leverage)} USDT</strong><small>{p.leverage}x · margin {price(p.margin)} USDT</small></div>)}</div> : <div className="risk-no-positions">No simulated exposure. Open a paper position to populate this monitor.</div>}
          <p className="risk-footnote">Simulator-only estimates. This is not an exchange margin ratio and does not calculate liquidation price, maintenance margin, funding or portfolio risk across a live account.</p>
        </section>
        <div className="disclaimer"><b>RISK NOTICE</b><p>Perpetual futures use leverage and can result in rapid losses. Market data is informational and may be delayed.</p><a href="https://www.okx.com/docs-v5/en/" target="_blank" rel="noreferrer">API DOCUMENTATION <ArrowUpRight size={11}/></a></div>
      </aside>
    </section>
    <footer><span className="footer-brand">CADILLAC <i>TERMINAL</i></span><span><i/> MARKET DATA · OKX PUBLIC API · READ ONLY</span><span>BUILT FOR PRECISION, NOT NOISE.</span></footer>
  </main>;
}
function Metric({label,value}){return <div className="metric"><small>{label}</small><b>{value}</b></div>}
function Field({label,value}){return <div className="desk-field"><label>{label}</label><div>{value}<span>—</span></div></div>}
