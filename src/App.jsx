import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart } from 'lightweight-charts';
import { Activity, Bell, ChevronDown, Clock3, LockKeyhole, Search, Settings2, ShieldCheck, Wallet } from 'lucide-react';

const PAIRS = ['BTC-USDT-SWAP', 'ETH-USDT-SWAP', 'SOL-USDT-SWAP', 'XRP-USDT-SWAP'];
const FRAMES = ['15m', '1H', '4H', '1D'];
const price = n => Number.isFinite(Number(n)) ? Number(n).toLocaleString('en-US', { maximumFractionDigits: Number(n) >= 1000 ? 2 : 5 }) : '—';
const compact = n => Number.isFinite(Number(n)) ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(n)) : '—';

export default function App() {
  const [pair, setPair] = useState(PAIRS[0]);
  const [frame, setFrame] = useState('1H');
  const [ticker, setTicker] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [candles, setCandles] = useState([]);
  const [status, setStatus] = useState('Connecting to OKX');
  const [updated, setUpdated] = useState(null);
  const chartHost = useRef(null);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const r = await fetch('https://www.okx.com/api/v5/market/tickers?instType=SWAP');
        const j = await r.json();
        if (!live || j.code !== '0') throw new Error('feed');
        setMarkets(j.data.filter(x => PAIRS.includes(x.instId)));
        setStatus('Live public market data');
        setUpdated(new Date());
      } catch { if (live) setStatus('OKX feed unavailable'); }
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
        const [x,y] = await Promise.all([a.json(),b.json()]);
        if (!live || x.code !== '0' || y.code !== '0') throw new Error('feed');
        setTicker(x.data?.[0] || null);
        setCandles((y.data || []).map(c => ({time:Math.floor(Number(c[0])/1000),open:+c[1],high:+c[2],low:+c[3],close:+c[4]})).reverse());
        setUpdated(new Date());
      } catch { if (live) setStatus('Market feed temporarily unavailable'); }
    };
    load(); const id = setInterval(load, 20000);
    return () => { live = false; clearInterval(id); };
  }, [pair,frame]);

  useEffect(() => {
    if (!chartHost.current || !candles.length) return;
    const chart = createChart(chartHost.current, {
      width: chartHost.current.clientWidth, height: 365,
      layout:{background:{color:'#0b1019'},textColor:'#8793a8',fontFamily:'Manrope,system-ui'},
      grid:{vertLines:{color:'#151e2b'},horzLines:{color:'#151e2b'}},
      rightPriceScale:{borderColor:'#202a38'},
      timeScale:{borderColor:'#202a38',timeVisible:true},
      crosshair:{vertLine:{color:'#60718b'},horzLine:{color:'#60718b'}}
    });
    const series = chart.addCandlestickSeries({upColor:'#35c99a',downColor:'#f06d78',borderUpColor:'#35c99a',borderDownColor:'#f06d78',wickUpColor:'#35c99a',wickDownColor:'#f06d78'});
    series.setData(candles); chart.timeScale().fitContent();
    const observer = new ResizeObserver(entries => chart.applyOptions({width:entries[0].contentRect.width}));
    observer.observe(chartHost.current);
    return () => { observer.disconnect(); chart.remove(); };
  }, [candles]);

  const change = ticker?.open24h ? (Number(ticker.last)/Number(ticker.open24h)-1)*100 : null;
  const rows = useMemo(() => PAIRS.map(id => markets.find(m => m.instId === id)).filter(Boolean), [markets]);

  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="#"><b>C</b> CADILLAC <span>/ FUTURES</span></a>
      <nav><a className="active" href="#markets">Markets</a><a href="#terminal">Terminal</a><a href="#risk">Risk overview</a></nav>
      <div className="top-actions"><span className="connection"><i/> {status}</span><button className="icon-btn" aria-label="Notifications"><Bell size={17}/></button><button className="connect" disabled><Wallet size={15}/> Connect account <LockKeyhole size={13}/></button></div>
    </header>

    <section className="hero">
      <div><div className="eyebrow"><i/> PERPETUALS MARKET TERMINAL</div><h1>Trade the market.<br/><em>Master the risk.</em></h1><p>Real-time derivatives intelligence, built for disciplined execution.</p></div>
      <div className="provider"><small>MARKET DATA PROVIDER</small><strong><b>O</b> OKX <label>PUBLIC API</label></strong><span>Read-only preview · No orders submitted</span></div>
    </section>

    <section className="stats">{rows.map(m=><div className="stat" key={m.instId}><small>{m.instId.replace('-USDT-SWAP',' / USDT')}</small><strong>{price(m.last)}</strong><span>Perpetual swap</span></div>)}</section>

    <section className="workspace" id="terminal">
      <div className="panel chart-panel">
        <div className="panel-head market-head">
          <div className="pair-select"><b>{pair.startsWith('BTC')?'₿':pair.startsWith('ETH')?'Ξ':pair.startsWith('SOL')?'◎':'X'}</b><div><select value={pair} onChange={e=>setPair(e.target.value)}>{PAIRS.map(p=><option key={p}>{p}</option>)}</select><small>USDT-margined perpetual</small></div><ChevronDown size={13}/></div>
          <div className="current-price"><strong>{price(ticker?.last)}</strong><span className={change>=0?'up':'down'}>{change==null?'—':`${change>=0?'+':''}${change.toFixed(2)}%`}</span></div>
          <div className="frames">{FRAMES.map(f=><button className={frame===f?'chosen':''} onClick={()=>setFrame(f)} key={f}>{f}</button>)}</div>
        </div>
        <div className="metrics"><Metric label="24H HIGH" value={price(ticker?.high24h)}/><Metric label="24H LOW" value={price(ticker?.low24h)}/><Metric label="24H VOLUME" value={compact(ticker?.volCcy24h)+' USDT'}/><Metric label="OPEN INTEREST" value="—"/></div>
        <div className="chart-area"><div ref={chartHost} className="chart-host"/>{!candles.length&&<div className="loading">Loading market candles…</div>}</div>
        <div className="chart-foot"><span><i/> OKX market feed</span><span><Clock3 size={12}/> {updated?updated.toLocaleTimeString():'Waiting for data'}</span><span>Informational data only</span></div>
      </div>

      <aside className="panel order-panel">
        <div className="panel-head"><div><strong>Order ticket</strong><small>Execution module</small></div><Settings2 size={17}/></div>
        <div className="notice"><ShieldCheck size={15}/> Trading is disabled in this preview</div>
        <div className="side-tabs"><button>Long</button><button>Short</button></div>
        <Field label="Order type" value="Limit order"/><Field label="Price (USDT)" value="—"/><Field label="Order size" value="—"/>
        <div className="leverage"><span>Leverage</span><b>—</b></div><div className="track"/>
        <div className="summary"><span>Available balance <b>Not connected</b></span><span>Est. liquidation price <b>—</b></span><span>Trading fee <b>—</b></span></div>
        <button className="disabled" disabled><LockKeyhole size={14}/> Connect exchange to trade</button>
        <p className="security"><ShieldCheck size={13}/> API keys and order execution are not enabled.</p>
      </aside>
    </section>

    <section className="panel markets" id="markets">
      <div className="panel-head"><div><strong>Perpetual markets</strong><small>Selected USDT-margined contracts</small></div><span className="search"><Search size={14}/> Live market data</span></div>
      <div className="table-wrap"><table><thead><tr><th>CONTRACT</th><th>LAST PRICE</th><th>24H CHANGE</th><th>24H HIGH</th><th>24H LOW</th><th>VOLUME (USDT)</th></tr></thead><tbody>
        {rows.map(m=>{const pct=m.open24h?(Number(m.last)/Number(m.open24h)-1)*100:null;return <tr key={m.instId} onClick={()=>setPair(m.instId)} className={m.instId===pair?'selected-row':''}><td><b>{m.instId.replace('-USDT-SWAP','/USDT')}</b><small>Perpetual</small></td><td>{price(m.last)}</td><td className={pct>=0?'up':'down'}>{pct==null?'—':`${pct>=0?'+':''}${pct.toFixed(2)}%`}</td><td>{price(m.high24h)}</td><td>{price(m.low24h)}</td><td>{compact(m.volCcy24h)}</td></tr>})}
      </tbody></table>{!rows.length&&<div className="loading-row">Waiting for OKX market data…</div>}</div>
    </section>

    <section className="bottom" id="risk"><div className="panel info"><Activity/><div><b>Risk overview</b><p>Margin ratio, liquidation distance and exposure monitoring will be available after secure account integration.</p></div><label>PLANNED</label></div><div className="panel info"><ShieldCheck/><div><b>Positions & orders</b><p>Track open positions, unrealized PnL, pending orders and execution history.</p></div><label>PLANNED</label></div></section>
    <footer><b>CADILLAC <span>/ FUTURES</span></b><span><i/> Public market data · OKX API · Read-only mode</span><span>Market data may be delayed. Trading involves substantial risk.</span></footer>
  </main>;
}
function Metric({label,value}){return <div className="metric"><small>{label}</small><b>{value}</b></div>}
function Field({label,value}){return <div className="field"><label>{label}</label><div>{value}<span>{label==='Order type'?<ChevronDown size={13}/>:label==='Price (USDT)'?'USDT':''}</span></div></div>}