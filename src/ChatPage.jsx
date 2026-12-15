import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, Bot, Sparkles, RotateCcw } from 'lucide-react';

const starter = [
  { role: 'assistant', content: "Hey, welcome to Clanktune AI. Ask me about music communities, tokens, onchain activity, or anything else you're curious about." }
];
const suggestions = ['How do music tokens work on Base?', 'Help me research a token', 'Give me ideas for a music community'];

export default function ChatPage() {
  const [messages, setMessages] = useState(starter);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [provider, setProvider] = useState('');
  const endRef = useRef(null);
  const send = async (value = input) => {
    const text = value.trim();
    if (!text || busy) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next); setInput(''); setBusy(true); setError('');
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next.slice(-24) }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'The AI could not respond. Please try again.');
      setMessages(current => [...current, { role: 'assistant', content: payload.text }]);
      setProvider(payload.provider || '');
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
    } catch (err) { setError(err.message || 'Connection failed.'); }
    finally { setBusy(false); }
  };
  return <main className="site-shell ai-chat-page">
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links"><a href="/">Home</a><a href="/command">Launch Studio</a><a href="/#market">Discover</a><a href="/launched">Launched Tokens</a></nav>
      <a className="launch-button" href="/">Back to app</a>
    </header>
    <section className="ai-chat-wrap">
      <div className="ai-chat-heading"><span className="eyebrow"><span className="eyebrow-dot"/> CLANKTUNE INTELLIGENCE</span><h1>Your AI.<br/><em>Beyond the beat.</em></h1><p>One chat, multiple AI engines. Ask, explore, and create.</p></div>
      <div className="ai-chat-panel">
        <div className="ai-chat-top"><div className="ai-chat-avatar"><Bot size={19}/></div><div><strong>Clanktune AI</strong><small><i/> Multi-provider assistant</small></div><span className="ai-chat-model">{provider ? provider.toUpperCase() : 'AUTO ROUTING'}</span><button type="button" className="ai-chat-reset" title="New conversation" onClick={() => { setMessages(starter); setError(''); setProvider(''); }}><RotateCcw size={15}/></button></div>
        <div className="ai-chat-messages">{messages.map((message, i) => <article className={'ai-chat-message '+message.role} key={i}><span className="ai-message-label">{message.role === 'assistant' ? 'CLANKTUNE AI' : 'YOU'}</span><p>{message.content}</p></article>)}{busy && <article className="ai-chat-message assistant"><span className="ai-message-label">CLANKTUNE AI</span><p className="ai-thinking"><i/><i/><i/> Thinking…</p></article>}<div ref={endRef}/></div>
        {error && <div className="ai-chat-error">{error}</div>}
        {messages.length === 1 && <div className="ai-chat-suggestions">{suggestions.map(item => <button type="button" key={item} onClick={() => send(item)}>{item}</button>)}</div>}
        <form className="ai-chat-composer" onSubmit={event => { event.preventDefault(); send(); }}><textarea value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } }} placeholder="Ask Clanktune AI anything…" rows={1} maxLength={12000}/><button type="submit" disabled={busy || !input.trim()} aria-label="Send message"><ArrowUp size={18}/></button></form>
        <div className="ai-chat-foot"><span><Sparkles size={12}/> AI responses may be inaccurate. Verify important information.</span><span>POWERED BY MULTIPLE AI MODELS</span></div>
      </div>
    </section>
    <footer className="footer section-wrap"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a href="https://x.com/ClankTune" target="_blank" rel="noreferrer">FOLLOW ON X</a></footer>
  </main>;
}
