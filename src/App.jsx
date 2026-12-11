import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ArrowRight, Sparkles, Search, Wallet, ChartNoAxesCombined, Compass, Repeat2, Gift, Command, Menu, X, ShieldCheck, Zap, CircleDot, Copy, ChevronRight } from 'lucide-react';

const tokens = [
  { name: 'noice', ticker: '$NOICE', symbol: 'N', price: '$0.00000559', change: '-1.58%', volume: '$316.08K', date: 'May 21, 2025', hot: true, tone: 'mint' },
  { name: 'DebtReliefBot', ticker: '$DRB', symbol: 'D', price: '$0.0000709', change: '-6.12%', volume: '$59.36K', date: 'Mar 7, 2025', hot: true, tone: 'silver' },
  { name: 'BankrCoin', ticker: '$BNKR', symbol: 'B', price: '$0.000163', change: '-3.75%', volume: '$48.61K', date: 'Dec 3, 2024', hot: true, tone: 'peach' },
  { name: 'ClawBank', ticker: '$CLAWBANK', symbol: 'C', price: '$0.00000459', change: '-4.63%', volume: '$3.73K', date: 'Feb 9, 2026', hot: true, tone: 'violet' },
  { name: 'Tortoise', ticker: '$TORTOISE', symbol: 'T', price: '$0.00000314', change: '+38.97%', volume: '$29.66K', date: 'Dec 9, 2026', hot: true, tone: 'purple' },
  { name: 'clawd.atg.eth', ticker: '$CLAWD', symbol: 'C', price: '$0.00000274', change: '+6.38%', volume: '$2.76K', date: 'Jan 26, 2026', hot: true, tone: 'blue' }
];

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