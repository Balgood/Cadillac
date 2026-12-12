import React, { useEffect, useMemo, useState } from 'react';
import { usePrivy, useWallets } from '@privy-io/react-auth';
import { ArrowUpRight, ArrowRight, Sparkles, Search, Wallet, ChartNoAxesCombined, Compass, Repeat2, Gift, Command, Menu, X, ShieldCheck, Zap, CircleDot } from 'lucide-react';

const features = [
  { icon: Compass, title: 'Browse tokens', body: 'Explore recent and trending Clanker tokens on Base in Discover.', action: 'Open Discover', target: 'market' },
  { icon: ChartNoAxesCombined, title: 'Analyze tokens & wallets', body: 'Look up token details, wallet launches, and Base ETH balances.', action: 'Open Analyze', target: 'analyze' },
  { icon: Wallet, title: 'Connect with Privy', body: 'Sign in to view your Base wallet address and ETH balance in the dashboard.', action: 'Open dashboard', target: 'launch' }
];
const planned = [
  { icon: Sparkles, title: 'Deploy Token', body: 'Deploy tokens on Clanker directly from your agent wallet. Coming soon.', foot: 'ON CLANKER / COMING SOON' },
  { icon: Repeat2, title: 'Swap', body: 'Native swaps are coming soon. No transaction is sent from this preview.', foot: 'MOVE WITH INTENTION / COMING SOON' },
  { icon: Gift, title: 'Claim', body: 'A way to keep track of what you’ve earned is coming soon.', foot: 'MAKE IT YOURS / COMING SOON' },
  { icon: Command, title: 'Command', body: 'A command agent for onchain actions is planned, but cannot submit transactions today.', foot: 'COMING LATER / COMING SOON' }
];
function valueAt(obj, paths) {
  for (const path of paths) {
    const value = path.split('.').reduce((v, key) => v?.[key], obj);
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return null;
}
function money(value) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return '$' + (n < 0.0001 ? n.toFixed(8) : n < 1 ? n.toFixed(6) : n.toLocaleString('en-US', { maximumFractionDigits: 2 }));
}
function normalizeToken(t, i) {
  const name = valueAt(t, ['name','attributes.name','token.name','tokenName','metadata.name']) || 'Unknown token';
  const symbol = valueAt(t, ['symbol','attributes.symbol','token.symbol','tokenSymbol','metadata.symbol']) || name.slice(0, 5).toUpperCase();
  const price = valueAt(t, ['priceUsd','price_usd','price.usd','market.priceUsd','market.price','pool.priceUsd','pool.price_usd','pair.priceUsd','pair.price_usd','marketData.priceUsd','metadata.priceUsd']);
  const change = valueAt(t, ['priceChange24h','price_change_24h','change24h','market.priceChange24h','market.change24h','pair.priceChange24h','pair.price_change_24h','pair.price_change_percentage.h24','marketData.priceChange24h']);
  const volume = valueAt(t, ['volume24h','volume24hUsd','volume_24h','volume_usd.h24','market.volume24h','market.volume24hUsd','pair.volume24h','pair.volume_usd.h24','pair.volume_usd_24h','marketData.volume24hUsd']);
  const address = valueAt(t, ['contract_address','contractAddress','token_address','tokenAddress','address','attributes.contract_address','attributes.address','token.address']);
  const date = valueAt(t, ['created_at','deployed_at','deployedAt','createdAt','timestamp','deploymentTimestamp']);
  const image = valueAt(t, ['img_url','image_url','imageUrl','image','metadata.image']);
  const poolAddress = valueAt(t, ['pool_address','poolAddress','pool.address']);
  const parsedDate = date ? new Date(date).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : 'Base';
  return { name, ticker:'$' + String(symbol).replace(/^\$/, ''), symbol:String(symbol).slice(0,1).toUpperCase(), image, poolAddress, price:money(price), change:change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%', volume:volume === null ? '—' : money(volume), date:parsedDate, address, tone:['mint','silver','peach','violet','purple','blue'][i % 6] };
}
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

export default function App() {
  const { ready: privyReady, authenticated, user, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const connectedWallet = wallets?.[0];
  const walletAddress = connectedWallet?.address || user?.wallet?.address || '';
  const shortAddress = walletAddress ? walletAddress.slice(0, 6) + '…' + walletAddress.slice(-4) : '';
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState('Trending');
  const [query, setQuery] = useState('');
  const [command, setCommand] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketError, setMarketError] = useState('');
  const [analysisAddress, setAnalysisAddress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [selectedToken, setSelectedToken] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  useEffect(() => {
    try { const saved = JSON.parse(window.localStorage.getItem('cadillac-watchlist') || '[]'); if (Array.isArray(saved)) setWatchlist(saved); } catch { setWatchlist([]); }
    setWatchlistReady(true);
  }, []);
  useEffect(() => {
    if (watchlistReady) window.localStorage.setItem('cadillac-watchlist', JSON.stringify(watchlist));
  }, [watchlist, watchlistReady]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/tokens');
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
        if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
        if (active) {
          setTokens(rows.map(normalizeToken));
          setMarketError(rows.length ? '' : (payload.error || 'Clanker returned no Base tokens.'));
        }
      } catch (error) {
        if (active) setMarketError(error?.message || 'Live market data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const filtered = useMemo(() => { const matches = tokens.filter(t => (t.name + ' ' + t.ticker + ' ' + (t.address || '')).toLowerCase().includes(query.toLowerCase())); return tab === 'Watchlist' ? matches.filter(t => watchlist.includes(t.address || t.ticker)) : matches; }, [tokens, query, tab, watchlist]);
  const toggleWatchlist = (token) => { const key = token.address || token.ticker; setWatchlist(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); };
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => { e.preventDefault(); if (!command.trim()) return; notify('Agent command interface is coming soon. No transaction was sent.'); };
  const analyzeAddress = async (e) => {
    e.preventDefault();
    setAnalysis(null); setAnalysisError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(analysisAddress.trim())) { setAnalysisError('Enter a valid wallet or contract address.'); return; }
    setAnalysisLoading(true);
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: analysisAddress.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Address analysis failed.');
      setAnalysis(data);
    } catch (error) { setAnalysisError(error.message || 'Unable to analyze this address.'); }
    finally { setAnalysisLoading(false); }
  };

  return <main className="site-shell">
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clankdo home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a><a href="#market" onClick={() => setMenuOpen(false)}>Discover</a><a href="#roadmap" onClick={() => setMenuOpen(false)}>Roadmap</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? scrollTo('launch') : login()} disabled={!privyReady}>{authenticated ? 'Open Dashboard' : 'Connect Wallet'} <ArrowUpRight size={14}/></button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>
    <section className="hero section-wrap" id="home">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> YOUR ON-CHAIN AGENT WALLET ON BASE</div><h1>Type it.<br/><em>Your agent does it.</em></h1><p className="hero-lede">Your on-chain agent wallet on Base. Deploy, swap, and manage tokens with simple commands.</p><p className="hero-note">Command-powered actions are coming soon.</p><div className="hero-actions"><button className="primary-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={15}/></button><button className="secondary-button" onClick={() => scrollTo('market')}>Discover <ArrowRight size={14}/></button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Analyze <ArrowRight size={14}/></button></div><div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> BUILT ON BASE <i/> OPEN TO EVERYONE</div></div>
      <div className="agent-wrap" id="launch"><div className="agent-window"><div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKDO / COMMAND CENTER</span><Command size={13}/></div><div className="agent-greeting"><div className="agent-avatar">c.</div><div><strong>{authenticated ? 'Wallet connected' : 'Hey, I’m Clankdo.'}</strong><small>{authenticated ? shortAddress : 'Your on-chain agent wallet'}</small></div><span className="network-pill">ON BASE</span></div><div className="command-panel"><small>{authenticated ? 'YOUR BASE WALLET IS CONNECTED' : 'A LITTLE GLIMPSE OF WHAT’S NEXT'}</small><strong>{authenticated ? 'Your wallet is ready.' : 'What do you want to do today?'}</strong><div className="suggestions"><button onClick={() => setCommand('Deploy a token on Clanker')}>Deploy a token on Clanker</button><button onClick={() => setCommand('Swap on Base')}>Swap on Base</button></div></div><form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try a command..." aria-label="Agent command"/><button aria-label="Submit command"><ArrowUpRight size={15}/></button></form><div className="agent-foot"><span>{authenticated ? 'Wallet authentication active · Base' : 'Command features coming soon'}</span><Sparkles size={14}/></div><div className="window-network"><span/> BASE NETWORK</div></div><div className="agent-caption"><ShieldCheck size={14}/> Less noise. More onchain.</div></div>
    </section>
    <section className="tools-section section-wrap" id="tools"><div className="section-heading"><div><div className="eyebrow cyan">AVAILABLE NOW</div><h2>What you can do today.</h2><p>Explore the tools available now. No wallet is needed to browse or analyze.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} <ArrowRight size={14}/></button></article>)}</div></section>
    <section className="market-section section-wrap" id="market"><div className="market-head"><div><div className="eyebrow cyan">THE ONCHAIN PULSE</div><h2>Hot on Clanker <ArrowUpRight size={22}/></h2><p>A live look at what’s trending on Base.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') setShowAll(true);}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} <ArrowRight size={14}/></button></div></div><div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tokens..." aria-label="Search tokens"/></div><div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError ? marketError : 'LIVE DATA · CLANKER · BASE · REFRESHES EVERY 60 SECONDS'}</div><div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i} role="button" tabIndex={0} onClick={() => setSelectedToken(token)} onKeyDown={e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedToken(token); } }}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.image ? <img src={token.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><div className="token-card-actions"><button className={watchlist.includes(token.address || token.ticker) ? 'watch-button saved' : 'watch-button'} aria-label={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} title={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} onClick={e => { e.stopPropagation(); toggleWatchlist(token); }}><Sparkles size={13}/></button><span className="hot-pill"><Zap size={10}/> HOT</span></div></div><div className="token-stats"><div><small>Price</small><strong>{token.price}</strong></div><div className="align-right"><small>24h change</small><strong className={token.change.startsWith('+')?'positive':'negative'}>{token.change}</strong></div></div><div className="token-bottom"><span>Vol. {token.volume}</span><span>{token.date}</span></div></article>)}</div>{!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">{tab === 'Watchlist' ? 'Your watchlist is empty. Save tokens with the star control on any token card.' : 'No tokens match your search.'}</div>}<div className="market-disclaimer">TOKEN DATA PROVIDED BY CLANKER · BASE NETWORK · NOT AN INVESTMENT RECOMMENDATION</div></section>
    <section className="simple-section section-wrap" id="analyze"><div className="eyebrow cyan">BASE ADDRESS INTELLIGENCE</div><h2>Analyze a wallet or token.</h2><p className="section-intro">Look up any address on Base. Check native ETH balance and identify smart contracts or basic ERC-20 token details.</p><form className="analyzer-form" onSubmit={analyzeAddress}><input value={analysisAddress} onChange={e => setAnalysisAddress(e.target.value)} placeholder="Paste a Base wallet or contract address (0x…)" aria-label="Base wallet or contract address"/><button type="submit" disabled={analysisLoading}>{analysisLoading ? 'Analyzing…' : 'Analyze address'} <ArrowUpRight size={14}/></button></form>{analysisError && <p className="analyzer-error" role="alert">{analysisError}</p>}{analysis && <div className="analysis-result"><div className="analysis-result-head"><div><span className="result-label">ADDRESS TYPE</span><strong>{analysis.type === 'contract' ? 'Smart contract' : 'Wallet address'}</strong></div><span className="network-pill">BASE MAINNET</span></div><div className="analysis-address">{analysis.address}</div><div className="analysis-metrics"><div><small>ETH balance</small><strong>{Number(analysis.balanceEth).toFixed(6)} ETH</strong></div>{analysis.token && <><div><small>Token name</small><strong>{analysis.token.name || 'Not available'}</strong></div><div><small>Symbol</small><strong>{analysis.token.symbol || 'Not available'}</strong></div><div><small>Decimals</small><strong>{analysis.token.decimals ?? '—'}</strong></div><div><small>Total supply</small><strong>{analysis.token.totalSupply || 'Not available'}</strong></div></>}</div><a href={analysis.blockExplorer} target="_blank" rel="noreferrer">View on BaseScan <ArrowUpRight size={13}/></a></div>}<p className="analyzer-disclaimer">READ-ONLY LOOKUP · BASE MAINNET · NO TRANSACTIONS ARE SIGNED</p></section>
    <section className="roadmap-section section-wrap" id="roadmap"><div className="eyebrow cyan">THE ROADMAP</div><h2>Where we’re headed.</h2><p className="section-intro">A look at what works today and what we’re planning next. Plans may change.</p><div className="roadmap-grid"><article className="roadmap-card"><div className="roadmap-title"><h3>Now</h3><span className="status available">Available today</span></div><ul><li>Discover tokens on Base</li><li>Analyze token and wallet data</li><li>Browse without a wallet</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Next</h3><span className="status">Planned</span></div><ul><li>Standard Clanker token deployment</li><li>Wallet connection with Privy</li><li>Native swap experience</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Later</h3><span className="status">Planned</span></div><ul><li>Full command agent</li><li>On-chain transaction execution</li><li>Portfolio and claim tools</li></ul></article></div></section>
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="#home">BACK TO TOP ↑</a></footer>
    {selectedToken && <div className="token-modal-backdrop" onClick={() => setSelectedToken(null)}><section className="token-modal" role="dialog" aria-modal="true" aria-label={selectedToken.name + ' token details'} onClick={e => e.stopPropagation()}><button className="token-modal-close" onClick={() => setSelectedToken(null)} aria-label="Close token details"><X size={18}/></button><div className="eyebrow cyan">BASE TOKEN DETAILS</div><div className="token-modal-title"><div className={'token-avatar '+selectedToken.tone}>{selectedToken.image ? <img src={selectedToken.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : selectedToken.symbol}</div><div><h3>{selectedToken.name}</h3><span>{selectedToken.ticker}</span></div></div><div className="token-modal-stats"><div><small>Price</small><strong>{selectedToken.price}</strong></div><div><small>24h change</small><strong>{selectedToken.change}</strong></div><div><small>24h volume</small><strong>{selectedToken.volume}</strong></div></div><div className="token-modal-address"><small>CONTRACT ADDRESS</small><span>{selectedToken.address || 'Contract address not supplied by market feed'}</span></div>{selectedToken.address && <a className="token-modal-link" href={'https://basescan.org/token/'+selectedToken.address} target="_blank" rel="noreferrer">Open token on BaseScan <ArrowUpRight size={14}/></a>}<p>Market information is supplied by the Clanker token feed and may be delayed. Always verify contract addresses before interacting.</p></section></div>}
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}
 + String(symbol).replace(/^\$/, ''), symbol:String(symbol).slice(0,1).toUpperCase(), image, poolAddress, price:money(price), change:change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%', volume:volume === null ? '—' : money(volume), date:parsedDate, address, tone:['mint','silver','peach','violet','purple','blue'][i % 6] };
}
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

