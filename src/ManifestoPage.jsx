import React from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import './manifesto.css';

const principles = [
  { number: '01', title: 'Quiet conviction', text: 'The market does not reward noise. Observe the structure, wait for clarity, and act only when the conditions are right.', side: 'left' },
  { number: '02', title: 'Risk before reward', text: 'Every position begins with a defined risk. Protecting capital is not hesitation; it is the foundation of consistency.', side: 'right' },
  { number: '03', title: 'Patience is an edge', text: 'Not every movement is an opportunity. Discipline means knowing when to participate — and when to remain still.', side: 'left' },
  { number: '04', title: 'Precision over impulse', text: 'A repeatable process outlasts a moment of excitement. Measure, review, refine, and return to the plan.', side: 'right' }
];

function Principle({ item }) {
  return <article className={`manifesto-principle principle-${item.side}`}>
    <span className="principle-number">{item.number} / PRINCIPLE</span>
    <h2>{item.title}</h2>
    <p>{item.text}</p>
    <span className="principle-marker" aria-hidden="true" />
  </article>;
}

export default function ManifestoPage() {
  return <main className="manifesto-page">
    <header className="manifesto-nav">
      <a className="manifesto-brand" href="/"><span className="manifesto-brand-mark">C</span><span>CADILLAC<small>THE DISCIPLINE OF MARKETS</small></span></a>
      <nav><a href="/">Terminal</a><a href="#principles">Principles</a><a href="#closing">Perspective</a></nav>
      <a className="manifesto-enter" href="/">ENTER TERMINAL <ArrowUpRight size={13}/></a>
    </header>

    <section className="manifesto-hero">
      <div className="manifesto-eyebrow"><span/> A STUDY IN MARKET DISCIPLINE <i>EST. 2026</i></div>
      <h1>Beyond<br/><em>the noise.</em></h1>
      <p className="manifesto-intro">Markets move. Conviction remains.<br/>A considered approach to perpetual markets, where patience is a position and risk is never an afterthought.</p>
      <div className="manifesto-side-note"><b>THE CADILLAC MINDSET</b><span>Clarity in volatility.<br/>Composure in every decision.</span></div>
      <div className="manifesto-orbit" aria-hidden="true"><div className="orbit-ring orbit-ring-one"/><div className="orbit-ring orbit-ring-two"/><div className="orbit-core">C</div><span className="orbit-caption">DISCIPLINE / 001</span></div>
      <div className="manifesto-scroll">SCROLL TO EXPLORE <span>↓</span></div>
    </section>

    <section className="manifesto-principles" id="principles">
      <div className="principles-heading"><span>THE FRAMEWORK / 04</span><h2>Principles<br/><em>that endure.</em></h2><p>A framework for navigating uncertainty without becoming part of it.</p></div>
      <div className="principles-list">{principles.map(item => <Principle key={item.number} item={item}/>)}</div>
    </section>

    <section className="manifesto-closing" id="closing">
      <span className="closing-kicker">A DIFFERENT KIND OF ADVANTAGE</span>
      <h2>Stay measured.<br/><em>Stay in control.</em></h2>
      <p>Build your process. Respect your risk. Let the market reveal the rest.</p>
      <a href="/">RETURN TO THE TERMINAL <ArrowUpRight size={13}/></a>
    </section>

    <footer className="manifesto-footer"><a href="/">CADILLAC</a><span>INDEPENDENT MARKET INTELLIGENCE</span><span>© 2026 CADILLAC</span></footer>
  </main>;
}
