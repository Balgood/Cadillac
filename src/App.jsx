import React, { useEffect, useMemo, useState } from 'react';
import { usePrivy, useWallets } from '@privy-io/react-auth';
import { ArrowUpRight, ArrowRight, Sparkles, Search, Wallet, ChartNoAxesCombined, Compass, Repeat2, Gift, Command, Menu, X, ShieldCheck, Zap, CircleDot, Copy, ChevronRight } from 'lucide-react';

const features = [
  { icon: Compass, title: 'Browse tokens', body: 'Explore recent and trending Clanker tokens on Base in Discover.', action: 'Open Discover', target: 'market' },
  { icon: ChartNoAxesCombined, title: 'Analyze tokens & wallets', body: 'Look up token details, wallet launches, and Base ETH balances.', action: 'Open Analyze', target: 'analyze' },
  { icon: Wallet, title: 'Connect with Privy', body: 'Sign in to view your Base wallet address and ETH balance in the dashboard.', action: 'Open dashboard', target: 'launch' }
];
const planned = [
  { icon: Sparkles, title: 'Deploy Token', body: 'Deploy tokens on Clanker directly from your agent wallet. Coming soon.', foot: 'ON CLANKER / COMING SOON' },
  { icon: Repeat2, title: 'Swap', body: 'Native swaps are coming soon. For now, review swaps on Uniswap from the dashboard.', foot: 'MOVE WITH INTENTION / COMING SOON' },
  { icon: Wallet, title: 'Claim', body: 'A way to keep track of what you’ve earned is coming soon.', foot: 'MAKE IT YOURS / COMING SOON' },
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
  const name = valueAt(t, ['name','token.name','tokenName','metadata.name']) || 'Unknown token';
  const symbol = valueAt(t, ['symbol','token.symbol','tokenSymbol','metadata.symbol']) || name.slice(0, 5).toUpperCase();
  const price = valueAt(t, ['priceUsd','price.usd','market.priceUsd','market.price','pool.priceUsd','marketData.priceUsd']);
  const change = valueAt(t, ['priceChange24h','change24h','market.priceChange24h','market.change24h','marketData.priceChange24h']);
  const volume = valueAt(t, ['volume24h','volume24hUsd','market.volume24h','market.volume24hUsd','marketData.volume24hUsd']);
  const address = valueAt(t, ['tokenAddress','address','token.address']);
  const date = valueAt(t, ['deployedAt','createdAt','timestamp','deploymentTimestamp']);
  const parsedDate = date ? new Date(date).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : 'Base';
  return { name:name, ticker:'$' + String(symbol).replace(/^\$/, ''), symbol:String(symbol).slice(0,1).toUpperCase(), price:money(price), change:change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%', volume:volume === null ? '—' : money(volume), date:parsedDate, address:address, hot:true, tone:['mint','silver','peach','violet','purple','blue'][i % 6] };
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
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/tokens');
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data || payload.results || [];
        if (!Array.isArray(rows)) throw new Error('Unexpected token data format');
        if (active) { setTokens(rows.map(normalizeToken)); setMarketError(rows.length ? '' : 'No Base tokens were returned.'); }
      } catch (error) {
        if (active) setMarketError('Live market data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const filtered = useMemo(() => tokens.filter(t => (t.name + ' ' + t.ticker).toLowerCase().includes(query.toLowerCase())), [tokens, query]);
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => { e.preventDefault(); if (!command.trim()) return; notify('Agent command interface is coming soon. No transaction was sent.'); };

  return <main className="site-shell">
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clankdo home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a>
        <a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
        <a href="#roadmap" onClick={() => setMenuOpen(false)}>Roadmap</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? scrollTo("launch") : login()} disabled={!privyReady}>{authenticated ? "Open Dashboard" : "Connect Wallet"} <ArrowUpRight size={14}/></button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>

    <section className="hero section-wrap" id="home">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-dot"/> YOUR ON-CHAIN AGENT WALLET ON BASE</div>
        <h1>Type it.<br/><em>Your agent does it.</em></h1>
        <p className="hero-lede">Your on-chain agent wallet on Base. Deploy, swap, and manage tokens with simple commands.</p>
        <p className="hero-note">Command-powered actions are coming soon.</p>
        <div className="hero-actions"><button className="primary-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={15}/></button><button className="secondary-button" onClick={() => scrollTo('market')}>Discover <ArrowRight size={14}/></button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Analyze <ArrowRight size={14}/></button></div>
        <div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> BUILT ON BASE <i/> OPEN TO EVERYONE</div>
      </div>
      <div className="agent-wrap" id="launch">
        <div className="agent-window">
          <div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKDO / COMMAND CENTER</span><Command size={13}/></div>
          <div className="agent-greeting"><div className="agent-avatar">c.</div><div><strong>{authenticated ? "Wallet connected" : "Hey, I’m Clankdo."}</strong><small>{authenticated ? shortAddress : "Your on-chain agent wallet"}</small></div><span className="network-pill">ON BASE</span></div>
          <div className="command-panel"><small>{authenticated ? "YOUR BASE WALLET IS CONNECTED" : "A LITTLE GLIMPSE OF WHAT’S NEXT"}</small><strong>{authenticated ? "Your wallet is ready." : "What do you want to do today?"}</strong><div className="suggestions"><button onClick={() => setCommand('Deploy a token on Clanker')}>Deploy a token on Clanker</button><button onClick={() => setCommand('Swap on Base')}>Swap on Base</button></div></div>
          <form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try a command..." aria-label="Agent command"/><button aria-label="Submit command"><ArrowUpRight size={15}/></button></form>
          <div className="agent-foot"><span>{authenticated ? "Wallet authentication active · Base" : "Command features coming soon"}</span><Sparkles size={14}/></div>
          <div className="window-network"><span/> BASE NETWORK</div>
        </div>
        <div className="agent-caption"><ShieldCheck size={14}/> Less noise. More onchain.</div>
      </div>
    </section>

    <section className="tools-section section-wrap" id="tools">
      <div className="section-heading"><div><div className="eyebrow cyan">AVAILABLE NOW</div><h2>What you can do today.</h2><p>Explore the tools available now. No wallet is needed to browse or analyze.</p></div></div>
      <div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} <ArrowRight size={14}/></button></article>)}</div>
    </section>

    <section className="market-section section-wrap" id="market">
      <div className="market-head"><div><div className="eyebrow cyan">THE ONCHAIN PULSE</div><h2>Hot on Clanker <ArrowUpRight size={22}/></h2><p>A live look at what’s trending on Base.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') notify('Connect a wallet to create your watchlist.');}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} <ArrowRight size={14}/></button></div></div>
      <div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tokens..." aria-label="Search tokens"/></div>
      <div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError ? marketError : 'LIVE DATA · CLANKER · BASE · REFRESHES EVERY 60 SECONDS'}</div>
      <div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><span className="hot-pill"><Zap size={10}/> HOT</span></div><div className="token-stats"><div><small>Price</small><strong>{token.price}</strong></div><div className="align-right"><small>24h change</small><strong className={token.change.startsWith('+')?'positive':'negative'}>{token.change}</strong></div></div><div className="token-bottom"><span>Vol. {token.volume}</span><span>{token.date}</span></div></article>)}</div>
      {!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">No tokens match your search.</div>}
      <div className="market-disclaimer">TOKEN DATA PROVIDED BY CLANKER · BASE NETWORK · NOT AN INVESTMENT RECOMMENDATION</div>
    </section>

    <section className="simple-section section-wrap" id="analyze"><div className="eyebrow cyan">A SIMPLER WAY ONCHAIN</div><h2>Big ideas, fewer steps.</h2><p className="section-intro">A little help for wherever your curiosity takes you. More capabilities are on their way.</p><div className="idea-grid">{planned.map(({icon:Icon,title,body,foot})=><article className="idea-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><small>{foot}</small></article>)}</div></section>

    <section className="roadmap-section section-wrap" id="roadmap"><div className="eyebrow cyan">THE ROADMAP</div><h2>Where we’re headed.</h2><p className="section-intro">A look at what works today and what we’re planning next. Plans may change.</p><div className="roadmap-grid"><article className="roadmap-card"><div className="roadmap-title"><h3>Now</h3><span className="status available">Available today</span></div><ul><li>Discover tokens on Base</li><li>Analyze token and wallet data</li><li>Browse without a wallet</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Next</h3><span className="status">Planned</span></div><ul><li>Standard Clanker token deployment</li><li>Wallet connection with Privy</li><li>Native swap experience</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Later</h3><span className="status">Planned</span></div><ul><li>Full command agent</li><li>On-chain transaction execution</li><li>Portfolio and claim tools</li></ul></article></div></section>
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="#home">BACK TO TOP ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
} + (n < 0.0001 ? n.toFixed(8) : n < 1 ? n.toFixed(6) : n.toLocaleString('en-US', { maximumFractionDigits: 2 }));
}
function normalizeToken(t, i) {
  const name = valueAt(t, ['name','token.name','tokenName','metadata.name']) || 'Unknown token';
  const symbol = valueAt(t, ['symbol','token.symbol','tokenSymbol','metadata.symbol']) || name.slice(0, 5).toUpperCase();
  const price = valueAt(t, ['priceUsd','price.usd','market.priceUsd','market.price','pool.priceUsd','marketData.priceUsd']);
  const change = valueAt(t, ['priceChange24h','change24h','market.priceChange24h','market.change24h','marketData.priceChange24h']);
  const volume = valueAt(t, ['volume24h','volume24hUsd','market.volume24h','market.volume24hUsd','marketData.volume24hUsd']);
  const address = valueAt(t, ['tokenAddress','address','token.address']);
  const date = valueAt(t, ['deployedAt','createdAt','timestamp','deploymentTimestamp']);
  const parsedDate = date ? new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : 'Base';
  return { name, ticker: '

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState('Trending');
  const [query, setQuery] = useState('');
  const [command, setCommand] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const filtered = useMemo(() => tokens.filter(t => (t.name + ' ' + t.ticker).toLowerCase().includes(query.toLowerCase())), [query]);
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => { e.preventDefault(); if (!command.trim()) return; notify('Agent command interface is coming soon. No transaction was sent.'); };

  return <main className="site-shell">
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clankdo home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a>
        <a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
        <a href="#roadmap" onClick={() => setMenuOpen(false)}>Roadmap</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => notify('Wallet connection will be available when Privy is configured.')} aria-label="Account"><Wallet size={17}/></button><button className="launch-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={14}/></button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>

    <section className="hero section-wrap" id="home">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-dot"/> YOUR ON-CHAIN AGENT WALLET ON BASE</div>
        <h1>Type it.<br/><em>Your agent does it.</em></h1>
        <p className="hero-lede">Your on-chain agent wallet on Base. Deploy, swap, and manage tokens with simple commands.</p>
        <p className="hero-note">Command-powered actions are coming soon.</p>
        <div className="hero-actions"><button className="primary-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={15}/></button><button className="secondary-button" onClick={() => scrollTo('market')}>Discover <ArrowRight size={14}/></button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Analyze <ArrowRight size={14}/></button></div>
        <div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> BUILT ON BASE <i/> OPEN TO EVERYONE</div>
      </div>
      <div className="agent-wrap" id="launch">
        <div className="agent-window">
          <div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKDO / COMMAND CENTER</span><Command size={13}/></div>
          <div className="agent-greeting"><div className="agent-avatar">c.</div><div><strong>Hey, I’m Clankdo.</strong><small>Your on-chain agent wallet</small></div><span className="network-pill">ON BASE</span></div>
          <div className="command-panel"><small>A LITTLE GLIMPSE OF WHAT’S NEXT</small><strong>What do you want to do today?</strong><div className="suggestions"><button onClick={() => setCommand('Deploy a token on Clanker')}>Deploy a token on Clanker</button><button onClick={() => setCommand('Swap on Base')}>Swap on Base</button></div></div>
          <form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try a command..." aria-label="Agent command"/><button aria-label="Submit command"><ArrowUpRight size={15}/></button></form>
          <div className="agent-foot"><span>Command features coming soon</span><Sparkles size={14}/></div>
          <div className="window-network"><span/> BASE NETWORK</div>
        </div>
        <div className="agent-caption"><ShieldCheck size={14}/> Less noise. More onchain.</div>
      </div>
    </section>

    <section className="tools-section section-wrap" id="tools">
      <div className="section-heading"><div><div className="eyebrow cyan">AVAILABLE NOW</div><h2>What you can do today.</h2><p>Explore the tools available now. No wallet is needed to browse or analyze.</p></div></div>
      <div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} <ArrowRight size={14}/></button></article>)}</div>
    </section>

    <section className="market-section section-wrap" id="market">
      <div className="market-head"><div><div className="eyebrow cyan">THE ONCHAIN PULSE</div><h2>Hot on Clanker <ArrowUpRight size={22}/></h2><p>A live look at what’s trending on Base.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') notify('Connect a wallet to create your watchlist.');}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} <ArrowRight size={14}/></button></div></div>
      <div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tokens..." aria-label="Search tokens"/></div>
      <div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map(token => <article className="token-card" key={token.ticker}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><span className="hot-pill"><Zap size={10}/> HOT</span></div><div className="token-stats"><div><small>Price</small><strong>{token.price}</strong></div><div className="align-right"><small>24h change</small><strong className={token.change.startsWith('+')?'positive':'negative'}>{token.change}</strong></div></div><div className="token-bottom"><span>Vol. {token.volume}</span><span>{token.date}</span></div></article>)}</div>
      <div className="market-disclaimer">MARKET CARD LAYOUT PREVIEW · CONNECT A CLANKER DATA SOURCE FOR LIVE TOKEN METRICS</div>
    </section>

    <section className="simple-section section-wrap" id="analyze"><div className="eyebrow cyan">A SIMPLER WAY ONCHAIN</div><h2>Big ideas, fewer steps.</h2><p className="section-intro">A little help for wherever your curiosity takes you. More capabilities are on their way.</p><div className="idea-grid">{planned.map(({icon:Icon,title,body,foot})=><article className="idea-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><small>{foot}</small></article>)}</div></section>

    <section className="roadmap-section section-wrap" id="roadmap"><div className="eyebrow cyan">THE ROADMAP</div><h2>Where we’re headed.</h2><p className="section-intro">A look at what works today and what we’re planning next. Plans may change.</p><div className="roadmap-grid"><article className="roadmap-card"><div className="roadmap-title"><h3>Now</h3><span className="status available">Available today</span></div><ul><li>Discover tokens on Base</li><li>Analyze token and wallet data</li><li>Browse without a wallet</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Next</h3><span className="status">Planned</span></div><ul><li>Standard Clanker token deployment</li><li>Wallet connection with Privy</li><li>Native swap experience</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Later</h3><span className="status">Planned</span></div><ul><li>Full command agent</li><li>On-chain transaction execution</li><li>Portfolio and claim tools</li></ul></article></div></section>
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="#home">BACK TO TOP ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
} + String(symbol).replace(/^\$/,''), symbol: String(symbol).slice(0,1).toUpperCase(), price: money(price), change: change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%', volume: volume === null ? '—' : money(volume), date: parsedDate, address, hot: true, tone: ['mint','silver','peach','violet','purple','blue'][i % 6] };
}
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState('Trending');
  const [query, setQuery] = useState('');
  const [command, setCommand] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const filtered = useMemo(() => tokens.filter(t => (t.name + ' ' + t.ticker).toLowerCase().includes(query.toLowerCase())), [query]);
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => { e.preventDefault(); if (!command.trim()) return; notify('Agent command interface is coming soon. No transaction was sent.'); };

  return <main className="site-shell">
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clankdo home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a>
        <a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
        <a href="#roadmap" onClick={() => setMenuOpen(false)}>Roadmap</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => notify('Wallet connection will be available when Privy is configured.')} aria-label="Account"><Wallet size={17}/></button><button className="launch-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={14}/></button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>

    <section className="hero section-wrap" id="home">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-dot"/> YOUR ON-CHAIN AGENT WALLET ON BASE</div>
        <h1>Type it.<br/><em>Your agent does it.</em></h1>
        <p className="hero-lede">Your on-chain agent wallet on Base. Deploy, swap, and manage tokens with simple commands.</p>
        <p className="hero-note">Command-powered actions are coming soon.</p>
        <div className="hero-actions"><button className="primary-button" onClick={() => scrollTo('launch')}>Launch App <ArrowUpRight size={15}/></button><button className="secondary-button" onClick={() => scrollTo('market')}>Discover <ArrowRight size={14}/></button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Analyze <ArrowRight size={14}/></button></div>
        <div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> BUILT ON BASE <i/> OPEN TO EVERYONE</div>
      </div>
      <div className="agent-wrap" id="launch">
        <div className="agent-window">
          <div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKDO / COMMAND CENTER</span><Command size={13}/></div>
          <div className="agent-greeting"><div className="agent-avatar">c.</div><div><strong>Hey, I’m Clankdo.</strong><small>Your on-chain agent wallet</small></div><span className="network-pill">ON BASE</span></div>
          <div className="command-panel"><small>A LITTLE GLIMPSE OF WHAT’S NEXT</small><strong>What do you want to do today?</strong><div className="suggestions"><button onClick={() => setCommand('Deploy a token on Clanker')}>Deploy a token on Clanker</button><button onClick={() => setCommand('Swap on Base')}>Swap on Base</button></div></div>
          <form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try a command..." aria-label="Agent command"/><button aria-label="Submit command"><ArrowUpRight size={15}/></button></form>
          <div className="agent-foot"><span>Command features coming soon</span><Sparkles size={14}/></div>
          <div className="window-network"><span/> BASE NETWORK</div>
        </div>
        <div className="agent-caption"><ShieldCheck size={14}/> Less noise. More onchain.</div>
      </div>
    </section>

    <section className="tools-section section-wrap" id="tools">
      <div className="section-heading"><div><div className="eyebrow cyan">AVAILABLE NOW</div><h2>What you can do today.</h2><p>Explore the tools available now. No wallet is needed to browse or analyze.</p></div></div>
      <div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} <ArrowRight size={14}/></button></article>)}</div>
    </section>

    <section className="market-section section-wrap" id="market">
      <div className="market-head"><div><div className="eyebrow cyan">THE ONCHAIN PULSE</div><h2>Hot on Clanker <ArrowUpRight size={22}/></h2><p>A live look at what’s trending on Base.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') notify('Connect a wallet to create your watchlist.');}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} <ArrowRight size={14}/></button></div></div>
      <div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tokens..." aria-label="Search tokens"/></div>
      <div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map(token => <article className="token-card" key={token.ticker}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><span className="hot-pill"><Zap size={10}/> HOT</span></div><div className="token-stats"><div><small>Price</small><strong>{token.price}</strong></div><div className="align-right"><small>24h change</small><strong className={token.change.startsWith('+')?'positive':'negative'}>{token.change}</strong></div></div><div className="token-bottom"><span>Vol. {token.volume}</span><span>{token.date}</span></div></article>)}</div>
      <div className="market-disclaimer">MARKET CARD LAYOUT PREVIEW · CONNECT A CLANKER DATA SOURCE FOR LIVE TOKEN METRICS</div>
    </section>

    <section className="simple-section section-wrap" id="analyze"><div className="eyebrow cyan">A SIMPLER WAY ONCHAIN</div><h2>Big ideas, fewer steps.</h2><p className="section-intro">A little help for wherever your curiosity takes you. More capabilities are on their way.</p><div className="idea-grid">{planned.map(({icon:Icon,title,body,foot})=><article className="idea-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><small>{foot}</small></article>)}</div></section>

    <section className="roadmap-section section-wrap" id="roadmap"><div className="eyebrow cyan">THE ROADMAP</div><h2>Where we’re headed.</h2><p className="section-intro">A look at what works today and what we’re planning next. Plans may change.</p><div className="roadmap-grid"><article className="roadmap-card"><div className="roadmap-title"><h3>Now</h3><span className="status available">Available today</span></div><ul><li>Discover tokens on Base</li><li>Analyze token and wallet data</li><li>Browse without a wallet</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Next</h3><span className="status">Planned</span></div><ul><li>Standard Clanker token deployment</li><li>Wallet connection with Privy</li><li>Native swap experience</li></ul></article><article className="roadmap-card"><div className="roadmap-title"><h3>Later</h3><span className="status">Planned</span></div><ul><li>Full command agent</li><li>On-chain transaction execution</li><li>Portfolio and claim tools</li></ul></article></div></section>
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face">c.</span><span>clankdo<span className="brand-period">.</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="#home">BACK TO TOP ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}