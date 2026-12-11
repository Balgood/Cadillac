import React from 'react';
import { ArrowUpRight, Copy } from 'lucide-react';
import './manifesto.css';

function Sculpture() {
  return <svg className="editorial-sculpture" viewBox="0 0 420 520" role="img" aria-label="Monochrome classical sculptural bust">
    <defs>
      <linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0dfd9"/><stop offset=".48" stopColor="#999993"/><stop offset="1" stopColor="#4d4d49"/></linearGradient>
      <linearGradient id="cloth" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d5d4ce"/><stop offset="1" stopColor="#777772"/></linearGradient>
    </defs>
    <ellipse cx="210" cy="492" rx="115" ry="13" fill="#11110f" opacity=".45"/>
    <path d="M94 457 Q72 425 91 393 Q116 363 151 355 L267 355 Q311 372 332 411 L350 461 Q280 486 210 484 Q139 484 94 457Z" fill="url(#cloth)" stroke="#aaa9a2" strokeWidth="3"/>
    <path d="M101 409 Q158 449 319 405 M91 430 Q173 476 337 430 M122 385 Q205 426 300 384" fill="none" stroke="#f0efe9" strokeWidth="5" opacity=".5"/>
    <path d="M153 358 L151 324 Q122 293 126 224 Q127 135 210 112 Q292 133 294 224 Q298 294 269 324 L267 358 Q211 386 153 358Z" fill="url(#stone)" stroke="#d2d1ca" strokeWidth="3"/>
    <path d="M135 209 Q95 182 99 119 Q133 131 157 168 M285 209 Q325 182 321 119 Q287 131 263 168" fill="url(#stone)" stroke="#c7c6bf" strokeWidth="4"/>
    <path d="M143 215 Q164 195 190 214 M230 214 Q257 194 278 215" fill="none" stroke="#44443f" strokeWidth="8" strokeLinecap="round"/>
    <ellipse cx="169" cy="225" rx="13" ry="8" fill="#34342f"/><ellipse cx="251" cy="225" rx="13" ry="8" fill="#34342f"/>
    <circle cx="171" cy="224" r="3" fill="#e9e8e2"/><circle cx="249" cy="224" r="3" fill="#e9e8e2"/>
    <path d="M210 226 Q194 270 202 279 Q210 287 221 278" fill="none" stroke="#55554f" strokeWidth="8" strokeLinecap="round"/>
    <path d="M178 300 Q210 320 243 300 Q234 343 210 342 Q185 338 178 300Z" fill="#55554f" opacity=".8"/>
    <path d="M163 316 Q210 350 258 316 M152 339 Q210 375 271 339" fill="none" stroke="#e4e3dc" strokeWidth="5" opacity=".55"/>
    <path d="M142 174 Q151 145 181 143 M238 143 Q270 146 279 174 M131 260 Q145 300 169 314 M289 260 Q275 300 251 314" fill="none" stroke="#f1f0e9" strokeWidth="7" opacity=".35"/>
    <path d="M140 360 Q210 389 280 360 L298 385 Q210 426 121 385Z" fill="#777771" opacity=".75"/>
    <path d="M154 464 L266 464 L280 488 L140 488Z" fill="#777772" stroke="#aaa9a2" strokeWidth="2"/>
  </svg>;
}

function Connector({ className = '' }) {
  return <svg className={`editorial-connector ${className}`} viewBox="0 0 300 170" preserveAspectRatio="none" aria-hidden="true">
    <path d="M5 8 L35 150 L160 150 L294 5" fill="none" stroke="#77766f" strokeWidth="1" strokeDasharray="2 5"/>
    <ellipse cx="160" cy="150" rx="3" ry="9" fill="#f1f0e9"/>
  </svg>;
}

const notes = [
  { className: 'note-market', title: 'Market poise', text: 'When candles turn red and timelines lose their minds, discipline remains the first position. Calm eyes. Steady hands.' },
  { className: 'note-conviction', title: 'Quiet conviction', text: 'The market cannot be controlled. The response can. Through every dip, every wick, and every wave of panic, composure stays intact.' },
  { className: 'note-patience', title: 'Patient precision', text: 'Have plans and goals. Let the setup come to you. Nothing worth keeping is built by chasing every move.' },
  { className: 'note-vision', title: 'Timeless vision', text: 'See beyond the market candle. Through the noise, the process remains. A little wisdom. A lot of patience. Always measured.' }
];

export default function ManifestoPage() {
  return <main className="manifesto-page">
    <header className="manifesto-nav">
      <a className="manifesto-brand" href="/">Cadillac.</a>
      <nav><a href="/">Terminal</a><a href="#principles">Markets</a><a href="#principles">Principles</a></nav>
      <a className="manifesto-clanker" href="/">Enter terminal <ArrowUpRight size={12}/></a>
    </header>

    <section className="editorial-hero">
      <h1 className="editorial-word editorial-word-top">Cadillac</h1>
      <article className="editorial-note note-market"><h2>{notes[0].title}</h2><p>{notes[0].text}</p></article>
      <article className="editorial-note note-conviction"><h2>{notes[1].title}</h2><p>{notes[1].text}</p></article>
      <Connector className="connector-one"/>
      <Connector className="connector-two"/>
      <div className="editorial-center"><Sculpture/></div>
      <article className="editorial-note note-patience"><h2>{notes[2].title}</h2><p>{notes[2].text}</p></article>
      <article className="editorial-note note-vision"><h2>{notes[3].title}</h2><p>{notes[3].text}</p></article>
      <h2 className="editorial-word editorial-word-bottom">Markets</h2>
      <div className="editorial-ca"><span>CADILLAC / MARKET DISCIPLINE</span><button onClick={() => navigator.clipboard?.writeText('CADILLAC')} aria-label="Copy Cadillac"><Copy size={12}/> Copy</button></div>
    </section>

    <section className="editorial-principles" id="principles">
      <span>THE CADILLAC FRAMEWORK</span>
      <p>Clarity in volatility. Composure in every decision.</p>
      <a href="/">Explore the trading terminal <ArrowUpRight size={13}/></a>
    </section>
    <footer className="manifesto-footer"><a href="/">CADILLAC.</a><span>INDEPENDENT MARKET INTELLIGENCE</span><span>© 2026</span></footer>
  </main>;
}