export default function App() {
  const { ready: privyReady, authenticated, user, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const connectedWallet = wallets?.[0];
  const walletAddress = connectedWallet?.address || user?.wallet?.address || '';
  const shortAddress = walletAddress ? walletAddress.slice(0, 6) + '…' + walletAddress.slice(-4) : '';
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState('Trending');
  const [query, setQuery] = useState('');
  const [command, setCommand] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketError, setMarketError] = useState('');
  const [analysisAddress, setAnalysisAddress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [selectedToken, setSelectedToken] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  useEffect(() => {
    try { const saved = JSON.parse(window.localStorage.getItem('cadillac-watchlist') || '[]'); if (Array.isArray(saved)) setWatchlist(saved); } catch { setWatchlist([]); }
    setWatchlistReady(true);
  }, []);
  useEffect(() => {
    if (watchlistReady) window.localStorage.setItem('cadillac-watchlist', JSON.stringify(watchlist));
  }, [watchlist, watchlistReady]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/tokens');
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
        if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
        if (active) {
          setTokens(rows.map(normalizeToken));
          setMarketError(rows.length ? '' : (payload.error || 'Clanker returned no Base tokens.'));
        }
      } catch (error) {
        if (active) setMarketError(error?.message || 'Live market data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const filtered = useMemo(() => { const matches = tokens.filter(t => (t.name + ' ' + t.ticker + ' ' + (t.address || '')).toLowerCase().includes(query.toLowerCase())); return tab === 'Watchlist' ? matches.filter(t => watchlist.includes(t.address || t.ticker)) : matches; }, [tokens, query, tab, watchlist]);
  const toggleWatchlist = (token) => { const key = token.address || token.ticker; setWatchlist(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); };
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => { e.preventDefault(); if (!command.trim()) return; notify('Agent command interface is coming soon. No transaction was sent.'); };
  const analyzeAddress = async (e) => {
    e.preventDefault();
    setAnalysis(null); setAnalysisError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(analysisAddress.trim())) { setAnalysisError('Enter a valid wallet or contract address.'); return; }
    setAnalysisLoading(true);
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: analysisAddress.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Address analysis failed.');
      setAnalysis(data);
    } catch (error) { setAnalysisError(error.message || 'Unable to analyze this address.'); }
    finally { setAnalysisLoading(false); }
  };

  return <main className="site-shell">
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clankdo home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a><a href="#market" onClick={() => setMenuOpen(false)}>Discover</a><a href="#roadmap" onClick={() => setMenuOpen(false)}>Roadmap</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? scrollTo('launch') : login()} disabled={!privyReady}>{authenticated ? 'Open Dashboard' : 'Connect Wallet'} <ArrowUpRight size={14}/></button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>
    <section className="hero section-wrap" id="home">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> YOUR ON-CHAIN AGENT WALLET ON BASE</div><h1>Type it.<br/><em>Your agent does it.</em></h1><p className="hero-lede">Your on-chain agent wallet on Base. Deploy, swap, and manage tokens with simple commands.</p><p className="hero-note">Command-powered actions are coming soon.</p><div className="hero-actions"><button className="primary-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={15}/></button><button className="secondary-button" onClick={() => scrollTo('market')}>Discover <ArrowRight size={14}/></button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Analyze <ArrowRight size={14}/></button></div><div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> BUILT ON BASE <i/> OPEN TO EVERYONE</div></div>
      <div className="agent-wrap" id="launch"><div className="agent-window"><div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKDO / COMMAND CENTER</span><Command size={13}/></div><div className="agent-greeting"><div className="agent-avatar">c.</div><div><strong>{authenticated ? 'Wallet connected' : 'Hey, I’m Clankdo.'}</strong><small>{authenticated ? shortAddress : 'Your on-chain agent wallet'}</small></div><span className="network-pill">ON BASE</span></div><div className="command-panel"><small>{authenticated ? 'YOUR BASE WALLET IS CONNECTED' : 'A LITTLE GLIMPSE OF WHAT’S NEXT'}</small><strong>{authenticated ? 'Your wallet is ready.' : 'What do you want to do today?'}</strong><div className="suggestions"><button onClick={() => setCommand('Deploy a token on Clanker')}>Deploy a token on Clanker</button><button onClick={() => setCommand('Swap on Base')}>Swap on Base</button></div></div><form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try a command..." aria-label="Agent command"/><button aria-label="Submit command"><ArrowUpRight size={15}/></button></form><div className="agent-foot"><span>{authenticated ? 'Wallet authentication active · Base' : 'Command features coming soon'}</span><Sparkles size={14}/></div><div className="window-network"><span/> BASE NETWORK</div></div><div className="agent-caption"><ShieldCheck size={14}/> Less noise. More onchain.</div></div>
    </section>
    <section className="tools-section section-wrap" id="tools"><div className="section-heading"><div><div className="eyebrow cyan">AVAILABLE NOW</div><h2>What you can do today.</h2><p>Explore the tools available now. No wallet is needed to browse or analyze.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} <ArrowRight size={14}/></button></article>)}</div></section>
    <section className="market-section section-wrap" id="market"><div className="market-head"><div><div className="eyebrow cyan">THE ONCHAIN PULSE</div><h2>Hot on Clanker <ArrowUpRight size={22}/></h2><p>A live look at what’s trending on Base.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') setShowAll(true);}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} <ArrowRight size={14}/></button></div></div><div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tokens..." aria-label="Search tokens"/></div><div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError ? marketError : 'LIVE DATA · CLANKER · BASE · REFRESHES EVERY 60 SECONDS'}</div><div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i} role="button" tabIndex={0} onClick={() => setSelectedToken(token)} onKeyDown={e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedToken(token); } }}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><div className="token-card-actions"><button className={watchlist.includes(token.address || token.ticker) ? 'watch-button saved' : 'watch-button'} aria-label={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} title={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} onClick={e => { e.stopPropagation(); toggleWatchlist(token); }}><Sparkles size={13}/></button><span className="hot-pill"><Zap size={10}/> HOT</span></div></div><div className="token-stats"><div><small>Price</small><strong>{token.price}</strong></div><div className="align-right"><small>24h change</small><strong className={token.change.startsWith('+')?'positive':'negative'}>{token.change}</strong></div></div><div className="token-bottom"><span>Vol. {token.volume}</span><span>{token.date}</span></div></article>)}</div>{!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">{tab === 'Watchlist' ? 'Your watchlist is empty. Save tokens with the star control on any token card.' : 'No tokens match your search.'}</div>}<div className="market-disclaimer">TOKEN DATA PROVIDED BY CLANKER · BASE NETWORK · NOT AN INVESTMENT RECOMMENDATION</div></section>
    <section className="simple-section section-wrap" id="analyze"><div className="eyebrow cyan">BASE ADDRESS INTELLIGENCE</div><h2>Analyze a wallet or token.</h2><p className="section-intro">Look up any address on Base. Check native ETH balance and identify smart contracts or basic ERC-20 token details.</p><form className="analyzer-form" onSubmit={analyzeAddress}><input value={analysisAddress} onChange={e => setAnalysisAddress(e.target.value)} placeholder="Paste a Base wallet or contract address (0x…)" aria-label="Base wallet or contract address"/><button type="submit" disabled={analysisLoading}>{analysisLoading ? 'Analyzing…' : 'Analyze address'} <ArrowUpRight size={14}/></button></form>{analysisError && <p className="analyzer-error" role="alert">{analysisError}</p>}{analysis && <div className="analysis-result"><div className="analysis-result-head"><div><span className="result-label">ADDRESS TYPE</span><strong>{analysis.type === 'contract' ? 'Smart contract' : 'Wallet address'}</strong></div><span className="network-pill">BASE MAINNET</span></div><div className="analysis-address">{analysis.address}</div><div className="analysis-metrics"><div><small>ETH balance</small><strong>{Number(analysis.balanceEth).toFixed(6)} ETH</strong></div>{analysis.token && <><div><small>Token name</small><strong>{analysis.token.name || 'Not available'}</strong></div><div><small>Symbol</small><strong>{analysis.token.symbol || 'Not available'}</strong></div><div><small>Decimals</small><strong>{analysis.token.decimals ?? '—'}</strong></div><div><small>Total supply</small><strong>{analysis.token.totalSupply || 'Not available'}</strong></div></>}</div><a href={analysis.blockExplorer} target="_blank" rel="noreferrer">View on BaseScan <ArrowUpRight size={13}/></a></div>}<p className="analyzer-disclaimer">READ-ONLY LOOKUP · BASE MAINNET · NO TRANSACTIONS ARE SIGNED</p></section>
    <section className="roadmap-section section-wrap" id="roadmap"><div className="eyebrow cyan">THE ROADMAP</div><h2>Where we’re headed.</h2><p className="section-intro">A look at what works today and what we’re planning next. Plans may change.</p><div className="roadmap-grid"><article className="roadmap-card"><div className="roadmap-title"><h3>Now</h3><span className="status available">Available today</span></div><ul><li>Discover tokens on Base</li><li>Analyze token and wallet data</li><li>Browse without a wallet</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Next</h3><span className="status">Planned</span></div><ul><li>Standard Clanker token deployment</li><li>Wallet connection with Privy</li><li>Native swap experience</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Later</h3><span className="status">Planned</span></div><ul><li>Full command agent</li><li>On-chain transaction execution</li><li>Portfolio and claim tools</li></ul></article></div></section>
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="#home">BACK TO TOP ↑</a></footer>
    {selectedToken && <div className="token-modal-backdrop" onClick={() => setSelectedToken(null)}><section className="token-modal" role="dialog" aria-modal="true" aria-label={selectedToken.name + ' token details'} onClick={e => e.stopPropagation()}><button className="token-modal-close" onClick={() => setSelectedToken(null)} aria-label="Close token details"><X size={18}/></button><div className="eyebrow cyan">BASE TOKEN DETAILS</div><div className="token-modal-title"><div className={'token-avatar '+selectedToken.tone}>{selectedToken.symbol}</div><div><h3>{selectedToken.name}</h3><span>{selectedToken.ticker}</span></div></div><div className="token-modal-stats"><div><small>Price</small><strong>{selectedToken.price}</strong></div><div><small>24h change</small><strong>{selectedToken.change}</strong></div><div><small>24h volume</small><strong>{selectedToken.volume}</strong></div></div><div className="token-modal-address"><small>CONTRACT ADDRESS</small><span>{selectedToken.address || 'Contract address not supplied by market feed'}</span></div>{selectedToken.address && <a className="token-modal-link" href={'https://basescan.org/token/'+selectedToken.address} target="_blank" rel="noreferrer">Open token on BaseScan <ArrowUpRight size={14}/></a>}<p>Market information is supplied by the Clanker token feed and may be delayed. Always verify contract addresses before interacting.</p></section></div>}
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}
