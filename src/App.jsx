import React, { useEffect, useMemo, useRef, useState } from 'react';
import NET from 'vanta/dist/vanta.net.min';
import * as THREE from 'three';
import { usePrivy, useWallets } from '@privy-io/react-auth';
import { Sparkles, Search, Wallet, ChartNoAxesCombined, Compass, Repeat2, Gift, Command, Menu, X, ShieldCheck, Zap, CircleDot, Music, WandSparkles, Download, Play, RotateCcw } from 'lucide-react';
import { Clanker } from 'clanker-sdk/v5';
import { createPublicClient, createWalletClient, custom, http, formatEther, parseEther, formatUnits, parseUnits, encodeFunctionData, erc20Abi } from 'viem';
import { base } from 'viem/chains';
import LegalPage from './LegalPage';

const features = [
  { icon: Compass, title: 'Explore music tokens', body: 'Find fresh community tokens and music-led projects across Base.', action: 'Open Discover', target: 'market' },
  { icon: ChartNoAxesCombined, title: 'Read the onchain signal', body: 'Look up token details, wallet launches, and Base ETH balances.', action: 'Open Token Scanner', target: 'analyze' },
  { icon: Wallet, title: 'Launch with your wallet', body: 'Connect your wallet to create a token launch and approve transactions securely.', action: 'Launch App', target: 'command' }
];

function valueAt(obj, paths) {
  for (const path of paths) {
    const value = path.split('.').reduce((v, key) => v?.[key], obj);
    if (value !== undefined && value !== null && value !== '') return value;
  }
  const wanted = new Set(paths.map(path => path.split('.').at(-1).toLowerCase()));
  const seen = new Set();
  const walk = (node, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 6 || seen.has(node)) return null;
    seen.add(node);
    for (const [key, value] of Object.entries(node)) {
      if (wanted.has(key.toLowerCase()) && value !== undefined && value !== null && value !== '') return value;
    }
    for (const value of Object.values(node)) {
      const found = walk(value, depth + 1);
      if (found !== null) return found;
    }
    return null;
  };
  return walk(obj);
}
function money(value) {
  if (value && typeof value === 'object') value = value.usd ?? value.value ?? value.priceUsd ?? value.price_usd ?? value.amount ?? null;
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return '$' + (n < 0.0001 ? n.toFixed(8) : n < 1 ? n.toFixed(6) : n.toLocaleString('en-US', { maximumFractionDigits: 2 }));
}
function normalizeImage(value) {
  if (value && typeof value === 'object') value = value.url || value.src || value.uri || value.original || value.imageUrl || value.image_url;
  if (typeof value !== 'string' || !value.trim()) return null;
  const url = value.trim();
  if (url.startsWith('ipfs://ipfs/')) return 'https://ipfs.io/ipfs/' + url.slice(12);
  if (url.startsWith('ipfs://')) return 'https://ipfs.io/ipfs/' + url.slice(7);
  if (url.startsWith('/ipfs/')) return 'https://ipfs.io' + url;
  if (/^[a-zA-Z0-9]{46,}$/.test(url)) return 'https://ipfs.io/ipfs/' + url;
  return url;
}
function normalizeToken(t, i) {
  const name = valueAt(t, ['name','attributes.name','token.name','tokenName','metadata.name']) || 'Unknown token';
  const symbol = valueAt(t, ['symbol','attributes.symbol','token.symbol','tokenSymbol','metadata.symbol']) || name.slice(0, 5).toUpperCase();
  const price = valueAt(t, ['marketData.priceUsd','marketData.price_usd','marketData.price.usd','marketData.usdPrice','marketData.price','priceUsd','price_usd','price.usd','market.priceUsd','market.price_usd','market.price','pool.priceUsd','pool.price_usd','pair.priceUsd','pair.price_usd','metadata.priceUsd','priceUsdValue','usd_price','tokenPriceUsd','token_price_usd']);
  const marketCap = valueAt(t, ['marketData.marketCapUsd','marketData.market_cap_usd','marketData.marketCap','marketData.market_cap','marketData.fdvUsd','marketData.fdv','marketCapUsd','market_cap_usd','marketCap','market_cap','fdvUsd','fdv','market.marketCapUsd','market.marketCap','market.market_cap']);
  const change = valueAt(t, ['priceChangePercent24h','priceChange24h','price_change_24h','change24h','market.priceChangePercent24h','market.priceChange24h','market.change24h','pair.priceChange24h','pair.price_change_24h','pair.price_change_percentage.h24','marketData.priceChangePercent24h','marketData.priceChange24h']);
  const volume = valueAt(t, ['marketData.volume24hUsd','marketData.volume24h','marketData.volume_usd.h24','marketData.volumeUsd24h','marketData.volume24hUSD','volume24h','volume24hUsd','volume_24h','volume_usd.h24','market.volume24h','market.volume24hUsd','pair.volume24h','pair.volume_usd.h24','pair.volume_usd_24h','volumeUsd24h']);
  const address = valueAt(t, ['contract_address','contractAddress','token_address','tokenAddress','address','attributes.contract_address','attributes.address','token.address']);
  const date = valueAt(t, ['created_at','deployed_at','deployedAt','createdAt','timestamp','deploymentTimestamp']);
  const image = valueAt(t, ['imageUrl','image_url','img_url','imgUrl','logoUrl','logo_url','image','metadata.image','metadata.imageUrl','metadata.image_url','token.imageUrl','token.image_url','token.img_url','token.image','token.metadata.image','attributes.imageUrl','attributes.image_url','attributes.img_url','attributes.image','attributes.metadata.image','clanker.image','tokenInfo.image','token_info.image']);
  const description = valueAt(t, ['metadata.description','description','attributes.description','token.description']) || '';
  const audioCandidate = valueAt(t, ['audioUrl','audio_url','songUrl','song_url','metadata.audioUrl','metadata.audio_url','metadata.songUrl','metadata.song_url','animation_url']);
  const descriptionLines = String(description).split(/\r?\n/);
  const lineValue = label => descriptionLines.find(line => line.trim().toLowerCase().startsWith(label.toLowerCase() + ':'))?.slice(descriptionLines.find(line => line.trim().toLowerCase().startsWith(label.toLowerCase() + ':')).indexOf(':') + 1).trim() || '';
  const listenUrl = lineValue('Listen') || lineValue('Audio') || lineValue('Track URL');
  const audioUrl = typeof audioCandidate === 'string' && audioCandidate.startsWith('https://') ? audioCandidate : (listenUrl.startsWith('https://') ? listenUrl : null);
  const trackTitle = lineValue('Track') || name;
  const artist = lineValue('Artist');
  const parsedDate = date ? new Date(date).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : 'Base';
  return {
    name,
    ticker: '$' + (String(symbol).startsWith('$') ? String(symbol).slice(1) : String(symbol)),
    symbol: String(symbol).slice(0, 1).toUpperCase(),
    image,
    audioUrl,
    trackTitle,
    artist,
    description,
    price: money(price),
    marketCap: money(marketCap),
    change: change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%',
    volume: volume === null ? '—' : money(volume),
    date: parsedDate,
    address,
    tone: ['mint', 'silver', 'peach', 'violet', 'purple', 'blue'][i % 6]
  };
}
const TOKEN_ADDRESSES = { USDC: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', WETH: '0x4200000000000000000000000000000000000006' };
const UNISWAP_V3 = {
  factory: '0x33128a8fc17869897dce68ed026d694621f6fdfd',
  quoter: '0x3d4e44eb1374240ce5f1b871ab261cd16335b76a',
  router: '0x2626664c2603336e57b271c5c0b26f421741e481',
  weth: '0x4200000000000000000000000000000000000006'
};
const factoryAbi = [{type:'function',name:'getPool',stateMutability:'view',inputs:[{name:'tokenA',type:'address'},{name:'tokenB',type:'address'},{name:'fee',type:'uint24'}],outputs:[{name:'pool',type:'address'}]}];
const quoterAbi = [{type:'function',name:'quoteExactInputSingle',stateMutability:'nonpayable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},{name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksCrossed',type:'uint32'},{name:'gasEstimate',type:'uint256'}]}];
const swapRouterAbi = [{type:'function',name:'exactInputSingle',stateMutability:'payable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},{name:'recipient',type:'address'},{name:'amountIn',type:'uint256'},{name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'}]}];
const wethAbi = [{type:'function',name:'deposit',stateMutability:'payable',inputs:[],outputs:[]}];

const swapRouterNativeOutAbi = [
  {type:'function',name:'multicall',stateMutability:'payable',inputs:[{name:'data',type:'bytes[]'}],outputs:[{name:'results',type:'bytes[]'}]},
  {type:'function',name:'unwrapWETH9',stateMutability:'payable',inputs:[{name:'amountMinimum',type:'uint256'},{name:'recipient',type:'address'}],outputs:[]}
];
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function SwapTokenIcon({ type, symbol }) {
  if (type === 'usdc') return <span className="swap-token-icon usdc" aria-label="USDC logo"><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#2775CA"/><path d="M20 7.5v3.1m0 18.8v3.1M25.7 14.2c-.9-1.1-2.5-1.8-4.8-1.8-3 0-5 1.4-5 3.6 0 5.4 9.8 2.2 9.8 7.6 0 2.2-2 3.9-5.5 3.9-2.5 0-4.5-.8-5.8-2.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"/><path d="M9.7 13.5a12.5 12.5 0 0 0 0 13m20.6 0a12.5 12.5 0 0 0 0-13" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg></span>;
  if (type === 'eth' || type === 'weth') return <span className="swap-token-icon eth" aria-label={type === 'weth' ? 'Wrapped Ether logo' : 'Ethereum logo'}><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#627EEA"/><g fill="#fff"><path d="M20 6.5 10.8 21.1 20 25.3l9.2-4.2L20 6.5Z" opacity=".95"/><path d="m20 27.1-9.2-4.2L20 33.5l9.2-10.6-9.2 4.2Z" opacity=".7"/></g></svg></span>;
  return <span className="swap-coin-symbol">{symbol || '?'}</span>;
}
function SwapCoinPicker({ value, onChange, options, open, setOpen }) {
  const selected = options.find(option => option.value === value) || options[0];
  return <div className="swap-coin-picker">
    <button type="button" className={`swap-coin-trigger ${open ? 'is-open' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
      <SwapTokenIcon type={selected?.icon} symbol={selected?.symbol} />
      <span className="swap-coin-copy"><strong>{selected?.label || 'Select coin'}</strong><small>{selected?.detail || 'Base network'}</small></span>
      <span className="swap-coin-chevron">⌄</span>
    </button>
    {open && <div className="swap-coin-menu">{options.map(option => <button type="button" key={option.value} className={option.value === value ? 'selected' : ''} onClick={() => { onChange(option.value); setOpen(false); }}>
      <SwapTokenIcon type={option.icon} symbol={option.symbol} /><span className="swap-coin-copy"><strong>{option.label}</strong><small>{option.detail || 'Base network'}</small></span>{option.value === value && <span className="swap-coin-check">✓</span>}
    </button>)}</div>}
  </div>;
}

function AudioSpectrum({ audioRef }) {
  const barsRef = useRef([]);
  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return undefined;
    let context, analyser, source, frame = 0, data;
    let disposed = false;
    const setup = () => {
      if (disposed) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!context) {
          context = new AudioContextClass();
          analyser = context.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.82;
          data = new Uint8Array(analyser.frequencyBinCount);
          source = context.createMediaElementSource(audio);
          source.connect(analyser);
          analyser.connect(context.destination);
        }
        if (context.state === 'suspended') context.resume();
        cancelAnimationFrame(frame);
        const draw = () => {
          if (disposed) return;
          analyser.getByteFrequencyData(data);
          const count = barsRef.current.length;
          for (let i = 0; i < count; i++) {
            const bin = Math.min(data.length - 1, Math.floor(Math.pow(i / count, 1.55) * data.length));
            const energy = data[bin] / 255;
            const neighbor = data[Math.min(data.length - 1, bin + 1)] / 255;
            const level = Math.max(0.035, Math.min(1, energy * 0.82 + neighbor * 0.18));
            const bar = barsRef.current[i];
            if (bar) {
              bar.style.transform = 'scaleY(' + (0.08 + level * 0.92) + ')';
              bar.style.opacity = String(0.35 + level * 0.65);
            }
          }
          frame = requestAnimationFrame(draw);
        };
        draw();
      } catch (error) {
        console.warn('Audio visualizer could not connect:', error);
      }
    };
    const stop = () => cancelAnimationFrame(frame);
    audio.addEventListener('play', setup);
    audio.addEventListener('pause', stop);
    audio.addEventListener('ended', stop);
    if (!audio.paused) setup();
    return () => {
      disposed = true;
      stop();
      audio.removeEventListener('play', setup);
      audio.removeEventListener('pause', stop);
      audio.removeEventListener('ended', stop);
      try { source?.disconnect(); analyser?.disconnect(); context?.close(); } catch {}
    };
  }, [audioRef]);
  return <div className="audio-spectrum is-live" role="img" aria-label="Live audio spectrum synchronized to the playing track">
    <div className="spectrum-label"><span><i /> LIVE AUDIO SIGNAL</span><small>CLANKTUNE VISUALIZER</small></div>
    <div className="spectrum-bars">{Array.from({ length: 42 }, (_, i) => <i key={i} ref={el => { barsRef.current[i] = el; }} />)}</div>
    <div className="spectrum-footer"><span>REAL-TIME FREQUENCY</span><span>SYNCED TO TRACK</span></div>
  </div>;
}
function CommandMusicPlayer() {
  const audioRef = useRef(null);
  const [playError, setPlayError] = useState('');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setPlayError('Tap Play to start the music — your browser blocked autoplay.'));
  }, []);
  return <section className="command-music-player">
    <div className="command-music-head"><div><span className="eyebrow">CLANKTUNE RADIO / FEATURED TRACK</span><h2>ClankTune on Base.</h2></div><a href="https://x.com/ClankTune" target="_blank" rel="noreferrer">CLANKTUNE </a></div>
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setPlayError('')} />
    {playError && <p className="command-music-note">{playError}</p>}
  </section>;
}

function HomeMusicPlayer() {
  const audioRef = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setBlocked(true));
  }, []);
  return <div className="home-music-player">
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setBlocked(false)}/>
    {blocked && <p className="command-music-note">Tap Play to start the track. Your browser may block automatic playback with sound.</p>}
  </div>;
}

function VantaBackground() {
  const containerRef = useRef(null);
  useEffect(() => {
    if (!containerRef.current) return undefined;
    let effect;
    try {
      effect = NET({
        el: containerRef.current,
        THREE,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1,
        scaleMobile: 0.62,
        color: 0x9270ff,
        backgroundColor: 0x08070b,
        points: 8,
        maxDistance: 22,
        spacing: 18,
        showDots: true
      });
    } catch (error) {
      console.warn('Clanktune background animation could not start:', error);
    }
    return () => effect?.destroy?.();
  }, []);
  return <div className="vanta-layer" ref={containerRef} aria-hidden="true" />;
}


function musicErrorText(value, fallback) {
  if (typeof value === 'string' && value.trim()) return value;
  if (Array.isArray(value)) return value.map(item => musicErrorText(item, '')).filter(Boolean).join(' · ') || fallback;
  if (value && typeof value === 'object') {
    const detail = value.message || value.detail || value.error || value.msg;
    if (detail) return musicErrorText(detail, fallback);
    try { return JSON.stringify(value); } catch {}
  }
  return fallback;
}

function detectRhythmOnsets(audioBuffer) {
  // Analyze bass, midrange and treble separately so the chart follows more than kick drums.
  const sampleRate = audioBuffer.sampleRate;
  const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, i) => audioBuffer.getChannelData(i));
  const windowSize = 1024;
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * 150 / sampleRate);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * 1200 / sampleRate);
  let low = 0;
  let high = 0;
  let energyBass = 0;
  let energyMid = 0;
  let energyTreble = 0;
  let count = 0;
  const envelopes = { bass: [], mid: [], treble: [] };
  for (let i = 0; i < audioBuffer.length; i++) {
    let sample = 0;
    for (let c = 0; c < channels.length; c++) sample += channels[c][i] || 0;
    sample /= channels.length;
    low += lowAlpha * (sample - low);
    high += highAlpha * (sample - high);
    const bass = low;
    const mid = high - low;
    const treble = sample - high;
    energyBass += bass * bass;
    energyMid += mid * mid;
    energyTreble += treble * treble;
    count++;
    if (count >= windowSize) {
      envelopes.bass.push(Math.sqrt(energyBass / count));
      envelopes.mid.push(Math.sqrt(energyMid / count));
      envelopes.treble.push(Math.sqrt(energyTreble / count));
      energyBass = energyMid = energyTreble = 0;
      count = 0;
    }
  }
  const hopSeconds = windowSize / sampleRate;
  const rawEvents = [];
  const bandConfig = [
    { band: 'bass', lane: 0, floor: 1.65, local: 0.8, gap: 0.19 },
    { band: 'mid', lane: 1, floor: 1.45, local: 0.65, gap: 0.14 },
    { band: 'treble', lane: 3, floor: 1.5, local: 0.7, gap: 0.12 }
  ];
  for (const config of bandConfig) {
    const envelope = envelopes[config.band];
    if (envelope.length < 8) continue;
    const flux = envelope.map((value, i) => i ? Math.max(0, value - envelope[i - 1]) : 0);
    const smooth = flux.map((_, i) => (flux[i - 1] || 0) * 0.25 + flux[i] * 0.5 + (flux[i + 1] || 0) * 0.25);
    const sorted = [...smooth].sort((a, b) => a - b);
    const globalFloor = sorted[Math.floor(sorted.length * 0.55)] || 0;
    const radius = Math.max(2, Math.round(0.5 / hopSeconds));
    const candidates = [];
    for (let i = 2; i < smooth.length - 2; i++) {
      if (smooth[i] < smooth[i - 1] || smooth[i] <= smooth[i + 1]) continue;
      let sum = 0, sumSq = 0, n = 0;
      for (let j = Math.max(0, i - radius); j <= Math.min(smooth.length - 1, i + radius); j++) {
        sum += smooth[j]; sumSq += smooth[j] * smooth[j]; n++;
      }
      const mean = sum / n;
      const deviation = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      const threshold = Math.max(globalFloor * config.floor, mean + deviation * config.local);
      if (smooth[i] > threshold) {
        const lane = config.band === 'bass' ? 0 : config.band === 'mid' ? 1 + (candidates.length % 2) : 3 + (candidates.length % 2);
        candidates.push({ time: i * hopSeconds, lane, band: config.band, strength: smooth[i] });
      }
    }
    const selected = [];
    for (const item of candidates.sort((a, b) => b.strength - a.strength)) {
      if (selected.every(existing => Math.abs(existing.time - item.time) > config.gap)) selected.push(item);
    }
    rawEvents.push(...selected);
  }
  rawEvents.sort((a, b) => a.time - b.time);
  const events = rawEvents.filter(item => item.time > 0.15 && item.time < audioBuffer.duration - 0.1);
  return events.map((event, index) => {
    const chord = events.some((other, otherIndex) => otherIndex !== index &&
      other.band !== event.band && Math.abs(other.time - event.time) <= 0.045);
    return { ...event, kind: chord ? 'chord' : 'tap' };
  });
}

function MusicStudioPage() {
  const audioRef = useRef(null);
  const frameRef = useRef(0);
  const notesRef = useRef([]);
  const noteNodesRef = useRef(new Map());
  const [difficulty, setDifficulty] = useState('Normal');
  const [beatTimes, setBeatTimes] = useState([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [clock, setClock] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [hits, setHits] = useState({ perfect: 0, good: 0, miss: 0 });
  const [lastHit, setLastHit] = useState('READY');
  const [finished, setFinished] = useState(false);
  const laneColors = ['#ff5478', '#ffc34d', '#65df9a', '#54b8ff', '#bd83ff'];
  const keys = ['D', 'F', 'SPACE', 'J', 'K'];
  const approach = 2.2;
  const chart = useMemo(() => {
    const settings = {
      Easy:   { bands: ['bass'], every: { bass: 2 }, minGap: 0.48, chord: false },
      Normal: { bands: ['bass', 'mid'], every: { bass: 1, mid: 3 }, minGap: 0.34, chord: false },
      Hard:   { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 2, treble: 3 }, minGap: 0.23, chord: false },
      Expert: { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 1, treble: 1 }, minGap: 0.14, chord: true }
    }[difficulty];
    const counts = { bass: 0, mid: 0, treble: 0 };
    const candidates = beatTimes.filter(event => {
      if (!settings.bands.includes(event.band)) return false;
      counts[event.band] = (counts[event.band] || 0) + 1;
      return counts[event.band] % (settings.every[event.band] || 1) === 0;
    }).sort((a, b) => a.time - b.time);
    const spaced = [];
    for (const event of candidates) {
      const previous = spaced[spaced.length - 1];
      if (previous && event.time - previous.time < settings.minGap) {
        // Keep the stronger transient when two detected events are too close.
        if ((event.strength || 0) > (previous.strength || 0)) spaced[spaced.length - 1] = event;
        continue;
      }
      spaced.push(event);
    }
    return spaced.map((event, id) => ({
      id, lane: event.lane, time: event.time,
      kind: settings.chord && event.kind === 'chord' ? 'chord' : 'tap',
      band: event.band
    }));
  }, [beatTimes, difficulty]);
  const timing = {
    Easy: { perfect: 0.11, good: 0.31 },
    Normal: { perfect: 0.10, good: 0.27 },
    Hard: { perfect: 0.09, good: 0.23 },
    Expert: { perfect: 0.085, good: 0.20 }
  }[difficulty];
  useEffect(() => {
    let cancelled = false;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setChartError('Audio analysis is not supported in this browser.');
      setChartLoading(false);
      return;
    }
    (async () => {
      try {
        const response = await fetch('/audio/clanktune-featured.mp3');
        if (!response.ok) throw new Error('Could not load the Clanktune soundtrack.');
        const bytes = await response.arrayBuffer();
        const context = new AudioContextClass();
        try {
          const decoded = await context.decodeAudioData(bytes);
          const detected = detectRhythmOnsets(decoded);
          if (!detected.length) throw new Error('No clear beat transients were detected in this track.');
          if (!cancelled) {
            setBeatTimes(detected);
            setChartError('');
          }
        } finally {
          await context.close();
        }
      } catch (error) {
        if (!cancelled) setChartError(error.message || 'Could not analyze the soundtrack.');
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { notesRef.current = chart.map(note => ({ ...note, judged: false })); }, [chart]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => { setPlaying(true); setStarted(true); setFinished(false); };
    const onPause = () => setPlaying(false);
    const onEnded = () => { setPlaying(false); setFinished(true); };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);
  useEffect(() => {
    if (!playing) { cancelAnimationFrame(frameRef.current); return; }
    let lastUiUpdate = 0;
    const tick = (frameTime) => {
      const now = audioRef.current?.currentTime || 0;
      let missed = 0;
      notesRef.current.forEach(note => {
        const node = noteNodesRef.current.get(note.id);
        const remaining = note.time - now;
        if (!note.judged && now - note.time > timing.good) { note.judged = true; missed++; }
        if (node) {
          const visible = !note.judged && remaining <= approach && remaining >= -timing.good;
          node.style.visibility = visible ? 'visible' : 'hidden';
          if (visible) {
            const progress = Math.max(0, Math.min(1, (approach - remaining) / approach));
            const laneHeight = node.parentElement?.clientHeight || 0;
            node.style.transform = 'translate3d(0,' + (progress * laneHeight * 0.86) + 'px,0) translateY(-50%)';
          }
        }
      });
      if (frameTime - lastUiUpdate >= 120) {
        setClock(now);
        lastUiUpdate = frameTime;
      }
      if (missed) {
        setHits(current => ({ ...current, miss: current.miss + missed }));
        setCombo(0);
        setLastHit('MISS');
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [playing, difficulty, timing.good]);
  const resetGame = () => {
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    notesRef.current = chart.map(note => ({ ...note, judged: false }));
    setClock(0); setScore(0); setCombo(0); setBestCombo(0);
    setHits({ perfect: 0, good: 0, miss: 0 });
    setLastHit('READY'); setStarted(false); setFinished(false);
  };
  const startGame = async () => {
    if (finished || started) resetGame();
    const audio = audioRef.current;
    if (!audio) return;
    try { await audio.play(); } catch { setLastHit('TAP PLAY TO START'); }
  };
  const hitLane = (lane) => {
    if (!playing || !audioRef.current || chartLoading) return;
    const now = audioRef.current.currentTime;
    const candidate = notesRef.current
      .filter(note => !note.judged && note.lane === lane)
      .map(note => ({ note, delta: Math.abs(note.time - now) }))
      .filter(item => item.delta <= timing.good)
      .sort((a, b) => a.delta - b.delta)[0];
    if (!candidate) { setLastHit('NO NOTE'); return; }
    candidate.note.judged = true;
    const perfect = candidate.delta <= timing.perfect;
    const points = perfect ? 1000 : 500;
    setScore(value => value + points + Math.min(combo, 50) * 10);
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setBestCombo(best => Math.max(best, nextCombo));
    setHits(current => ({ ...current, [perfect ? 'perfect' : 'good']: current[perfect ? 'perfect' : 'good'] + 1 }));
    setLastHit(perfect ? 'PERFECT' : 'GOOD');
  };
  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const map = { d: 0, f: 1, ' ': 2, j: 3, k: 4 };
      const lane = map[event.key.toLowerCase()];
      if (lane !== undefined) { event.preventDefault(); hitLane(lane); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, combo]);
  const total = hits.perfect + hits.good + hits.miss;
  const accuracy = total ? Math.round(((hits.perfect + hits.good * 0.5) / total) * 100) : 100;
  return <main className="site-shell music-studio-page rhythm-page"><VantaBackground/>
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links"><a href="/">Home</a><a href="/command">Launch Studio</a><a href="/#market">Discover</a></nav>
      <div className="nav-actions"><a className="launch-button" href="/command">Launch App </a></div>
    </header>
    <section className="rhythm-wrap">
      <a className="command-back" href="/">← Back to Clanktune</a>
      <div className="rhythm-heading">
        <span className="eyebrow"><span className="eyebrow-dot"/> CLANKTUNE ARCADE / RHYTHM GAME</span>
        <h1>Feel the beat.<br/><em>Hit the notes.</em></h1>
        <p>A music rhythm challenge powered by Clanktune's original soundtrack. Follow the falling notes, build your combo, and chase a higher score.</p>
      </div>
      <div className="rhythm-toolbar">
        <div><small>TRACK SELECTED</small><strong>ClankTune on Base</strong><small>{chartLoading ? 'ANALYZING AUDIO BEATS…' : chartError ? 'BEAT ANALYSIS ISSUE' : `${chart.length} BASS / MELODY EVENTS DETECTED`}</small></div>
        <label>DIFFICULTY<select value={difficulty} onChange={event => { if (playing) return; setDifficulty(event.target.value); resetGame(); }} disabled={playing}><option>Easy</option><option>Normal</option><option>Hard</option><option>Expert</option></select></label>
        <button type="button" className="rhythm-reset" onClick={resetGame}> <RotateCcw size={14}/> Reset</button>
      </div>
      <div className="rhythm-stats">
        <div><small>SCORE</small><strong>{score.toLocaleString('en-US')}</strong></div>
        <div><small>COMBO</small><strong>{combo}x</strong></div>
        <div><small>ACCURACY</small><strong>{accuracy}%</strong></div>
        <div><small>BEST COMBO</small><strong>{bestCombo}x</strong></div>
      </div>
      <div className="rhythm-game-frame">
        <div className="rhythm-game-top"><span><i/> LIVE RHYTHM SESSION</span><strong>{lastHit}</strong><span>{Math.floor(clock/60).toString().padStart(2,'0')}:{Math.floor(clock%60).toString().padStart(2,'0')}</span></div>
        {chartLoading && <div className="rhythm-analysis-status">Analyzing the original soundtrack to map its real beats…</div>}
        {chartError && <div className="rhythm-analysis-status">{chartError}</div>}
        <div className="rhythm-lanes">
          {keys.map((key, lane) => <div className="rhythm-lane" key={key} style={{'--lane-color':laneColors[lane]}}>
            <div className="rhythm-lane-glow"/>
            {chart.filter(note => note.lane === lane).map(note => <i
              key={note.id}
              className={`rhythm-note ${note.kind === 'chord' ? 'is-chord' : ''} band-${note.band || 'bass'}`}
              ref={node => {
                if (node) noteNodesRef.current.set(note.id, node);
                else noteNodesRef.current.delete(note.id);
              }}
            />)}
            <div className="rhythm-hit-zone"/>
            <button type="button" className="rhythm-hit-button" onPointerDown={event => { event.preventDefault(); hitLane(lane); }} aria-label={'Hit lane '+(lane+1)+', key '+key}><span>{key === 'SPACE' ? '●' : key}</span></button>
          </div>)}
        </div>
        {!playing && <div className="rhythm-overlay">
          <div className="rhythm-overlay-card">
            <span className="eyebrow">CLANKTUNE ORIGINAL SOUNDTRACK</span>
            <h2>{finished ? 'Run complete.' : started ? 'Paused.' : 'Ready to play?'}</h2>
            <p>{finished ? 'Nice run. Reset the track and try to beat your score.' : 'Press the start button, then hit each note as it reaches the glowing line.'}</p>
            <button type="button" className="rhythm-start" onClick={startGame} disabled={chartLoading || !!chartError}><Play size={15} fill="currentColor"/> {chartLoading ? 'Analyzing beats…' : finished || started ? 'Play again' : 'Start game'}</button>
          </div>
        </div>}
        <div className="rhythm-game-bottom"><span>PERFECT <b>{hits.perfect}</b></span><span>GOOD <b>{hits.good}</b></span><span>MISS <b>{hits.miss}</b></span></div>
      </div>
      <div className="rhythm-audio-panel"><div><span className="eyebrow">NOW PLAYING</span><strong>ClankTune on Base</strong><small>Original Clanktune soundtrack</small></div><audio ref={audioRef} src="/audio/clanktune-featured.mp3" controls preload="metadata"/></div>
      <div className="rhythm-help"><strong>HOW TO PLAY</strong><span>Keyboard: D · F · SPACE · J · K</span><span>Mobile: tap the five colored lane buttons</span><span>Hit near the glowing line for PERFECT or GOOD timing.</span></div>
      <footer className="footer"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a href="/command">LAUNCH STUDIO ↑</a></footer>
    </section>
  </main>;
}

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
  const [commandFeedback, setCommandFeedback] = useState('');
  const [deploymentDraft, setDeploymentDraft] = useState(null);
  const [deploymentEngine, setDeploymentEngine] = useState('clanker');
  const [ponsLaunchRequest, setPonsLaunchRequest] = useState(null);
  const [deploymentBusy, setDeploymentBusy] = useState(false);
  const [deploymentStage, setDeploymentStage] = useState('');
  const [deploymentError, setDeploymentError] = useState('');
  const [deploymentTx, setDeploymentTx] = useState('');
  const [deploymentAddress, setDeploymentAddress] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [songUploading, setSongUploading] = useState(false);
  const [songFile, setSongFile] = useState(null);
  const [songPreview, setSongPreview] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketError, setMarketError] = useState('');
  const [analysisAddress, setAnalysisAddress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [selectedToken, setSelectedToken] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  const [walletTab, setWalletTab] = useState('portfolio');
  const [nativeBalance, setNativeBalance] = useState('0');
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [walletTx, setWalletTx] = useState('');
  const [sendAsset, setSendAsset] = useState('ETH');
  const [sendTo, setSendTo] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [tokenContractInput, setTokenContractInput] = useState('');
  const [customToken, setCustomToken] = useState(null);
  const [customTokenBalance, setCustomTokenBalance] = useState('0');
  const [swapTokenIn, setSwapTokenIn] = useState('ETH');
  const [swapInPickerOpen, setSwapInPickerOpen] = useState(false);
  const [swapOutPickerOpen, setSwapOutPickerOpen] = useState(false);
  const [swapTokenOut, setSwapTokenOut] = useState('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
  const [swapAmount, setSwapAmount] = useState('');
  const [swapInMeta, setSwapInMeta] = useState(null);
  const [swapOutMeta, setSwapOutMeta] = useState(null);
  const [swapQuote, setSwapQuote] = useState(null);
  const [swapBusy, setSwapBusy] = useState(false);
  const [swapError, setSwapError] = useState('');
  const [swapTx, setSwapTx] = useState('');
  const [swapSlippage, setSwapSlippage] = useState('1');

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
      setNextCursor(null);
      if (query.trim().length === 1) {
        setTokens([]);
        setMarketError('Type at least 2 characters to search Clanker tokens.');
        setMarketLoading(false);
        return;
      }
      setMarketLoading(true);
      setMarketError('');
      try {
        const params = new URLSearchParams({ chainId: '8453', limit: '20' });
        if (query.trim()) params.set('q', query.trim());
        else if (tab === 'Trending') params.set('view', 'top');
        const response = await fetch('/api/tokens?' + params.toString());
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
        if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
        if (active) {
          setTokens(rows.map(normalizeToken));
          setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
          setMarketError(rows.length ? '' : (query.trim() ? 'No Clanker tokens match your search.' : (payload.error || 'Clanker returned no Base tokens.')));
        }
      } catch (error) {
        if (active) setMarketError(error?.message || 'Live Clanker token data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    const debounce = window.setTimeout(load, query.trim() ? 350 : 0);
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearTimeout(debounce); window.clearInterval(timer); };
  }, [query, tab]);
  const loadMoreTokens = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ chainId: '8453', limit: '20', cursor: nextCursor });
      if (query.trim()) params.set('q', query.trim());
      const response = await fetch('/api/tokens?' + params.toString());
      if (!response.ok) throw new Error('Clanker API returned ' + response.status);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
      if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
      setTokens(current => [...current, ...rows.map(normalizeToken)]);
      setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
    } catch (error) { setMarketError(error?.message || 'Unable to load more Clanker tokens.'); }
    finally { setLoadingMore(false); }
  };
  const filtered = useMemo(() => { const matches = tokens.filter(t => (t.name + ' ' + t.ticker + ' ' + (t.address || '')).toLowerCase().includes(query.toLowerCase())); return tab === 'Watchlist' ? matches.filter(t => watchlist.includes(t.address || t.ticker)) : matches; }, [tokens, query, tab, watchlist]);
  const toggleWatchlist = (token) => { const key = token.address || token.ticker; setWatchlist(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); };
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => {
    e.preventDefault();
    const raw = command.trim();
    if (!raw) return;
    setCommandFeedback('');
    if (!authenticated || !walletAddress) {
      setCommandFeedback('Connect your Privy wallet first. Your commands prepare transactions for your own wallet to approve.');
      return;
    }
    const swapMatch = raw.match(/^(?:swap|trade)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+(?:to|for)\s+([a-z0-9]+)(?:\s+with\s+([0-9]+(?:\.[0-9]+)?)%\s+slippage)?$/i);
    if (swapMatch) {
      const amount = swapMatch[1], fromSymbol = swapMatch[2].toUpperCase(), toSymbol = swapMatch[3].toUpperCase();
      const resolveToken = (symbol) => symbol === 'ETH' ? 'ETH' : TOKEN_ADDRESSES[symbol] || (customToken?.symbol?.toUpperCase() === symbol ? customToken.address : null);
      const from = resolveToken(fromSymbol), to = resolveToken(toSymbol);
      if (!from || !to) { setCommandFeedback('Token not recognized. Supported: ETH, WETH, USDC, or your added custom token.'); return; }
      if (from === to) { setCommandFeedback('Choose two different tokens for this swap.'); return; }
      setSwapTokenIn(from); setSwapTokenOut(to); setSwapAmount(amount);
      if (swapMatch[4] && ['0.1','0.5','1','2'].includes(swapMatch[4])) setSwapSlippage(swapMatch[4]);
      setSwapQuote(null); setSwapError(''); setSwapTx(''); setWalletTab('swap');
      setCommandFeedback('Swap prepared: ' + amount + ' ' + fromSymbol + ' → ' + toSymbol + '. Request a live quote below. Nothing has been signed or sent.');
      setCommand(''); return;
    }
    const sendMatch = raw.match(/^(?:send|transfer)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+to\s+(0x[a-fA-F0-9]{40})$/i);
    if (sendMatch) {
      const amount = sendMatch[1], symbol = sendMatch[2].toUpperCase();
      if (!(symbol === 'ETH' || symbol === 'USDC' || customToken?.symbol?.toUpperCase() === symbol)) {
        setCommandFeedback('Token not recognized for sending. Supported: ETH, USDC, or your added custom ERC-20 token.'); return;
      }
      setSendAsset(symbol === 'ETH' ? 'ETH' : symbol === 'USDC' ? 'USDC' : 'TOKEN');
      setSendAmount(amount); setSendTo(sendMatch[3]); setWalletError(''); setWalletTx(''); setWalletTab('send');
      setCommandFeedback('Transfer prepared: ' + amount + ' ' + symbol + ' to ' + sendMatch[3] + '. Verify the address, then choose Review & send. No transaction has been sent.');
      setCommand(''); return;
    }
    const named = raw.match(/(?:called|named)\s+["']?([^"'(),]+?)["']?(?:\s+(?:ticker|symbol)\s+([A-Za-z0-9]{2,10}))?$/i);
    const pair = raw.match(/(?:deploy|launch)\s+(?:a\s+)?(?:new\s+)?token\s+["']?([^"'(),]+?)["']?\s+\(([A-Za-z0-9]{2,10})\)/i);
    if (!/\b(deploy|launch)\b/i.test(raw)) {
      setCommandFeedback('Try a music token launch, or use the wallet panels to swap assets and send tokens on Base.');
      return;
    }
    const name = (named?.[1] || pair?.[1] || '').trim(), symbol = (named?.[2] || pair?.[2] || '').trim().toUpperCase();
    setImagePreview('');
    setDeploymentDraft({ name: name || 'New Token', initialBuyEth: '0', symbol: symbol || (name ? name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() : 'TOKEN'), description: '', image: '', socialUrl: '', buyFee: '1', sellFee: '1' });
    setDeploymentStage('draft'); setDeploymentError(''); setDeploymentTx(''); setDeploymentAddress('');
    setCommandFeedback('Token launch draft prepared. Complete the details, then launch directly from your wallet.');
    setCommand('');
  };
  const updateDraft = (key, value) => { setDeploymentDraft(current => ({ ...current, [key]: value })); if (deploymentStage === 'ready') setDeploymentStage('draft'); };
  const handleArtworkSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setDeploymentError('Choose a JPG or PNG image.'); return; }
    if (file.size > 1024 * 1024) { setDeploymentError('Artwork must be 1 MB or smaller.'); return; }
    setDeploymentError('');
    setImageUploading(true);
    setImagePreview(URL.createObjectURL(file));
    setDeploymentStage('draft');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload-image', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Artwork upload failed. Check the image upload configuration.');
      updateDraft('image', payload.url);
      notify('Artwork uploaded and ready for launch.');
    } catch (error) {
      setImagePreview('');
      setDeploymentError(error?.message || 'Artwork upload failed.');
    } finally { setImageUploading(false); }
  };
  const handleSongSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/x-flac'];
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowed.includes(file.type) && !['mp3', 'wav', 'flac'].includes(extension)) { setDeploymentError('Choose an MP3, WAV, or FLAC audio file.'); return; }
    if (file.size < 1 || file.size > 15 * 1024 * 1024) { setDeploymentError('Audio file must be 15 MB or smaller.'); return; }
    setDeploymentError(''); setSongUploading(true); setSongFile(file); setSongPreview(URL.createObjectURL(file)); setSongUrl('');
    if (!songTitle) setSongTitle(file.name.replace(/\\.[^.]+$/, '').slice(0, 64));
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/upload-song', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Song upload failed. Check the audio upload configuration.');
      setSongUrl(payload.url); notify('Song uploaded and ready to attach to your token.');
    } catch (error) { setSongPreview(''); setSongFile(null); setDeploymentError(error?.message || 'Song upload failed.'); }
    finally { setSongUploading(false); }
  };
  const makeDeploymentConfig = () => ({
    name: deploymentDraft.name.trim(),
    symbol: deploymentDraft.symbol.trim().toUpperCase(),
    ...(deploymentDraft.image.trim() ? { image: deploymentDraft.image.trim() } : {}),
    metadata: {
      description: [deploymentDraft.description.trim(), songTitle.trim() ? `Track: ${songTitle.trim()}` : '', songArtist.trim() ? `Artist: ${songArtist.trim()}` : '', songUrl ? `Listen: ${songUrl}` : ''].filter(Boolean).join('\n\n'),
      socialMediaUrls: deploymentDraft.socialUrl.trim() ? [{ platform: 'x', url: deploymentDraft.socialUrl.trim() }] : [],
      auditUrls: []
    },
    context: { interface: 'Clanktune', platform: 'Clanktune', messageId: 'Clanktune agent launch', id: 'CLANKTUNE-' + deploymentDraft.symbol.trim().toUpperCase() },
    buyFee: Number(deploymentDraft.buyFee),
    sellFee: Number(deploymentDraft.sellFee)
  });
  const getClankerClient = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before deploying.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    const publicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
    const wallet = createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
    return new Clanker({ wallet, publicClient });
  };
  const simulateDeployment = async () => {
    if (deploymentEngine === 'pons') {
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('simulating');
      try {
        if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before launching on Pons.');
        if (!deploymentDraft?.name.trim() || deploymentDraft.name.trim().length > 64 || !/^[A-Za-z0-9]{2,16}$/.test(deploymentDraft.symbol.trim())) throw new Error('Pons requires a name (max 64 characters) and a ticker of 2–16 letters or numbers.');
        if (deploymentDraft.description.trim().length > 2048) throw new Error('Description must be 2,048 characters or fewer.');
        await connectedWallet.switchChain(4663);
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const [enabled, allowed, fee, configCount] = await Promise.all([
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchEnabled' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'canLaunch', args: [walletAddress] }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchFee' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchConfigCount' })
        ]);
        if (!enabled) throw new Error('Pons V2 is not currently accepting launches.');
        if (!allowed) throw new Error('This wallet is not currently allowlisted to launch on Pons.');
        let configId = -1;
        for (let i = 0; i < Number(configCount); i++) {
          const config = await publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'getLaunchConfig', args: [BigInt(i)] });
          if (config.enabled) { configId = i; break; }
        }
        if (configId < 0) throw new Error('Pons has no enabled launch configuration at the moment.');
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        const salt = keccak256(stringToBytes(walletAddress.toLowerCase() + ':' + Date.now() + ':' + Math.random()));
        const params = {
          name: deploymentDraft.name.trim(), symbol: deploymentDraft.symbol.trim().toUpperCase(),
          logo: deploymentDraft.image.trim(), description: deploymentDraft.description.trim(),
          socials: { twitter: deploymentDraft.socialUrl.trim(), telegram: '', discord: '', website: '', farcaster: '' },
          creatorFeeRecipient: walletAddress, creatorTaxBps: 0, buybackEnabled: false, expectedEconomics: zeroHash, salt
        };
        const { request } = await publicClient.simulateContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchToken', args: [params, BigInt(configId), zeroAddress], account: walletAddress, value: fee });
        setPonsLaunchRequest({ request, fee: fee.toString(), configId, walletAddress });
        setDeploymentStage('ready');
        notify('Pons launch simulation passed. Review the launch fee and sign in your wallet.');
      } catch (error) { setDeploymentStage('draft'); setDeploymentError(error?.shortMessage || error?.message || 'Pons simulation failed.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('simulating');
    try {
      if (!deploymentDraft?.name.trim() || !/^[A-Za-z0-9]{2,10}$/.test(deploymentDraft.symbol.trim())) throw new Error('Enter a token name and a symbol of 2–10 letters or numbers.');
      if (!Number.isFinite(Number(deploymentDraft.buyFee)) || Number(deploymentDraft.buyFee) < 1 || Number(deploymentDraft.buyFee) > 10 || !Number.isFinite(Number(deploymentDraft.sellFee)) || Number(deploymentDraft.sellFee) < 1 || Number(deploymentDraft.sellFee) > 10) throw new Error('Buy and sell tax must each be between 1% and 10%.');
      const clanker = await getClankerClient();
      const result = await clanker.deploySimulate(makeDeploymentConfig(), { account: walletAddress });
      if (result?.error) throw result.error;
      setDeploymentStage('ready');
      notify('Simulation successful. Review the details, then confirm deployment.');
    } catch (error) {
      setDeploymentStage('draft');
      setDeploymentError(error?.shortMessage || error?.message || 'Simulation failed.');
    } finally { setDeploymentBusy(false); }
  };
  const deployToken = async () => {
    if (!deploymentDraft || deploymentBusy || ['sending','confirming','complete','uncertain'].includes(deploymentStage)) return;
    if (deploymentEngine === 'pons') {
      if (!ponsLaunchRequest || ponsLaunchRequest.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) { setDeploymentError('Wallet changed. Run simulation again before signing.'); setDeploymentStage('draft'); return; }
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('sending');
      let submittedHash = '';
      try {
        await connectedWallet.switchChain(4663);
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        submittedHash = await wallet.writeContract(ponsLaunchRequest.request);
        setDeploymentTx(submittedHash); setDeploymentStage('confirming');
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const receipt = await publicClient.waitForTransactionReceipt({ hash: submittedHash });
        if (receipt.status !== 'success') throw new Error('Pons launch transaction reverted. Check the transaction on Robinhood Explorer.');
        const logs = await publicClient.getLogs({ address: PONS_V2_FACTORY, fromBlock: receipt.blockNumber, toBlock: receipt.blockNumber });
        let tokenAddress = '';
        for (const log of logs) {
          try { const decoded = decodeEventLog({ abi: PONS_V2_ABI, data: log.data, topics: log.topics }); if (decoded.eventName === 'TokenLaunched' && decoded.args.deployer?.toLowerCase() === walletAddress.toLowerCase()) { tokenAddress = decoded.args.token; break; } } catch {}
        }
        if (!tokenAddress) throw new Error('Transaction confirmed, but the token address could not be decoded. Open the transaction to verify the launch.');
        setDeploymentAddress(tokenAddress); setDeploymentStage('complete'); setPonsLaunchRequest(null); notify('Token launched successfully on Pons.');
      } catch (error) { setDeploymentStage(submittedHash ? 'uncertain' : 'failed'); setDeploymentError(error?.shortMessage || error?.message || 'Pons deployment failed. Check wallet activity before retrying.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('sending');
    let submittedHash = '';
    let uncertainSend = false;
    try {
      const clanker = await getClankerClient();
      const { txHash, waitForTransaction, error } = await clanker.deploy(makeDeploymentConfig());
      if (error) {
        if (error?.data?.rawName === 'SEND_UNCERTAIN') { uncertainSend = true; throw new Error('Wallet/RPC could not confirm submission. Check your wallet activity before trying again. ' + (error.message || '')); }
        throw error;
      }
      if (txHash) { submittedHash = txHash; setDeploymentTx(txHash); }
      setDeploymentStage('confirming');
      const result = await waitForTransaction();
      if (result?.error) throw result.error;
      setDeploymentAddress(result.address || '');
      setDeploymentStage('complete');
      notify('Drop is live onchain successfully on Base.');
    } catch (error) {
      setDeploymentStage(submittedHash || uncertainSend ? 'uncertain' : 'failed');
      setDeploymentError(error?.shortMessage || error?.message || 'Deployment failed. Check wallet activity before retrying.');
    } finally { setDeploymentBusy(false); }
  };
  const analyzeAddress = async (e) => {
    e.preventDefault();
    setAnalysis(null); setAnalysisError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(analysisAddress.trim())) { setAnalysisError('Enter a valid wallet or contract address.'); return; }
    setAnalysisLoading(true);
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: analysisAddress.trim() }) });
      const contentType = response.headers.get('content-type') || '';
      const responseText = await response.text();
      let data;
      if (contentType.toLowerCase().includes('application/json')) {
        try { data = JSON.parse(responseText); }
        catch { throw new Error('Address analysis returned an invalid JSON response. Please try again.'); }
      } else {
        throw new Error(response.status === 404
          ? 'Address analysis API is not available on this deployment yet. Please try again shortly.'
          : 'Address analysis service returned a webpage instead of data. Please try again shortly.');
      }
      if (!response.ok) throw new Error(data?.error || 'Address analysis failed.');
      setAnalysis(data);
    } catch (error) { setAnalysisError(error.message || 'Unable to analyze this address.'); }
    finally { setAnalysisLoading(false); }
  };

  const basePublicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
  const loadWalletPortfolio = async () => {
    if (!walletAddress) return;
    setWalletError('');
    try {
      const balance = await basePublicClient.getBalance({ address: walletAddress });
      setNativeBalance(formatEther(balance));
      if (customToken?.address) {
        const [raw, decimals] = await Promise.all([
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] }),
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'decimals' })
        ]);
        setCustomTokenBalance(formatUnits(raw, decimals));
      }
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Unable to load wallet balances.'); }
  };
  useEffect(() => { if (authenticated && walletAddress) loadWalletPortfolio(); }, [authenticated, walletAddress, customToken?.address]);
  const walletClientForAction = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect your Privy wallet first.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    return createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
  };
  const addPortfolioToken = async () => {
    setWalletError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(tokenContractInput.trim())) { setWalletError('Enter a valid ERC-20 contract address.'); return; }
    setWalletBusy(true);
    try {
      const address = tokenContractInput.trim();
      const [symbol, decimals] = await Promise.all([
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
      ]);
      setCustomToken({ address, symbol, decimals: Number(decimals) });
      setTokenContractInput('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Could not read this ERC-20 token.'); }
    finally { setWalletBusy(false); }
  };
  const sendWalletAsset = async (event) => {
    event.preventDefault();
    setWalletError(''); setWalletTx('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(sendTo.trim())) { setWalletError('Enter a valid destination address.'); return; }
    if (!sendAmount || !Number.isFinite(Number(sendAmount)) || Number(sendAmount) <= 0) { setWalletError('Enter an amount greater than zero.'); return; }
    if (!window.confirm('Review the destination and amount carefully. Continue to your wallet for transaction approval?')) return;
    setWalletBusy(true);
    try {
      const walletClient = await walletClientForAction();
      let hash;
      if (sendAsset === 'ETH') {
        hash = await walletClient.sendTransaction({ account: walletAddress, to: sendTo.trim(), value: parseEther(sendAmount) });
      } else {
        const token = sendAsset === 'USDC' ? { address: TOKEN_ADDRESSES.USDC, decimals: 6 } : sendAsset === 'WETH' ? { address: TOKEN_ADDRESSES.WETH, decimals: 18 } : customToken;
        if (!token) throw new Error('Add an ERC-20 token contract first.');
        const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [sendTo.trim(), parseUnits(sendAmount, token.decimals)] });
        hash = await walletClient.sendTransaction({ account: walletAddress, to: token.address, data });
      }
      setWalletTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      await loadWalletPortfolio();
      notify('Transfer confirmed on Base.');
      setSendAmount('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Transfer failed. Check your wallet activity before retrying.'); }
    finally { setWalletBusy(false); }
  };
  const resolveSwapToken = async (value) => {
    const address = value === 'ETH' ? UNISWAP_V3.weth : value.trim().toLowerCase();
    if (!/^0x[a-f0-9]{40}$/.test(address)) throw new Error('Enter a valid ERC-20 token address.');
    const [symbol, decimals] = await Promise.all([
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
    ]);
    return { address, symbol: String(symbol), decimals: Number(decimals), native: value === 'ETH' };
  };
  const getSwapQuote = async (event) => {
    event?.preventDefault();
    setSwapError(''); setSwapQuote(null); setSwapTx('');
    if (!authenticated || !walletAddress) { setSwapError('Connect your Privy wallet first.'); return; }
    if (!swapAmount || !Number.isFinite(Number(swapAmount)) || Number(swapAmount) <= 0) { setSwapError('Enter an amount greater than zero.'); return; }
    if (!/^(0\.1|0\.5|1|2)$/.test(swapSlippage)) { setSwapError('Choose a slippage setting between 0.1% and 2%.'); return; }
    setSwapBusy(true);
    try {
      const [input, output] = await Promise.all([resolveSwapToken(swapTokenIn), resolveSwapToken(swapTokenOut)]);
      if (input.address === output.address) throw new Error('Choose two different tokens.');
      const amountIn = parseUnits(swapAmount, input.decimals);
      const inputBalance = input.native
        ? await basePublicClient.getBalance({ address: walletAddress })
        : await basePublicClient.readContract({ address: input.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] });
      if (inputBalance < amountIn) {
        const available = formatUnits(inputBalance, input.decimals);
        throw new Error(`Insufficient ${input.symbol} balance. Available: ${Number(available).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${input.symbol}.`);
      }
      const fees = [500, 3000, 10000];
      const candidates = await Promise.all(fees.map(async fee => {
        try {
          const pool = await basePublicClient.readContract({ address: UNISWAP_V3.factory, abi: factoryAbi, functionName: 'getPool', args: [input.address, output.address, fee] });
          if (!pool || pool === '0x0000000000000000000000000000000000000000') return null;
          const result = await basePublicClient.readContract({ address: UNISWAP_V3.quoter, abi: quoterAbi, functionName: 'quoteExactInputSingle', args: [{ tokenIn: input.address, tokenOut: output.address, amountIn, fee, sqrtPriceLimitX96: 0n }] });
          return { fee, amountOut: result[0], gasEstimate: result[3] };
        } catch { return null; }
      }));
      const best = candidates.filter(Boolean).sort((a,b) => a.amountOut > b.amountOut ? -1 : 1)[0];
      if (!best) throw new Error('No direct Uniswap v3 pool with liquidity was found for this pair on Base.');
      const minOut = best.amountOut * BigInt(Math.round((100 - Number(swapSlippage)) * 100)) / 10000n;
      setSwapInMeta(input); setSwapOutMeta(output);
      setSwapQuote({ ...best, amountIn, minOut, expected: formatUnits(best.amountOut, output.decimals), minimum: formatUnits(minOut, output.decimals) });
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Unable to get a Uniswap quote.'); }
    finally { setSwapBusy(false); }
  };
  const executeSwap = async () => {
    if (!swapQuote || !swapInMeta || !swapOutMeta) return;
    if (!window.confirm('Review the swap in your Privy wallet. Continue?')) return;
    setSwapBusy(true); setSwapError(''); setSwapTx('');
    try {
      const walletClient = await walletClientForAction();
      if (swapInMeta.native) {
        const wrapHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: UNISWAP_V3.weth, abi: wethAbi, functionName: 'deposit', value: swapQuote.amountIn });
        await basePublicClient.waitForTransactionReceipt({ hash: wrapHash });
      }
      const allowance = await basePublicClient.readContract({ address: swapInMeta.address, abi: erc20Abi, functionName: 'allowance', args: [walletAddress, UNISWAP_V3.router] });
      if (allowance < swapQuote.amountIn) {
        const approvalHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: swapInMeta.address, abi: erc20Abi, functionName: 'approve', args: [UNISWAP_V3.router, swapQuote.amountIn] });
        await basePublicClient.waitForTransactionReceipt({ hash: approvalHash });
      }
      const swapParams = { tokenIn: swapInMeta.address, tokenOut: swapOutMeta.address, fee: swapQuote.fee, recipient: swapOutMeta.native ? UNISWAP_V3.router : walletAddress, amountIn: swapQuote.amountIn, amountOutMinimum: swapQuote.minOut, sqrtPriceLimitX96: 0n };
      let hash;
      if (swapOutMeta.native) {
        const swapCall = encodeFunctionData({ abi: swapRouterAbi, functionName: 'exactInputSingle', args: [swapParams] });
        const unwrapCall = encodeFunctionData({ abi: swapRouterNativeOutAbi, functionName: 'unwrapWETH9', args: [swapQuote.minOut, walletAddress] });
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router,
          abi: swapRouterNativeOutAbi, functionName: 'multicall', args: [[swapCall, unwrapCall]]
        });
      } else {
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router, abi: swapRouterAbi, functionName: 'exactInputSingle',
          args: [swapParams]
        });
      }
      setSwapTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      setSwapQuote(null); setSwapAmount('');
      await loadWalletPortfolio();
      notify('Uniswap swap confirmed on Base.');
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Swap failed. Check wallet activity before retrying.'); }
    finally { setSwapBusy(false); }
  };
  const isLegalPage = (window.location.pathname === '/legal' || window.location.pathname === '/legal/');
  if (isLegalPage) return <LegalPage />;
  const isMusicStudioPage = (window.location.pathname === '/studio' || window.location.pathname === '/studio/');
  if (isMusicStudioPage) return <MusicStudioPage />;
  const isCommandPage = (window.location.pathname === '/command' || window.location.pathname === '/command/');
  if (isCommandPage) return <main className="site-shell command-page">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links command-nav"><a href="/">Home</a><a href="/studio" onClick={event => { event.preventDefault(); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/#market">Discover</a><a href="/#analyze">Analyze</a></nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? notify('Wallet connected on Base.') : login()} disabled={!privyReady}>{authenticated ? 'Wallet Connected' : 'Connect Wallet'} </button></div>
    </header>
    <section className="command-page-main">
      <div className="command-page-intro"><a href="/" className="command-back">← Back to Clanktune</a><div className="eyebrow"><span className="eyebrow-dot"/> TOKEN LAUNCH / BASE MAINNET</div><h1>Launch<br/><em>Studio.</em></h1><p>Turn your music community into an onchain drop. Set your token identity, connect your wallet, and launch through Clanker on Base.</p><div className="command-trust"><ShieldCheck size={14}/> Your wallet signs every on-chain transaction.</div></div>
      <div className="command-workspace">
        <CommandMusicPlayer/>
        <section className="wallet-dashboard">
          <div className="wallet-dash-head"><div><span className="eyebrow">PRIVY EMBEDDED WALLET</span><h2>Wallet <em>overview.</em></h2></div><button type="button" className="wallet-refresh" disabled={!authenticated || walletBusy} onClick={loadWalletPortfolio}>↻ Refresh</button></div>
          {!authenticated ? <div className="wallet-connect-prompt"><p>Connect your wallet to manage the ETH and tokens behind your next onchain release.</p><button type="button" className="launch-button" onClick={login}>Connect wallet </button></div> : <>
            <div className="wallet-address-card"><small>YOUR BASE ADDRESS</small><strong>{walletAddress}</strong><div><button type="button" onClick={() => {navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy address</button><a href={'https://basescan.org/address/'+walletAddress} target="_blank" rel="noreferrer">View on BaseScan ↗</a></div></div>
            <div className="wallet-balance-grid"><div><small>BASE ETH BALANCE</small><strong>{Number(nativeBalance).toFixed(6)} ETH</strong><span>Native asset · Base</span></div>{customToken && <div><small>{customToken.symbol} BALANCE</small><strong>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})} {customToken.symbol}</strong><span>ERC-20 · Base</span></div>}</div>
            <div className="wallet-tabs"><button className={walletTab==='portfolio'?'active':''} onClick={()=>setWalletTab('portfolio')}>Portfolio</button><button className={walletTab==='receive'?'active':''} onClick={()=>setWalletTab('receive')}>Receive</button><button className={walletTab==='send'?'active':''} onClick={()=>setWalletTab('send')}>Send</button><button className={walletTab==='swap'?'active':''} onClick={()=>setWalletTab('swap')}>Swap</button></div>
            {walletTab==='portfolio' && <div className="wallet-tab-panel"><div className="wallet-asset-row"><span className="wallet-coin">Ξ</span><div><strong>Ethereum</strong><small>ETH · Base</small></div><b>{Number(nativeBalance).toFixed(6)} ETH</b></div>{customToken && <div className="wallet-asset-row"><span className="wallet-coin token-coin">{customToken.symbol.slice(0,2)}</span><div><strong>{customToken.symbol}</strong><small>{customToken.address.slice(0,8)}…{customToken.address.slice(-6)}</small></div><b>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})}</b></div>}<div className="wallet-add-token"><input value={tokenContractInput} onChange={e=>setTokenContractInput(e.target.value)} placeholder="Add ERC-20 contract address"/><button type="button" onClick={addPortfolioToken} disabled={walletBusy}>Add token</button></div><small className="wallet-footnote">ETH balance is read directly from Base. Add an ERC-20 contract to inspect its balance. Token prices and total USD valuation are not yet available in this wallet view.</small></div>}
            {walletTab==='receive' && <div className="wallet-tab-panel wallet-receive"><img alt="Wallet address QR code" src={'https://api.qrserver.com/v1/create-qr-code/?size=168x168&data='+encodeURIComponent(walletAddress)}/><div><strong>Receive on Base</strong><p>Send only Base-compatible assets to this address. Sending assets on another network may result in permanent loss.</p><button type="button" onClick={()=>{navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy wallet address</button></div></div>}
            {walletTab==='send' && <form className="wallet-tab-panel wallet-send" onSubmit={sendWalletAsset}><label>Asset<select value={sendAsset} onChange={e=>setSendAsset(e.target.value)}><option value="ETH">ETH</option><option value="USDC">USDC</option><option value="WETH">WETH</option>{customToken && <option value="TOKEN">{customToken.symbol}</option>}</select></label><label>Recipient address<input value={sendTo} onChange={e=>setSendTo(e.target.value)} placeholder="0x…" autoComplete="off"/></label><label>Amount<input value={sendAmount} onChange={e=>setSendAmount(e.target.value)} placeholder="0.00" inputMode="decimal"/></label><button type="submit" disabled={walletBusy}>{walletBusy?'Waiting for wallet…':'Review & send'}</button><small>Transactions are signed by your Privy wallet. Network: Base mainnet.</small></form>}
            {walletTab==='swap' && <div className="wallet-tab-panel wallet-swap wallet-swap-form">
              <div className="swap-heading"><span className="swap-mark">⇄</span><div><strong>Swap on Base</strong><small>UNISWAP V3 · DIRECT ON-CHAIN ROUTING</small></div></div>
              <form onSubmit={getSwapQuote}>
                <label>Pay with
                  <SwapCoinPicker
                    value={swapTokenIn}
                    open={swapInPickerOpen}
                    setOpen={setSwapInPickerOpen}
                    onChange={value => { setSwapTokenIn(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Receive
                  <SwapCoinPicker
                    value={swapTokenOut}
                    open={swapOutPickerOpen}
                    setOpen={setSwapOutPickerOpen}
                    onChange={value => { setSwapTokenOut(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Amount<input value={swapAmount} onChange={e=>{setSwapAmount(e.target.value);setSwapQuote(null);}} placeholder="0.00" inputMode="decimal"/></label>
                <label>Slippage<select value={swapSlippage} onChange={e=>setSwapSlippage(e.target.value)}><option value="0.1">0.1%</option><option value="0.5">0.5%</option><option value="1">1.0%</option><option value="2">2.0%</option></select></label>
                <button type="submit" disabled={swapBusy || !authenticated}>{swapBusy?'Fetching quote…':'Get swap quote'}</button>
              </form>
              {swapQuote && <div className="swap-quote"><div><small>ESTIMATED RECEIVE</small><strong>{Number(swapQuote.expected).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</strong></div><p>Minimum received: {Number(swapQuote.minimum).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</p><p>Uniswap v3 fee tier: {(swapQuote.fee/10000).toFixed(2)}% · Slippage: {swapSlippage}%</p><button type="button" onClick={executeSwap} disabled={swapBusy}>{swapBusy?'Confirming…':'Approve & swap'}</button></div>}
              <small>Direct single-pool Uniswap v3 swaps on Base. ETH input is wrapped to WETH first. Token approvals are limited to the quoted amount. Review every wallet prompt.</small>
              {swapError && <p className="wallet-error" role="alert">{swapError}</p>}
              {swapTx && <p className="wallet-tx">Swap transaction: <a href={'https://basescan.org/tx/'+swapTx} target="_blank" rel="noreferrer">{swapTx.slice(0,12)}…{swapTx.slice(-8)} ↗</a></p>}
            </div>}
            {walletError && <p className="wallet-error" role="alert">{walletError}</p>}{walletTx && <p className="wallet-tx">Transaction: <a href={'https://basescan.org/tx/'+walletTx} target="_blank" rel="noreferrer">{walletTx.slice(0,12)}…{walletTx.slice(-8)} ↗</a></p>}
          </>}
        </section>
        <div className="agent-window"><div className="window-bar"><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="agent-greeting"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><div><strong>{authenticated ? 'Wallet connected' : 'Welcome to Clanktune.'}</strong><small>{authenticated ? shortAddress : 'Your music launch companion'}</small></div><span className="network-pill">{deploymentEngine === 'pons' ? 'ON ROBINHOOD' : 'ON BASE'}</span></div><div className="command-panel"><small>{authenticated ? 'PRIVY WALLET CONNECTED · BASE' : 'CLANKER V5 · MUSIC TOKEN LAUNCHPAD'}</small><strong>{authenticated ? 'What are we dropping today?' : 'Connect your wallet to start your first drop.'}</strong><div className="suggestions"><button type="button" onClick={() => setCommand('swap 0.1 ETH to USDC')}>Swap ETH → USDC</button><button type="button" onClick={() => {setWalletTab('send');setCommandFeedback('Enter the exact amount and destination address in the Send panel, then review carefully.');}}>Send USDC</button><button type="button" onClick={() => setCommand('Launch a music community token called Afterhours ticker AFTER')}>Launch a music token</button></div></div><form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try: launch a token for my music community" aria-label="Describe your music token launch"/><button aria-label="Run command"></button></form>{commandFeedback && <div className="command-feedback" role="status">{commandFeedback}</div>}{deploymentDraft && <div className="agent-builder"><div className="builder-heading"><strong>New music drop</strong><span>{deploymentEngine === 'pons' ? 'PONS · ROBINHOOD CHAIN' : 'CLANKER V5 · BASE'}</span></div><label>Launch engine<select value={deploymentEngine} onChange={e=>{setDeploymentEngine(e.target.value);setDeploymentStage('draft');setDeploymentError('');setDeploymentTx('');setDeploymentAddress('');}}><option value="clanker">Clanker · Base</option><option value="pons" disabled>Pons · Robinhood Chain (coming soon)</option></select></label><label>Drop name / token name<input value={deploymentDraft.name} onChange={e => updateDraft('name',e.target.value)} maxLength={32}/></label><label>Ticker / symbol<input value={deploymentDraft.symbol} onChange={e => updateDraft('symbol',e.target.value.toUpperCase())} maxLength={10}/></label><label>Description<textarea value={deploymentDraft.description} onChange={e => updateDraft('description',e.target.value)} rows={2} maxLength={500} placeholder="Tell the story behind this music community…"/></label><section className="song-upload-panel"><div className="song-upload-heading"><strong>Attach your original song</strong><span>MP3 · WAV · FLAC / MAX 15 MB</span></div><label>Song title<input value={songTitle} onChange={e => setSongTitle(e.target.value)} maxLength={64} placeholder="Your track title"/></label><label>Artist name<input value={songArtist} onChange={e => setSongArtist(e.target.value)} maxLength={64} placeholder="Artist or creator name"/></label><label className="song-file-picker"><input type="file" accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac" onChange={handleSongSelect} disabled={songUploading || deploymentBusy}/><span>{songUploading ? 'Uploading song…' : songFile ? 'Choose another audio file' : 'Choose audio file'}</span></label>{songPreview && <div className="song-preview"><div><strong>{songFile?.name}</strong><small>{songUrl ? 'Uploaded and attached to this token draft' : 'Local preview'}</small></div><audio controls preload="metadata" src={songPreview}/></div>}<p>Your audio is hosted separately from the token. By uploading, you confirm you own or have permission to distribute it. Token ownership does not grant music copyright or royalty rights.</p></section><div className="artwork-upload-field"><label>Token artwork <span className="optional-label">JPG / PNG · MAX 1 MB</span></label><div className="artwork-upload-control">{imagePreview && <img className="artwork-upload-preview" src={imagePreview} alt="Selected token artwork preview"/>}<label className="artwork-pick-button"><input type="file" accept="image/jpeg,image/png" onChange={handleArtworkSelect} disabled={imageUploading || deploymentBusy}/><span>{imageUploading ? 'Uploading artwork…' : imagePreview ? 'Choose another image' : 'Choose from gallery'}</span></label>{imagePreview && !imageUploading && <span className="artwork-upload-done">UPLOADED</span>}</div>{!imagePreview && <input className="artwork-url-fallback" value={deploymentDraft.image} onChange={e => { updateDraft('image',e.target.value); setImagePreview(''); }} placeholder="Or paste an IPFS / HTTPS image URL"/>}</div><label>Artist or community X URL <span className="optional-label">OPTIONAL</span><input value={deploymentDraft.socialUrl} onChange={e => updateDraft('socialUrl',e.target.value)} placeholder="https://x.com/…"/></label>{deploymentEngine === 'clanker' ? <div className="builder-fees"><label>Buy tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.buyFee} onChange={e => updateDraft('buyFee',e.target.value)}/></label><label>Sell tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.sellFee} onChange={e => updateDraft('sellFee',e.target.value)}/></label></div> : <><div className="pons-engine-note"><strong>pons V2 · Robinhood Chain</strong><span>Native ETH launch · bonding-curve start · supply, launch fee and active configuration are read live from the verified factory before signing.</span><span>Your Privy wallet signs directly on-chain. No private key is sent to Clanktune or Pons.</span><div className="pons-engine-links"><a href="https://ponsfamily.com" target="_blank" rel="noreferrer">Open Pons launchpad ↗</a><a href="https://docs.ponsfamily.com/v2" target="_blank" rel="noreferrer">Integration docs ↗</a></div></div></>}{deploymentError && <p className="builder-error" role="alert">{deploymentError}</p>}{deploymentAddress ? <div className="builder-success"><strong>Drop is live onchain</strong>{songUrl && <div className="launched-song-player"><span>YOUR RELEASE</span><strong>{songTitle || deploymentDraft.name}</strong>{songArtist && <small>{songArtist}</small>}<audio controls preload="metadata" src={songUrl}/></div>}<span>{deploymentAddress}</span><a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/token/' : 'https://basescan.org/token/')+deploymentAddress} target="_blank" rel="noreferrer">View token ↗</a>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View deployment transaction ↗</a>}</div> : deploymentStage === 'uncertain' ? <div className="builder-success builder-uncertain"><strong>Transaction status needs checking</strong><span>{deploymentTx || 'Wallet/RPC submission could not be confirmed.'}</span>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">Check transaction ↗</a>}<p>Do not submit another launch until you confirm whether this transaction succeeded.</p></div> : <><div className="builder-actions"><button type="button" disabled={deploymentBusy || imageUploading || songUploading || deploymentEngine === 'pons' || ['sending','confirming','complete','uncertain'].includes(deploymentStage)} onClick={deployToken}>{deploymentEngine === 'pons' ? 'Pons launch integration pending' : deploymentBusy ? 'Launching…' : 'Launch token'}</button><button type="button" className="builder-cancel" disabled={deploymentBusy} onClick={() => {setDeploymentDraft(null);setDeploymentStage('');setDeploymentError('');setImagePreview('');}}>Cancel</button></div>{deploymentStage === 'sending' || deploymentStage === 'confirming' ? <p className="builder-status">{deploymentStage === 'sending' ? 'Waiting for wallet approval…' : `Transaction submitted. Waiting for ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'} confirmation…`} {deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View transaction</a>}</p> : deploymentStage === 'ready' ? <p className="builder-status">{deploymentEngine === 'pons' ? `Pons launch requires its direct wallet integration before it can be enabled.` : 'Ready to launch. Your wallet will ask you to approve the on-chain transaction.'}</p> : <p className="builder-status">Launching submits a real on-chain transaction after wallet approval. Network and gas fees apply.</p>}</>}</div>}<div className="agent-foot"><span>{authenticated ? `Your wallet signs every launch · ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'}` : 'Connect your wallet to launch your sound'}</span><Sparkles size={14}/></div><div className="window-network"><span/> {deploymentEngine === 'pons' ? 'ROBINHOOD CHAIN' : 'BASE NETWORK'}</div></div><div className="command-page-note"><span className="live-dot"/> PRIVATE KEY NEVER LEAVES YOUR WALLET</div></div>
    </section>
    <footer className="footer section-wrap"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="/">BACK HOME ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
  return <main className="site-shell">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="/studio" onClick={event => { event.preventDefault(); setMenuOpen(false); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/command" onClick={() => setMenuOpen(false)}>Launch Studio</a><a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a><a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => { window.location.href = '/command'; }} disabled={!privyReady}>{authenticated ? 'Launch App' : 'Launch Agent'} </button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>
    <section className="hero section-wrap" id="home">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> MUSIC CULTURE, ON BASE</div><h1>Music has a new home.<br/><em>Onchain.</em></h1><p className="hero-lede">Clanktune brings music culture to Base — a place to discover music-led tokens, launch a community asset, and give every release an onchain home.</p><div className="hero-actions"><button className="secondary-button" onClick={() => scrollTo('market')}>Discover </button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Token Scanner</button></div><div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> MUSIC CULTURE <i/> POWERED BY BASE</div></div>
      <div className="agent-wrap home-command-card"><div className="agent-window"><div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="home-command-art"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><span className="network-pill">ON BASE</span><HomeMusicPlayer/><h2>Music moves.<br/><em>Communities follow.</em></h2><p>A home for music-led communities, with token launches signed directly by your wallet.</p><a className="primary-button" href="/command">Launch App </a></div><div className="agent-foot"><span>CLANKER V5 · ONCHAIN MUSIC LAUNCHES</span><Sparkles size={14}/></div></div><div className="agent-caption"><ShieldCheck size={14}/> Make music. Build community. Own the culture.</div></div>
    </section>
    <section className="tools-section section-wrap" id="tools"><div className="section-heading"><div><div className="eyebrow cyan">LIVE TOOLS</div><h2>Make noise onchain.</h2><p>Discover emerging music communities, explore token activity, and launch a project with your wallet.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} </button></article>)}</div></section>
    <section className="market-section section-wrap" id="market"><div className="market-head"><div><div className="eyebrow cyan">THE SOUND OF ONCHAIN</div><h2>Fresh drops on Base </h2><p>Discover the latest tokens moving through the onchain music scene.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') setShowAll(true);}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} </button></div></div><div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search drops, artists, tokens..." aria-label="Search tokens"/></div>{(marketLoading || marketError) && <div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError}</div>}<div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i} role="button" tabIndex={0} onClick={() => setSelectedToken(token)} onKeyDown={e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedToken(token); } }}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.image ? <img src={token.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><div className="token-card-actions"><button className={watchlist.includes(token.address || token.ticker) ? 'watch-button saved' : 'watch-button'} aria-label={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} title={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} onClick={e => { e.stopPropagation(); toggleWatchlist(token); }}><Sparkles size={13}/></button><span className="hot-pill"><Zap size={10}/> HOT</span></div></div><div className="token-stats token-stats-market"><div><small>Price</small><strong>{token.price}</strong></div><div><small>Market cap</small><strong>{token.marketCap}</strong></div><div className="align-right"><small>24h volume</small><strong>{token.volume}</strong></div></div><div className="token-bottom"><span>24h {token.change}</span><span>{token.date}</span></div></article>)}</div>{nextCursor && <div className="market-load-more"><button type="button" onClick={loadMoreTokens} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more tokens'}</button></div>}{!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">{tab === 'Watchlist' ? 'Your watchlist is empty. Save tokens with the star control on any token card.' : 'No tokens match your search.'}</div>}</section>
    <section className="simple-section section-wrap" id="analyze">
      <div className="eyebrow cyan">TOKEN SCANNER / BASE MAINNET</div>
      <h2>Explore any token.</h2>
      <p className="section-intro">Inspect a Base wallet or token contract. Review ETH balances, contract details, and available token metadata before interacting.</p>
      <form className="analyzer-form" onSubmit={analyzeAddress}>
        <input value={analysisAddress} onChange={e => setAnalysisAddress(e.target.value)} placeholder="Paste a Base wallet or contract address (0x…)" aria-label="Base wallet or contract address"/>
        <button type="submit" disabled={analysisLoading}>{analysisLoading ? 'Scanning…' : 'Scan address'}</button>
      </form>
      {analysisError && <p className="analyzer-error" role="alert">{analysisError}</p>}
      {analysis && <div className="analysis-result">
        <div className="analysis-result-head">
          <div><span className="result-label">ADDRESS TYPE</span><strong>{analysis.type === 'contract' ? 'Smart contract' : 'Wallet address'}</strong></div>
          <span className="network-pill">BASE MAINNET</span>
        </div>
        <div className="analysis-address">{analysis.address}</div>
        <div className="analysis-metrics">
          <div><small>ETH balance</small><strong>{Number(analysis.balanceEth).toFixed(6)} ETH</strong></div>
          <div><small>Transactions sent</small><strong>{Number(analysis.transactionCount || 0).toLocaleString('en-US')}</strong></div>
          {analysis.contract && <div><small>Contract bytecode</small><strong>{Number(analysis.contract.bytecodeBytes || 0).toLocaleString('en-US')} bytes</strong></div>}
          {analysis.token && <>
            <div><small>Token name</small><strong>{analysis.token.name || 'Not available'}</strong></div>
            <div><small>Symbol</small><strong>{analysis.token.symbol || 'Not available'}</strong></div>
            <div><small>Decimals</small><strong>{analysis.token.decimals ?? '—'}</strong></div>
            <div><small>Total supply</small><strong>{analysis.token.totalSupply || 'Not available'}</strong></div>
          </>}
        </div>
        {analysis.token?.market && <div className="scanner-market">
          <div className="scanner-market-head"><strong>Live market snapshot</strong><span>DEXSCREENER · BASE</span></div>
          <div className="scanner-market-grid">
            <div><small>Price</small><strong>{analysis.token.market.priceUsd == null ? '—' : '$' + Number(analysis.token.market.priceUsd).toPrecision(6)}</strong></div>
            <div><small>Liquidity</small><strong>{analysis.token.market.liquidityUsd == null ? '—' : '$' + Number(analysis.token.market.liquidityUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h volume</small><strong>{analysis.token.market.volume24hUsd == null ? '—' : '$' + Number(analysis.token.market.volume24hUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>Market cap / FDV</small><strong>{analysis.token.market.marketCapUsd == null ? '—' : '$' + Number(analysis.token.market.marketCapUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h change</small><strong>{analysis.token.market.change24h == null ? '—' : (analysis.token.market.change24h > 0 ? '+' : '') + Number(analysis.token.market.change24h).toFixed(2) + '%'}</strong></div>
            <div><small>Pool</small><strong>{analysis.token.market.dexId || 'Not available'}</strong></div>
          </div>
          {analysis.token.market.url && <a href={analysis.token.market.url} target="_blank" rel="noreferrer">Open trading pair</a>}
        </div>}
        <a href={analysis.blockExplorer} target="_blank" rel="noreferrer">View address on BaseScan</a>
      </div>}
      <p className="analyzer-disclaimer">READ-ONLY LOOKUP · BASE MAINNET · NO TRANSACTIONS ARE SIGNED</p>
    </section>
    
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="#home">BACK TO TOP ↑</a></footer>
    {selectedToken && <div className="token-modal-backdrop" onClick={() => setSelectedToken(null)}><section className="token-modal" role="dialog" aria-modal="true" aria-label={selectedToken.name + ' release details'} onClick={e => e.stopPropagation()}><button className="token-modal-close" onClick={() => setSelectedToken(null)} aria-label="Close token details"><X size={18}/></button><div className="eyebrow cyan">CLANKTUNE RELEASE</div><div className="token-modal-title"><div className={'token-avatar '+selectedToken.tone}>{selectedToken.image ? <img src={selectedToken.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : selectedToken.symbol}</div><div><h3>{selectedToken.name}</h3><span>{selectedToken.ticker} · BASE</span></div></div>{selectedToken.audioUrl && <div className="release-player"><div className="release-player-copy"><small>NOW PLAYING</small><strong>{selectedToken.trackTitle || selectedToken.name}</strong>{selectedToken.artist && <span>{selectedToken.artist}</span>}</div><audio controls preload="none" src={selectedToken.audioUrl}>Your browser does not support audio playback.</audio></div>}{selectedToken.description && <p className="release-description">{selectedToken.description}</p>}<div className="token-modal-stats"><div><small>Price</small><strong>{selectedToken.price}</strong></div><div><small>Market cap</small><strong>{selectedToken.marketCap}</strong></div><div><small>24h volume</small><strong>{selectedToken.volume}</strong></div><div><small>24h change</small><strong>{selectedToken.change}</strong></div></div><div className="token-modal-address"><small>CONTRACT ADDRESS</small><span>{selectedToken.address || 'Contract address not supplied by market feed'}</span></div><div className="release-links">{selectedToken.address && <><a className="token-modal-link" href={'https://basescan.org/token/'+selectedToken.address} target="_blank" rel="noreferrer">BaseScan</a><a className="token-modal-link" href={'https://www.clanker.world/clanker/'+selectedToken.address} target="_blank" rel="noreferrer">Clanker</a></>}</div><p>Market data may be delayed. Audio is provided by the creator; token ownership does not automatically grant music copyright or royalty rights. Verify contract details before interacting.</p></section></div>}
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}
 + String(symbol).replace(/^\\$/, ''), symbol:String(symbol).slice(0,1).toUpperCase(), image, audioUrl, trackTitle, artist, description, price:money(price), marketCap:money(marketCap), change:change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%', volume:volume === null ? '—' : money(volume), date:parsedDate, address, tone:['mint','silver','peach','violet','purple','blue'][i % 6] };
}
const TOKEN_ADDRESSES = { USDC: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', WETH: '0x4200000000000000000000000000000000000006' };
const UNISWAP_V3 = {
  factory: '0x33128a8fc17869897dce68ed026d694621f6fdfd',
  quoter: '0x3d4e44eb1374240ce5f1b871ab261cd16335b76a',
  router: '0x2626664c2603336e57b271c5c0b26f421741e481',
  weth: '0x4200000000000000000000000000000000000006'
};
const factoryAbi = [{type:'function',name:'getPool',stateMutability:'view',inputs:[{name:'tokenA',type:'address'},{name:'tokenB',type:'address'},{name:'fee',type:'uint24'}],outputs:[{name:'pool',type:'address'}]}];
const quoterAbi = [{type:'function',name:'quoteExactInputSingle',stateMutability:'nonpayable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},{name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksCrossed',type:'uint32'},{name:'gasEstimate',type:'uint256'}]}];
const swapRouterAbi = [{type:'function',name:'exactInputSingle',stateMutability:'payable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},{name:'recipient',type:'address'},{name:'amountIn',type:'uint256'},{name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'}]}];
const wethAbi = [{type:'function',name:'deposit',stateMutability:'payable',inputs:[],outputs:[]}];

const swapRouterNativeOutAbi = [
  {type:'function',name:'multicall',stateMutability:'payable',inputs:[{name:'data',type:'bytes[]'}],outputs:[{name:'results',type:'bytes[]'}]},
  {type:'function',name:'unwrapWETH9',stateMutability:'payable',inputs:[{name:'amountMinimum',type:'uint256'},{name:'recipient',type:'address'}],outputs:[]}
];
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function SwapTokenIcon({ type, symbol }) {
  if (type === 'usdc') return <span className="swap-token-icon usdc" aria-label="USDC logo"><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#2775CA"/><path d="M20 7.5v3.1m0 18.8v3.1M25.7 14.2c-.9-1.1-2.5-1.8-4.8-1.8-3 0-5 1.4-5 3.6 0 5.4 9.8 2.2 9.8 7.6 0 2.2-2 3.9-5.5 3.9-2.5 0-4.5-.8-5.8-2.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"/><path d="M9.7 13.5a12.5 12.5 0 0 0 0 13m20.6 0a12.5 12.5 0 0 0 0-13" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg></span>;
  if (type === 'eth' || type === 'weth') return <span className="swap-token-icon eth" aria-label={type === 'weth' ? 'Wrapped Ether logo' : 'Ethereum logo'}><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#627EEA"/><g fill="#fff"><path d="M20 6.5 10.8 21.1 20 25.3l9.2-4.2L20 6.5Z" opacity=".95"/><path d="m20 27.1-9.2-4.2L20 33.5l9.2-10.6-9.2 4.2Z" opacity=".7"/></g></svg></span>;
  return <span className="swap-coin-symbol">{symbol || '?'}</span>;
}
function SwapCoinPicker({ value, onChange, options, open, setOpen }) {
  const selected = options.find(option => option.value === value) || options[0];
  return <div className="swap-coin-picker">
    <button type="button" className={`swap-coin-trigger ${open ? 'is-open' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
      <SwapTokenIcon type={selected?.icon} symbol={selected?.symbol} />
      <span className="swap-coin-copy"><strong>{selected?.label || 'Select coin'}</strong><small>{selected?.detail || 'Base network'}</small></span>
      <span className="swap-coin-chevron">⌄</span>
    </button>
    {open && <div className="swap-coin-menu">{options.map(option => <button type="button" key={option.value} className={option.value === value ? 'selected' : ''} onClick={() => { onChange(option.value); setOpen(false); }}>
      <SwapTokenIcon type={option.icon} symbol={option.symbol} /><span className="swap-coin-copy"><strong>{option.label}</strong><small>{option.detail || 'Base network'}</small></span>{option.value === value && <span className="swap-coin-check">✓</span>}
    </button>)}</div>}
  </div>;
}

function AudioSpectrum({ audioRef }) {
  const barsRef = useRef([]);
  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return undefined;
    let context, analyser, source, frame = 0, data;
    let disposed = false;
    const setup = () => {
      if (disposed) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!context) {
          context = new AudioContextClass();
          analyser = context.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.82;
          data = new Uint8Array(analyser.frequencyBinCount);
          source = context.createMediaElementSource(audio);
          source.connect(analyser);
          analyser.connect(context.destination);
        }
        if (context.state === 'suspended') context.resume();
        cancelAnimationFrame(frame);
        const draw = () => {
          if (disposed) return;
          analyser.getByteFrequencyData(data);
          const count = barsRef.current.length;
          for (let i = 0; i < count; i++) {
            const bin = Math.min(data.length - 1, Math.floor(Math.pow(i / count, 1.55) * data.length));
            const energy = data[bin] / 255;
            const neighbor = data[Math.min(data.length - 1, bin + 1)] / 255;
            const level = Math.max(0.035, Math.min(1, energy * 0.82 + neighbor * 0.18));
            const bar = barsRef.current[i];
            if (bar) {
              bar.style.transform = 'scaleY(' + (0.08 + level * 0.92) + ')';
              bar.style.opacity = String(0.35 + level * 0.65);
            }
          }
          frame = requestAnimationFrame(draw);
        };
        draw();
      } catch (error) {
        console.warn('Audio visualizer could not connect:', error);
      }
    };
    const stop = () => cancelAnimationFrame(frame);
    audio.addEventListener('play', setup);
    audio.addEventListener('pause', stop);
    audio.addEventListener('ended', stop);
    if (!audio.paused) setup();
    return () => {
      disposed = true;
      stop();
      audio.removeEventListener('play', setup);
      audio.removeEventListener('pause', stop);
      audio.removeEventListener('ended', stop);
      try { source?.disconnect(); analyser?.disconnect(); context?.close(); } catch {}
    };
  }, [audioRef]);
  return <div className="audio-spectrum is-live" role="img" aria-label="Live audio spectrum synchronized to the playing track">
    <div className="spectrum-label"><span><i /> LIVE AUDIO SIGNAL</span><small>CLANKTUNE VISUALIZER</small></div>
    <div className="spectrum-bars">{Array.from({ length: 42 }, (_, i) => <i key={i} ref={el => { barsRef.current[i] = el; }} />)}</div>
    <div className="spectrum-footer"><span>REAL-TIME FREQUENCY</span><span>SYNCED TO TRACK</span></div>
  </div>;
}
function CommandMusicPlayer() {
  const audioRef = useRef(null);
  const [playError, setPlayError] = useState('');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setPlayError('Tap Play to start the music — your browser blocked autoplay.'));
  }, []);
  return <section className="command-music-player">
    <div className="command-music-head"><div><span className="eyebrow">CLANKTUNE RADIO / FEATURED TRACK</span><h2>ClankTune on Base.</h2></div><a href="https://x.com/ClankTune" target="_blank" rel="noreferrer">CLANKTUNE </a></div>
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setPlayError('')} />
    {playError && <p className="command-music-note">{playError}</p>}
  </section>;
}

function HomeMusicPlayer() {
  const audioRef = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setBlocked(true));
  }, []);
  return <div className="home-music-player">
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setBlocked(false)}/>
    {blocked && <p className="command-music-note">Tap Play to start the track. Your browser may block automatic playback with sound.</p>}
  </div>;
}

function VantaBackground() {
  const containerRef = useRef(null);
  useEffect(() => {
    if (!containerRef.current) return undefined;
    let effect;
    try {
      effect = NET({
        el: containerRef.current,
        THREE,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1,
        scaleMobile: 0.62,
        color: 0x9270ff,
        backgroundColor: 0x08070b,
        points: 8,
        maxDistance: 22,
        spacing: 18,
        showDots: true
      });
    } catch (error) {
      console.warn('Clanktune background animation could not start:', error);
    }
    return () => effect?.destroy?.();
  }, []);
  return <div className="vanta-layer" ref={containerRef} aria-hidden="true" />;
}


function musicErrorText(value, fallback) {
  if (typeof value === 'string' && value.trim()) return value;
  if (Array.isArray(value)) return value.map(item => musicErrorText(item, '')).filter(Boolean).join(' · ') || fallback;
  if (value && typeof value === 'object') {
    const detail = value.message || value.detail || value.error || value.msg;
    if (detail) return musicErrorText(detail, fallback);
    try { return JSON.stringify(value); } catch {}
  }
  return fallback;
}

function detectRhythmOnsets(audioBuffer) {
  // Analyze bass, midrange and treble separately so the chart follows more than kick drums.
  const sampleRate = audioBuffer.sampleRate;
  const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, i) => audioBuffer.getChannelData(i));
  const windowSize = 1024;
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * 150 / sampleRate);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * 1200 / sampleRate);
  let low = 0;
  let high = 0;
  let energyBass = 0;
  let energyMid = 0;
  let energyTreble = 0;
  let count = 0;
  const envelopes = { bass: [], mid: [], treble: [] };
  for (let i = 0; i < audioBuffer.length; i++) {
    let sample = 0;
    for (let c = 0; c < channels.length; c++) sample += channels[c][i] || 0;
    sample /= channels.length;
    low += lowAlpha * (sample - low);
    high += highAlpha * (sample - high);
    const bass = low;
    const mid = high - low;
    const treble = sample - high;
    energyBass += bass * bass;
    energyMid += mid * mid;
    energyTreble += treble * treble;
    count++;
    if (count >= windowSize) {
      envelopes.bass.push(Math.sqrt(energyBass / count));
      envelopes.mid.push(Math.sqrt(energyMid / count));
      envelopes.treble.push(Math.sqrt(energyTreble / count));
      energyBass = energyMid = energyTreble = 0;
      count = 0;
    }
  }
  const hopSeconds = windowSize / sampleRate;
  const rawEvents = [];
  const bandConfig = [
    { band: 'bass', lane: 0, floor: 1.65, local: 0.8, gap: 0.19 },
    { band: 'mid', lane: 1, floor: 1.45, local: 0.65, gap: 0.14 },
    { band: 'treble', lane: 3, floor: 1.5, local: 0.7, gap: 0.12 }
  ];
  for (const config of bandConfig) {
    const envelope = envelopes[config.band];
    if (envelope.length < 8) continue;
    const flux = envelope.map((value, i) => i ? Math.max(0, value - envelope[i - 1]) : 0);
    const smooth = flux.map((_, i) => (flux[i - 1] || 0) * 0.25 + flux[i] * 0.5 + (flux[i + 1] || 0) * 0.25);
    const sorted = [...smooth].sort((a, b) => a - b);
    const globalFloor = sorted[Math.floor(sorted.length * 0.55)] || 0;
    const radius = Math.max(2, Math.round(0.5 / hopSeconds));
    const candidates = [];
    for (let i = 2; i < smooth.length - 2; i++) {
      if (smooth[i] < smooth[i - 1] || smooth[i] <= smooth[i + 1]) continue;
      let sum = 0, sumSq = 0, n = 0;
      for (let j = Math.max(0, i - radius); j <= Math.min(smooth.length - 1, i + radius); j++) {
        sum += smooth[j]; sumSq += smooth[j] * smooth[j]; n++;
      }
      const mean = sum / n;
      const deviation = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      const threshold = Math.max(globalFloor * config.floor, mean + deviation * config.local);
      if (smooth[i] > threshold) {
        const lane = config.band === 'bass' ? 0 : config.band === 'mid' ? 1 + (candidates.length % 2) : 3 + (candidates.length % 2);
        candidates.push({ time: i * hopSeconds, lane, band: config.band, strength: smooth[i] });
      }
    }
    const selected = [];
    for (const item of candidates.sort((a, b) => b.strength - a.strength)) {
      if (selected.every(existing => Math.abs(existing.time - item.time) > config.gap)) selected.push(item);
    }
    rawEvents.push(...selected);
  }
  rawEvents.sort((a, b) => a.time - b.time);
  const events = rawEvents.filter(item => item.time > 0.15 && item.time < audioBuffer.duration - 0.1);
  return events.map((event, index) => {
    const chord = events.some((other, otherIndex) => otherIndex !== index &&
      other.band !== event.band && Math.abs(other.time - event.time) <= 0.045);
    return { ...event, kind: chord ? 'chord' : 'tap' };
  });
}

function MusicStudioPage() {
  const audioRef = useRef(null);
  const frameRef = useRef(0);
  const notesRef = useRef([]);
  const noteNodesRef = useRef(new Map());
  const [difficulty, setDifficulty] = useState('Normal');
  const [beatTimes, setBeatTimes] = useState([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [clock, setClock] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [hits, setHits] = useState({ perfect: 0, good: 0, miss: 0 });
  const [lastHit, setLastHit] = useState('READY');
  const [finished, setFinished] = useState(false);
  const laneColors = ['#ff5478', '#ffc34d', '#65df9a', '#54b8ff', '#bd83ff'];
  const keys = ['D', 'F', 'SPACE', 'J', 'K'];
  const approach = 2.2;
  const chart = useMemo(() => {
    const settings = {
      Easy:   { bands: ['bass'], every: { bass: 2 }, minGap: 0.48, chord: false },
      Normal: { bands: ['bass', 'mid'], every: { bass: 1, mid: 3 }, minGap: 0.34, chord: false },
      Hard:   { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 2, treble: 3 }, minGap: 0.23, chord: false },
      Expert: { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 1, treble: 1 }, minGap: 0.14, chord: true }
    }[difficulty];
    const counts = { bass: 0, mid: 0, treble: 0 };
    const candidates = beatTimes.filter(event => {
      if (!settings.bands.includes(event.band)) return false;
      counts[event.band] = (counts[event.band] || 0) + 1;
      return counts[event.band] % (settings.every[event.band] || 1) === 0;
    }).sort((a, b) => a.time - b.time);
    const spaced = [];
    for (const event of candidates) {
      const previous = spaced[spaced.length - 1];
      if (previous && event.time - previous.time < settings.minGap) {
        // Keep the stronger transient when two detected events are too close.
        if ((event.strength || 0) > (previous.strength || 0)) spaced[spaced.length - 1] = event;
        continue;
      }
      spaced.push(event);
    }
    return spaced.map((event, id) => ({
      id, lane: event.lane, time: event.time,
      kind: settings.chord && event.kind === 'chord' ? 'chord' : 'tap',
      band: event.band
    }));
  }, [beatTimes, difficulty]);
  const timing = {
    Easy: { perfect: 0.11, good: 0.31 },
    Normal: { perfect: 0.10, good: 0.27 },
    Hard: { perfect: 0.09, good: 0.23 },
    Expert: { perfect: 0.085, good: 0.20 }
  }[difficulty];
  useEffect(() => {
    let cancelled = false;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setChartError('Audio analysis is not supported in this browser.');
      setChartLoading(false);
      return;
    }
    (async () => {
      try {
        const response = await fetch('/audio/clanktune-featured.mp3');
        if (!response.ok) throw new Error('Could not load the Clanktune soundtrack.');
        const bytes = await response.arrayBuffer();
        const context = new AudioContextClass();
        try {
          const decoded = await context.decodeAudioData(bytes);
          const detected = detectRhythmOnsets(decoded);
          if (!detected.length) throw new Error('No clear beat transients were detected in this track.');
          if (!cancelled) {
            setBeatTimes(detected);
            setChartError('');
          }
        } finally {
          await context.close();
        }
      } catch (error) {
        if (!cancelled) setChartError(error.message || 'Could not analyze the soundtrack.');
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { notesRef.current = chart.map(note => ({ ...note, judged: false })); }, [chart]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => { setPlaying(true); setStarted(true); setFinished(false); };
    const onPause = () => setPlaying(false);
    const onEnded = () => { setPlaying(false); setFinished(true); };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);
  useEffect(() => {
    if (!playing) { cancelAnimationFrame(frameRef.current); return; }
    let lastUiUpdate = 0;
    const tick = (frameTime) => {
      const now = audioRef.current?.currentTime || 0;
      let missed = 0;
      notesRef.current.forEach(note => {
        const node = noteNodesRef.current.get(note.id);
        const remaining = note.time - now;
        if (!note.judged && now - note.time > timing.good) { note.judged = true; missed++; }
        if (node) {
          const visible = !note.judged && remaining <= approach && remaining >= -timing.good;
          node.style.visibility = visible ? 'visible' : 'hidden';
          if (visible) {
            const progress = Math.max(0, Math.min(1, (approach - remaining) / approach));
            const laneHeight = node.parentElement?.clientHeight || 0;
            node.style.transform = 'translate3d(0,' + (progress * laneHeight * 0.86) + 'px,0) translateY(-50%)';
          }
        }
      });
      if (frameTime - lastUiUpdate >= 120) {
        setClock(now);
        lastUiUpdate = frameTime;
      }
      if (missed) {
        setHits(current => ({ ...current, miss: current.miss + missed }));
        setCombo(0);
        setLastHit('MISS');
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [playing, difficulty, timing.good]);
  const resetGame = () => {
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    notesRef.current = chart.map(note => ({ ...note, judged: false }));
    setClock(0); setScore(0); setCombo(0); setBestCombo(0);
    setHits({ perfect: 0, good: 0, miss: 0 });
    setLastHit('READY'); setStarted(false); setFinished(false);
  };
  const startGame = async () => {
    if (finished || started) resetGame();
    const audio = audioRef.current;
    if (!audio) return;
    try { await audio.play(); } catch { setLastHit('TAP PLAY TO START'); }
  };
  const hitLane = (lane) => {
    if (!playing || !audioRef.current || chartLoading) return;
    const now = audioRef.current.currentTime;
    const candidate = notesRef.current
      .filter(note => !note.judged && note.lane === lane)
      .map(note => ({ note, delta: Math.abs(note.time - now) }))
      .filter(item => item.delta <= timing.good)
      .sort((a, b) => a.delta - b.delta)[0];
    if (!candidate) { setLastHit('NO NOTE'); return; }
    candidate.note.judged = true;
    const perfect = candidate.delta <= timing.perfect;
    const points = perfect ? 1000 : 500;
    setScore(value => value + points + Math.min(combo, 50) * 10);
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setBestCombo(best => Math.max(best, nextCombo));
    setHits(current => ({ ...current, [perfect ? 'perfect' : 'good']: current[perfect ? 'perfect' : 'good'] + 1 }));
    setLastHit(perfect ? 'PERFECT' : 'GOOD');
  };
  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const map = { d: 0, f: 1, ' ': 2, j: 3, k: 4 };
      const lane = map[event.key.toLowerCase()];
      if (lane !== undefined) { event.preventDefault(); hitLane(lane); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, combo]);
  const total = hits.perfect + hits.good + hits.miss;
  const accuracy = total ? Math.round(((hits.perfect + hits.good * 0.5) / total) * 100) : 100;
  return <main className="site-shell music-studio-page rhythm-page"><VantaBackground/>
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links"><a href="/">Home</a><a href="/command">Launch Studio</a><a href="/#market">Discover</a></nav>
      <div className="nav-actions"><a className="launch-button" href="/command">Launch App </a></div>
    </header>
    <section className="rhythm-wrap">
      <a className="command-back" href="/">← Back to Clanktune</a>
      <div className="rhythm-heading">
        <span className="eyebrow"><span className="eyebrow-dot"/> CLANKTUNE ARCADE / RHYTHM GAME</span>
        <h1>Feel the beat.<br/><em>Hit the notes.</em></h1>
        <p>A music rhythm challenge powered by Clanktune's original soundtrack. Follow the falling notes, build your combo, and chase a higher score.</p>
      </div>
      <div className="rhythm-toolbar">
        <div><small>TRACK SELECTED</small><strong>ClankTune on Base</strong><small>{chartLoading ? 'ANALYZING AUDIO BEATS…' : chartError ? 'BEAT ANALYSIS ISSUE' : `${chart.length} BASS / MELODY EVENTS DETECTED`}</small></div>
        <label>DIFFICULTY<select value={difficulty} onChange={event => { if (playing) return; setDifficulty(event.target.value); resetGame(); }} disabled={playing}><option>Easy</option><option>Normal</option><option>Hard</option><option>Expert</option></select></label>
        <button type="button" className="rhythm-reset" onClick={resetGame}> <RotateCcw size={14}/> Reset</button>
      </div>
      <div className="rhythm-stats">
        <div><small>SCORE</small><strong>{score.toLocaleString('en-US')}</strong></div>
        <div><small>COMBO</small><strong>{combo}x</strong></div>
        <div><small>ACCURACY</small><strong>{accuracy}%</strong></div>
        <div><small>BEST COMBO</small><strong>{bestCombo}x</strong></div>
      </div>
      <div className="rhythm-game-frame">
        <div className="rhythm-game-top"><span><i/> LIVE RHYTHM SESSION</span><strong>{lastHit}</strong><span>{Math.floor(clock/60).toString().padStart(2,'0')}:{Math.floor(clock%60).toString().padStart(2,'0')}</span></div>
        {chartLoading && <div className="rhythm-analysis-status">Analyzing the original soundtrack to map its real beats…</div>}
        {chartError && <div className="rhythm-analysis-status">{chartError}</div>}
        <div className="rhythm-lanes">
          {keys.map((key, lane) => <div className="rhythm-lane" key={key} style={{'--lane-color':laneColors[lane]}}>
            <div className="rhythm-lane-glow"/>
            {chart.filter(note => note.lane === lane).map(note => <i
              key={note.id}
              className={`rhythm-note ${note.kind === 'chord' ? 'is-chord' : ''} band-${note.band || 'bass'}`}
              ref={node => {
                if (node) noteNodesRef.current.set(note.id, node);
                else noteNodesRef.current.delete(note.id);
              }}
            />)}
            <div className="rhythm-hit-zone"/>
            <button type="button" className="rhythm-hit-button" onPointerDown={event => { event.preventDefault(); hitLane(lane); }} aria-label={'Hit lane '+(lane+1)+', key '+key}><span>{key === 'SPACE' ? '●' : key}</span></button>
          </div>)}
        </div>
        {!playing && <div className="rhythm-overlay">
          <div className="rhythm-overlay-card">
            <span className="eyebrow">CLANKTUNE ORIGINAL SOUNDTRACK</span>
            <h2>{finished ? 'Run complete.' : started ? 'Paused.' : 'Ready to play?'}</h2>
            <p>{finished ? 'Nice run. Reset the track and try to beat your score.' : 'Press the start button, then hit each note as it reaches the glowing line.'}</p>
            <button type="button" className="rhythm-start" onClick={startGame} disabled={chartLoading || !!chartError}><Play size={15} fill="currentColor"/> {chartLoading ? 'Analyzing beats…' : finished || started ? 'Play again' : 'Start game'}</button>
          </div>
        </div>}
        <div className="rhythm-game-bottom"><span>PERFECT <b>{hits.perfect}</b></span><span>GOOD <b>{hits.good}</b></span><span>MISS <b>{hits.miss}</b></span></div>
      </div>
      <div className="rhythm-audio-panel"><div><span className="eyebrow">NOW PLAYING</span><strong>ClankTune on Base</strong><small>Original Clanktune soundtrack</small></div><audio ref={audioRef} src="/audio/clanktune-featured.mp3" controls preload="metadata"/></div>
      <div className="rhythm-help"><strong>HOW TO PLAY</strong><span>Keyboard: D · F · SPACE · J · K</span><span>Mobile: tap the five colored lane buttons</span><span>Hit near the glowing line for PERFECT or GOOD timing.</span></div>
      <footer className="footer"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a href="/command">LAUNCH STUDIO ↑</a></footer>
    </section>
  </main>;
}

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
  const [commandFeedback, setCommandFeedback] = useState('');
  const [deploymentDraft, setDeploymentDraft] = useState(null);
  const [deploymentEngine, setDeploymentEngine] = useState('clanker');
  const [ponsLaunchRequest, setPonsLaunchRequest] = useState(null);
  const [deploymentBusy, setDeploymentBusy] = useState(false);
  const [deploymentStage, setDeploymentStage] = useState('');
  const [deploymentError, setDeploymentError] = useState('');
  const [deploymentTx, setDeploymentTx] = useState('');
  const [deploymentAddress, setDeploymentAddress] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [songUploading, setSongUploading] = useState(false);
  const [songFile, setSongFile] = useState(null);
  const [songPreview, setSongPreview] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketError, setMarketError] = useState('');
  const [analysisAddress, setAnalysisAddress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [selectedToken, setSelectedToken] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  const [walletTab, setWalletTab] = useState('portfolio');
  const [nativeBalance, setNativeBalance] = useState('0');
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [walletTx, setWalletTx] = useState('');
  const [sendAsset, setSendAsset] = useState('ETH');
  const [sendTo, setSendTo] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [tokenContractInput, setTokenContractInput] = useState('');
  const [customToken, setCustomToken] = useState(null);
  const [customTokenBalance, setCustomTokenBalance] = useState('0');
  const [swapTokenIn, setSwapTokenIn] = useState('ETH');
  const [swapInPickerOpen, setSwapInPickerOpen] = useState(false);
  const [swapOutPickerOpen, setSwapOutPickerOpen] = useState(false);
  const [swapTokenOut, setSwapTokenOut] = useState('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
  const [swapAmount, setSwapAmount] = useState('');
  const [swapInMeta, setSwapInMeta] = useState(null);
  const [swapOutMeta, setSwapOutMeta] = useState(null);
  const [swapQuote, setSwapQuote] = useState(null);
  const [swapBusy, setSwapBusy] = useState(false);
  const [swapError, setSwapError] = useState('');
  const [swapTx, setSwapTx] = useState('');
  const [swapSlippage, setSwapSlippage] = useState('1');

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
      setNextCursor(null);
      if (query.trim().length === 1) {
        setTokens([]);
        setMarketError('Type at least 2 characters to search Clanker tokens.');
        setMarketLoading(false);
        return;
      }
      setMarketLoading(true);
      setMarketError('');
      try {
        const params = new URLSearchParams({ chainId: '8453', limit: '20' });
        if (query.trim()) params.set('q', query.trim());
        else if (tab === 'Trending') params.set('view', 'top');
        const response = await fetch('/api/tokens?' + params.toString());
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
        if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
        if (active) {
          setTokens(rows.map(normalizeToken));
          setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
          setMarketError(rows.length ? '' : (query.trim() ? 'No Clanker tokens match your search.' : (payload.error || 'Clanker returned no Base tokens.')));
        }
      } catch (error) {
        if (active) setMarketError(error?.message || 'Live Clanker token data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    const debounce = window.setTimeout(load, query.trim() ? 350 : 0);
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearTimeout(debounce); window.clearInterval(timer); };
  }, [query, tab]);
  const loadMoreTokens = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ chainId: '8453', limit: '20', cursor: nextCursor });
      if (query.trim()) params.set('q', query.trim());
      const response = await fetch('/api/tokens?' + params.toString());
      if (!response.ok) throw new Error('Clanker API returned ' + response.status);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
      if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
      setTokens(current => [...current, ...rows.map(normalizeToken)]);
      setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
    } catch (error) { setMarketError(error?.message || 'Unable to load more Clanker tokens.'); }
    finally { setLoadingMore(false); }
  };
  const filtered = useMemo(() => { const matches = tokens.filter(t => (t.name + ' ' + t.ticker + ' ' + (t.address || '')).toLowerCase().includes(query.toLowerCase())); return tab === 'Watchlist' ? matches.filter(t => watchlist.includes(t.address || t.ticker)) : matches; }, [tokens, query, tab, watchlist]);
  const toggleWatchlist = (token) => { const key = token.address || token.ticker; setWatchlist(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); };
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => {
    e.preventDefault();
    const raw = command.trim();
    if (!raw) return;
    setCommandFeedback('');
    if (!authenticated || !walletAddress) {
      setCommandFeedback('Connect your Privy wallet first. Your commands prepare transactions for your own wallet to approve.');
      return;
    }
    const swapMatch = raw.match(/^(?:swap|trade)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+(?:to|for)\s+([a-z0-9]+)(?:\s+with\s+([0-9]+(?:\.[0-9]+)?)%\s+slippage)?$/i);
    if (swapMatch) {
      const amount = swapMatch[1], fromSymbol = swapMatch[2].toUpperCase(), toSymbol = swapMatch[3].toUpperCase();
      const resolveToken = (symbol) => symbol === 'ETH' ? 'ETH' : TOKEN_ADDRESSES[symbol] || (customToken?.symbol?.toUpperCase() === symbol ? customToken.address : null);
      const from = resolveToken(fromSymbol), to = resolveToken(toSymbol);
      if (!from || !to) { setCommandFeedback('Token not recognized. Supported: ETH, WETH, USDC, or your added custom token.'); return; }
      if (from === to) { setCommandFeedback('Choose two different tokens for this swap.'); return; }
      setSwapTokenIn(from); setSwapTokenOut(to); setSwapAmount(amount);
      if (swapMatch[4] && ['0.1','0.5','1','2'].includes(swapMatch[4])) setSwapSlippage(swapMatch[4]);
      setSwapQuote(null); setSwapError(''); setSwapTx(''); setWalletTab('swap');
      setCommandFeedback('Swap prepared: ' + amount + ' ' + fromSymbol + ' → ' + toSymbol + '. Request a live quote below. Nothing has been signed or sent.');
      setCommand(''); return;
    }
    const sendMatch = raw.match(/^(?:send|transfer)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+to\s+(0x[a-fA-F0-9]{40})$/i);
    if (sendMatch) {
      const amount = sendMatch[1], symbol = sendMatch[2].toUpperCase();
      if (!(symbol === 'ETH' || symbol === 'USDC' || customToken?.symbol?.toUpperCase() === symbol)) {
        setCommandFeedback('Token not recognized for sending. Supported: ETH, USDC, or your added custom ERC-20 token.'); return;
      }
      setSendAsset(symbol === 'ETH' ? 'ETH' : symbol === 'USDC' ? 'USDC' : 'TOKEN');
      setSendAmount(amount); setSendTo(sendMatch[3]); setWalletError(''); setWalletTx(''); setWalletTab('send');
      setCommandFeedback('Transfer prepared: ' + amount + ' ' + symbol + ' to ' + sendMatch[3] + '. Verify the address, then choose Review & send. No transaction has been sent.');
      setCommand(''); return;
    }
    const named = raw.match(/(?:called|named)\s+["']?([^"'(),]+?)["']?(?:\s+(?:ticker|symbol)\s+([A-Za-z0-9]{2,10}))?$/i);
    const pair = raw.match(/(?:deploy|launch)\s+(?:a\s+)?(?:new\s+)?token\s+["']?([^"'(),]+?)["']?\s+\(([A-Za-z0-9]{2,10})\)/i);
    if (!/\b(deploy|launch)\b/i.test(raw)) {
      setCommandFeedback('Try a music token launch, or use the wallet panels to swap assets and send tokens on Base.');
      return;
    }
    const name = (named?.[1] || pair?.[1] || '').trim(), symbol = (named?.[2] || pair?.[2] || '').trim().toUpperCase();
    setImagePreview('');
    setDeploymentDraft({ name: name || 'New Token', initialBuyEth: '0', symbol: symbol || (name ? name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() : 'TOKEN'), description: '', image: '', socialUrl: '', buyFee: '1', sellFee: '1' });
    setDeploymentStage('draft'); setDeploymentError(''); setDeploymentTx(''); setDeploymentAddress('');
    setCommandFeedback('Token launch draft prepared. Complete the details, then launch directly from your wallet.');
    setCommand('');
  };
  const updateDraft = (key, value) => { setDeploymentDraft(current => ({ ...current, [key]: value })); if (deploymentStage === 'ready') setDeploymentStage('draft'); };
  const handleArtworkSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setDeploymentError('Choose a JPG or PNG image.'); return; }
    if (file.size > 1024 * 1024) { setDeploymentError('Artwork must be 1 MB or smaller.'); return; }
    setDeploymentError('');
    setImageUploading(true);
    setImagePreview(URL.createObjectURL(file));
    setDeploymentStage('draft');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload-image', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Artwork upload failed. Check the image upload configuration.');
      updateDraft('image', payload.url);
      notify('Artwork uploaded and ready for launch.');
    } catch (error) {
      setImagePreview('');
      setDeploymentError(error?.message || 'Artwork upload failed.');
    } finally { setImageUploading(false); }
  };
  const handleSongSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/x-flac'];
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowed.includes(file.type) && !['mp3', 'wav', 'flac'].includes(extension)) { setDeploymentError('Choose an MP3, WAV, or FLAC audio file.'); return; }
    if (file.size < 1 || file.size > 15 * 1024 * 1024) { setDeploymentError('Audio file must be 15 MB or smaller.'); return; }
    setDeploymentError(''); setSongUploading(true); setSongFile(file); setSongPreview(URL.createObjectURL(file)); setSongUrl('');
    if (!songTitle) setSongTitle(file.name.replace(/\\.[^.]+$/, '').slice(0, 64));
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/upload-song', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Song upload failed. Check the audio upload configuration.');
      setSongUrl(payload.url); notify('Song uploaded and ready to attach to your token.');
    } catch (error) { setSongPreview(''); setSongFile(null); setDeploymentError(error?.message || 'Song upload failed.'); }
    finally { setSongUploading(false); }
  };
  const makeDeploymentConfig = () => ({
    name: deploymentDraft.name.trim(),
    symbol: deploymentDraft.symbol.trim().toUpperCase(),
    ...(deploymentDraft.image.trim() ? { image: deploymentDraft.image.trim() } : {}),
    metadata: {
      description: [deploymentDraft.description.trim(), songTitle.trim() ? `Track: ${songTitle.trim()}` : '', songArtist.trim() ? `Artist: ${songArtist.trim()}` : '', songUrl ? `Listen: ${songUrl}` : ''].filter(Boolean).join('\n\n'),
      socialMediaUrls: deploymentDraft.socialUrl.trim() ? [{ platform: 'x', url: deploymentDraft.socialUrl.trim() }] : [],
      auditUrls: []
    },
    context: { interface: 'Clanktune', platform: 'Clanktune', messageId: 'Clanktune agent launch', id: 'CLANKTUNE-' + deploymentDraft.symbol.trim().toUpperCase() },
    buyFee: Number(deploymentDraft.buyFee),
    sellFee: Number(deploymentDraft.sellFee)
  });
  const getClankerClient = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before deploying.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    const publicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
    const wallet = createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
    return new Clanker({ wallet, publicClient });
  };
  const simulateDeployment = async () => {
    if (deploymentEngine === 'pons') {
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('simulating');
      try {
        if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before launching on Pons.');
        if (!deploymentDraft?.name.trim() || deploymentDraft.name.trim().length > 64 || !/^[A-Za-z0-9]{2,16}$/.test(deploymentDraft.symbol.trim())) throw new Error('Pons requires a name (max 64 characters) and a ticker of 2–16 letters or numbers.');
        if (deploymentDraft.description.trim().length > 2048) throw new Error('Description must be 2,048 characters or fewer.');
        await connectedWallet.switchChain(4663);
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const [enabled, allowed, fee, configCount] = await Promise.all([
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchEnabled' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'canLaunch', args: [walletAddress] }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchFee' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchConfigCount' })
        ]);
        if (!enabled) throw new Error('Pons V2 is not currently accepting launches.');
        if (!allowed) throw new Error('This wallet is not currently allowlisted to launch on Pons.');
        let configId = -1;
        for (let i = 0; i < Number(configCount); i++) {
          const config = await publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'getLaunchConfig', args: [BigInt(i)] });
          if (config.enabled) { configId = i; break; }
        }
        if (configId < 0) throw new Error('Pons has no enabled launch configuration at the moment.');
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        const salt = keccak256(stringToBytes(walletAddress.toLowerCase() + ':' + Date.now() + ':' + Math.random()));
        const params = {
          name: deploymentDraft.name.trim(), symbol: deploymentDraft.symbol.trim().toUpperCase(),
          logo: deploymentDraft.image.trim(), description: deploymentDraft.description.trim(),
          socials: { twitter: deploymentDraft.socialUrl.trim(), telegram: '', discord: '', website: '', farcaster: '' },
          creatorFeeRecipient: walletAddress, creatorTaxBps: 0, buybackEnabled: false, expectedEconomics: zeroHash, salt
        };
        const { request } = await publicClient.simulateContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchToken', args: [params, BigInt(configId), zeroAddress], account: walletAddress, value: fee });
        setPonsLaunchRequest({ request, fee: fee.toString(), configId, walletAddress });
        setDeploymentStage('ready');
        notify('Pons launch simulation passed. Review the launch fee and sign in your wallet.');
      } catch (error) { setDeploymentStage('draft'); setDeploymentError(error?.shortMessage || error?.message || 'Pons simulation failed.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('simulating');
    try {
      if (!deploymentDraft?.name.trim() || !/^[A-Za-z0-9]{2,10}$/.test(deploymentDraft.symbol.trim())) throw new Error('Enter a token name and a symbol of 2–10 letters or numbers.');
      if (!Number.isFinite(Number(deploymentDraft.buyFee)) || Number(deploymentDraft.buyFee) < 1 || Number(deploymentDraft.buyFee) > 10 || !Number.isFinite(Number(deploymentDraft.sellFee)) || Number(deploymentDraft.sellFee) < 1 || Number(deploymentDraft.sellFee) > 10) throw new Error('Buy and sell tax must each be between 1% and 10%.');
      const clanker = await getClankerClient();
      const result = await clanker.deploySimulate(makeDeploymentConfig(), { account: walletAddress });
      if (result?.error) throw result.error;
      setDeploymentStage('ready');
      notify('Simulation successful. Review the details, then confirm deployment.');
    } catch (error) {
      setDeploymentStage('draft');
      setDeploymentError(error?.shortMessage || error?.message || 'Simulation failed.');
    } finally { setDeploymentBusy(false); }
  };
  const deployToken = async () => {
    if (!deploymentDraft || deploymentBusy || ['sending','confirming','complete','uncertain'].includes(deploymentStage)) return;
    if (deploymentEngine === 'pons') {
      if (!ponsLaunchRequest || ponsLaunchRequest.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) { setDeploymentError('Wallet changed. Run simulation again before signing.'); setDeploymentStage('draft'); return; }
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('sending');
      let submittedHash = '';
      try {
        await connectedWallet.switchChain(4663);
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        submittedHash = await wallet.writeContract(ponsLaunchRequest.request);
        setDeploymentTx(submittedHash); setDeploymentStage('confirming');
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const receipt = await publicClient.waitForTransactionReceipt({ hash: submittedHash });
        if (receipt.status !== 'success') throw new Error('Pons launch transaction reverted. Check the transaction on Robinhood Explorer.');
        const logs = await publicClient.getLogs({ address: PONS_V2_FACTORY, fromBlock: receipt.blockNumber, toBlock: receipt.blockNumber });
        let tokenAddress = '';
        for (const log of logs) {
          try { const decoded = decodeEventLog({ abi: PONS_V2_ABI, data: log.data, topics: log.topics }); if (decoded.eventName === 'TokenLaunched' && decoded.args.deployer?.toLowerCase() === walletAddress.toLowerCase()) { tokenAddress = decoded.args.token; break; } } catch {}
        }
        if (!tokenAddress) throw new Error('Transaction confirmed, but the token address could not be decoded. Open the transaction to verify the launch.');
        setDeploymentAddress(tokenAddress); setDeploymentStage('complete'); setPonsLaunchRequest(null); notify('Token launched successfully on Pons.');
      } catch (error) { setDeploymentStage(submittedHash ? 'uncertain' : 'failed'); setDeploymentError(error?.shortMessage || error?.message || 'Pons deployment failed. Check wallet activity before retrying.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('sending');
    let submittedHash = '';
    let uncertainSend = false;
    try {
      const clanker = await getClankerClient();
      const { txHash, waitForTransaction, error } = await clanker.deploy(makeDeploymentConfig());
      if (error) {
        if (error?.data?.rawName === 'SEND_UNCERTAIN') { uncertainSend = true; throw new Error('Wallet/RPC could not confirm submission. Check your wallet activity before trying again. ' + (error.message || '')); }
        throw error;
      }
      if (txHash) { submittedHash = txHash; setDeploymentTx(txHash); }
      setDeploymentStage('confirming');
      const result = await waitForTransaction();
      if (result?.error) throw result.error;
      setDeploymentAddress(result.address || '');
      setDeploymentStage('complete');
      notify('Drop is live onchain successfully on Base.');
    } catch (error) {
      setDeploymentStage(submittedHash || uncertainSend ? 'uncertain' : 'failed');
      setDeploymentError(error?.shortMessage || error?.message || 'Deployment failed. Check wallet activity before retrying.');
    } finally { setDeploymentBusy(false); }
  };
  const analyzeAddress = async (e) => {
    e.preventDefault();
    setAnalysis(null); setAnalysisError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(analysisAddress.trim())) { setAnalysisError('Enter a valid wallet or contract address.'); return; }
    setAnalysisLoading(true);
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: analysisAddress.trim() }) });
      const contentType = response.headers.get('content-type') || '';
      const responseText = await response.text();
      let data;
      if (contentType.toLowerCase().includes('application/json')) {
        try { data = JSON.parse(responseText); }
        catch { throw new Error('Address analysis returned an invalid JSON response. Please try again.'); }
      } else {
        throw new Error(response.status === 404
          ? 'Address analysis API is not available on this deployment yet. Please try again shortly.'
          : 'Address analysis service returned a webpage instead of data. Please try again shortly.');
      }
      if (!response.ok) throw new Error(data?.error || 'Address analysis failed.');
      setAnalysis(data);
    } catch (error) { setAnalysisError(error.message || 'Unable to analyze this address.'); }
    finally { setAnalysisLoading(false); }
  };

  const basePublicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
  const loadWalletPortfolio = async () => {
    if (!walletAddress) return;
    setWalletError('');
    try {
      const balance = await basePublicClient.getBalance({ address: walletAddress });
      setNativeBalance(formatEther(balance));
      if (customToken?.address) {
        const [raw, decimals] = await Promise.all([
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] }),
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'decimals' })
        ]);
        setCustomTokenBalance(formatUnits(raw, decimals));
      }
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Unable to load wallet balances.'); }
  };
  useEffect(() => { if (authenticated && walletAddress) loadWalletPortfolio(); }, [authenticated, walletAddress, customToken?.address]);
  const walletClientForAction = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect your Privy wallet first.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    return createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
  };
  const addPortfolioToken = async () => {
    setWalletError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(tokenContractInput.trim())) { setWalletError('Enter a valid ERC-20 contract address.'); return; }
    setWalletBusy(true);
    try {
      const address = tokenContractInput.trim();
      const [symbol, decimals] = await Promise.all([
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
      ]);
      setCustomToken({ address, symbol, decimals: Number(decimals) });
      setTokenContractInput('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Could not read this ERC-20 token.'); }
    finally { setWalletBusy(false); }
  };
  const sendWalletAsset = async (event) => {
    event.preventDefault();
    setWalletError(''); setWalletTx('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(sendTo.trim())) { setWalletError('Enter a valid destination address.'); return; }
    if (!sendAmount || !Number.isFinite(Number(sendAmount)) || Number(sendAmount) <= 0) { setWalletError('Enter an amount greater than zero.'); return; }
    if (!window.confirm('Review the destination and amount carefully. Continue to your wallet for transaction approval?')) return;
    setWalletBusy(true);
    try {
      const walletClient = await walletClientForAction();
      let hash;
      if (sendAsset === 'ETH') {
        hash = await walletClient.sendTransaction({ account: walletAddress, to: sendTo.trim(), value: parseEther(sendAmount) });
      } else {
        const token = sendAsset === 'USDC' ? { address: TOKEN_ADDRESSES.USDC, decimals: 6 } : sendAsset === 'WETH' ? { address: TOKEN_ADDRESSES.WETH, decimals: 18 } : customToken;
        if (!token) throw new Error('Add an ERC-20 token contract first.');
        const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [sendTo.trim(), parseUnits(sendAmount, token.decimals)] });
        hash = await walletClient.sendTransaction({ account: walletAddress, to: token.address, data });
      }
      setWalletTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      await loadWalletPortfolio();
      notify('Transfer confirmed on Base.');
      setSendAmount('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Transfer failed. Check your wallet activity before retrying.'); }
    finally { setWalletBusy(false); }
  };
  const resolveSwapToken = async (value) => {
    const address = value === 'ETH' ? UNISWAP_V3.weth : value.trim().toLowerCase();
    if (!/^0x[a-f0-9]{40}$/.test(address)) throw new Error('Enter a valid ERC-20 token address.');
    const [symbol, decimals] = await Promise.all([
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
    ]);
    return { address, symbol: String(symbol), decimals: Number(decimals), native: value === 'ETH' };
  };
  const getSwapQuote = async (event) => {
    event?.preventDefault();
    setSwapError(''); setSwapQuote(null); setSwapTx('');
    if (!authenticated || !walletAddress) { setSwapError('Connect your Privy wallet first.'); return; }
    if (!swapAmount || !Number.isFinite(Number(swapAmount)) || Number(swapAmount) <= 0) { setSwapError('Enter an amount greater than zero.'); return; }
    if (!/^(0\.1|0\.5|1|2)$/.test(swapSlippage)) { setSwapError('Choose a slippage setting between 0.1% and 2%.'); return; }
    setSwapBusy(true);
    try {
      const [input, output] = await Promise.all([resolveSwapToken(swapTokenIn), resolveSwapToken(swapTokenOut)]);
      if (input.address === output.address) throw new Error('Choose two different tokens.');
      const amountIn = parseUnits(swapAmount, input.decimals);
      const inputBalance = input.native
        ? await basePublicClient.getBalance({ address: walletAddress })
        : await basePublicClient.readContract({ address: input.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] });
      if (inputBalance < amountIn) {
        const available = formatUnits(inputBalance, input.decimals);
        throw new Error(`Insufficient ${input.symbol} balance. Available: ${Number(available).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${input.symbol}.`);
      }
      const fees = [500, 3000, 10000];
      const candidates = await Promise.all(fees.map(async fee => {
        try {
          const pool = await basePublicClient.readContract({ address: UNISWAP_V3.factory, abi: factoryAbi, functionName: 'getPool', args: [input.address, output.address, fee] });
          if (!pool || pool === '0x0000000000000000000000000000000000000000') return null;
          const result = await basePublicClient.readContract({ address: UNISWAP_V3.quoter, abi: quoterAbi, functionName: 'quoteExactInputSingle', args: [{ tokenIn: input.address, tokenOut: output.address, amountIn, fee, sqrtPriceLimitX96: 0n }] });
          return { fee, amountOut: result[0], gasEstimate: result[3] };
        } catch { return null; }
      }));
      const best = candidates.filter(Boolean).sort((a,b) => a.amountOut > b.amountOut ? -1 : 1)[0];
      if (!best) throw new Error('No direct Uniswap v3 pool with liquidity was found for this pair on Base.');
      const minOut = best.amountOut * BigInt(Math.round((100 - Number(swapSlippage)) * 100)) / 10000n;
      setSwapInMeta(input); setSwapOutMeta(output);
      setSwapQuote({ ...best, amountIn, minOut, expected: formatUnits(best.amountOut, output.decimals), minimum: formatUnits(minOut, output.decimals) });
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Unable to get a Uniswap quote.'); }
    finally { setSwapBusy(false); }
  };
  const executeSwap = async () => {
    if (!swapQuote || !swapInMeta || !swapOutMeta) return;
    if (!window.confirm('Review the swap in your Privy wallet. Continue?')) return;
    setSwapBusy(true); setSwapError(''); setSwapTx('');
    try {
      const walletClient = await walletClientForAction();
      if (swapInMeta.native) {
        const wrapHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: UNISWAP_V3.weth, abi: wethAbi, functionName: 'deposit', value: swapQuote.amountIn });
        await basePublicClient.waitForTransactionReceipt({ hash: wrapHash });
      }
      const allowance = await basePublicClient.readContract({ address: swapInMeta.address, abi: erc20Abi, functionName: 'allowance', args: [walletAddress, UNISWAP_V3.router] });
      if (allowance < swapQuote.amountIn) {
        const approvalHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: swapInMeta.address, abi: erc20Abi, functionName: 'approve', args: [UNISWAP_V3.router, swapQuote.amountIn] });
        await basePublicClient.waitForTransactionReceipt({ hash: approvalHash });
      }
      const swapParams = { tokenIn: swapInMeta.address, tokenOut: swapOutMeta.address, fee: swapQuote.fee, recipient: swapOutMeta.native ? UNISWAP_V3.router : walletAddress, amountIn: swapQuote.amountIn, amountOutMinimum: swapQuote.minOut, sqrtPriceLimitX96: 0n };
      let hash;
      if (swapOutMeta.native) {
        const swapCall = encodeFunctionData({ abi: swapRouterAbi, functionName: 'exactInputSingle', args: [swapParams] });
        const unwrapCall = encodeFunctionData({ abi: swapRouterNativeOutAbi, functionName: 'unwrapWETH9', args: [swapQuote.minOut, walletAddress] });
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router,
          abi: swapRouterNativeOutAbi, functionName: 'multicall', args: [[swapCall, unwrapCall]]
        });
      } else {
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router, abi: swapRouterAbi, functionName: 'exactInputSingle',
          args: [swapParams]
        });
      }
      setSwapTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      setSwapQuote(null); setSwapAmount('');
      await loadWalletPortfolio();
      notify('Uniswap swap confirmed on Base.');
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Swap failed. Check wallet activity before retrying.'); }
    finally { setSwapBusy(false); }
  };
  const isLegalPage = (window.location.pathname === '/legal' || window.location.pathname === '/legal/');
  if (isLegalPage) return <LegalPage />;
  const isMusicStudioPage = (window.location.pathname === '/studio' || window.location.pathname === '/studio/');
  if (isMusicStudioPage) return <MusicStudioPage />;
  const isCommandPage = (window.location.pathname === '/command' || window.location.pathname === '/command/');
  if (isCommandPage) return <main className="site-shell command-page">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links command-nav"><a href="/">Home</a><a href="/studio" onClick={event => { event.preventDefault(); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/#market">Discover</a><a href="/#analyze">Analyze</a></nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? notify('Wallet connected on Base.') : login()} disabled={!privyReady}>{authenticated ? 'Wallet Connected' : 'Connect Wallet'} </button></div>
    </header>
    <section className="command-page-main">
      <div className="command-page-intro"><a href="/" className="command-back">← Back to Clanktune</a><div className="eyebrow"><span className="eyebrow-dot"/> TOKEN LAUNCH / BASE MAINNET</div><h1>Launch<br/><em>Studio.</em></h1><p>Turn your music community into an onchain drop. Set your token identity, connect your wallet, and launch through Clanker on Base.</p><div className="command-trust"><ShieldCheck size={14}/> Your wallet signs every on-chain transaction.</div></div>
      <div className="command-workspace">
        <CommandMusicPlayer/>
        <section className="wallet-dashboard">
          <div className="wallet-dash-head"><div><span className="eyebrow">PRIVY EMBEDDED WALLET</span><h2>Wallet <em>overview.</em></h2></div><button type="button" className="wallet-refresh" disabled={!authenticated || walletBusy} onClick={loadWalletPortfolio}>↻ Refresh</button></div>
          {!authenticated ? <div className="wallet-connect-prompt"><p>Connect your wallet to manage the ETH and tokens behind your next onchain release.</p><button type="button" className="launch-button" onClick={login}>Connect wallet </button></div> : <>
            <div className="wallet-address-card"><small>YOUR BASE ADDRESS</small><strong>{walletAddress}</strong><div><button type="button" onClick={() => {navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy address</button><a href={'https://basescan.org/address/'+walletAddress} target="_blank" rel="noreferrer">View on BaseScan ↗</a></div></div>
            <div className="wallet-balance-grid"><div><small>BASE ETH BALANCE</small><strong>{Number(nativeBalance).toFixed(6)} ETH</strong><span>Native asset · Base</span></div>{customToken && <div><small>{customToken.symbol} BALANCE</small><strong>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})} {customToken.symbol}</strong><span>ERC-20 · Base</span></div>}</div>
            <div className="wallet-tabs"><button className={walletTab==='portfolio'?'active':''} onClick={()=>setWalletTab('portfolio')}>Portfolio</button><button className={walletTab==='receive'?'active':''} onClick={()=>setWalletTab('receive')}>Receive</button><button className={walletTab==='send'?'active':''} onClick={()=>setWalletTab('send')}>Send</button><button className={walletTab==='swap'?'active':''} onClick={()=>setWalletTab('swap')}>Swap</button></div>
            {walletTab==='portfolio' && <div className="wallet-tab-panel"><div className="wallet-asset-row"><span className="wallet-coin">Ξ</span><div><strong>Ethereum</strong><small>ETH · Base</small></div><b>{Number(nativeBalance).toFixed(6)} ETH</b></div>{customToken && <div className="wallet-asset-row"><span className="wallet-coin token-coin">{customToken.symbol.slice(0,2)}</span><div><strong>{customToken.symbol}</strong><small>{customToken.address.slice(0,8)}…{customToken.address.slice(-6)}</small></div><b>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})}</b></div>}<div className="wallet-add-token"><input value={tokenContractInput} onChange={e=>setTokenContractInput(e.target.value)} placeholder="Add ERC-20 contract address"/><button type="button" onClick={addPortfolioToken} disabled={walletBusy}>Add token</button></div><small className="wallet-footnote">ETH balance is read directly from Base. Add an ERC-20 contract to inspect its balance. Token prices and total USD valuation are not yet available in this wallet view.</small></div>}
            {walletTab==='receive' && <div className="wallet-tab-panel wallet-receive"><img alt="Wallet address QR code" src={'https://api.qrserver.com/v1/create-qr-code/?size=168x168&data='+encodeURIComponent(walletAddress)}/><div><strong>Receive on Base</strong><p>Send only Base-compatible assets to this address. Sending assets on another network may result in permanent loss.</p><button type="button" onClick={()=>{navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy wallet address</button></div></div>}
            {walletTab==='send' && <form className="wallet-tab-panel wallet-send" onSubmit={sendWalletAsset}><label>Asset<select value={sendAsset} onChange={e=>setSendAsset(e.target.value)}><option value="ETH">ETH</option><option value="USDC">USDC</option><option value="WETH">WETH</option>{customToken && <option value="TOKEN">{customToken.symbol}</option>}</select></label><label>Recipient address<input value={sendTo} onChange={e=>setSendTo(e.target.value)} placeholder="0x…" autoComplete="off"/></label><label>Amount<input value={sendAmount} onChange={e=>setSendAmount(e.target.value)} placeholder="0.00" inputMode="decimal"/></label><button type="submit" disabled={walletBusy}>{walletBusy?'Waiting for wallet…':'Review & send'}</button><small>Transactions are signed by your Privy wallet. Network: Base mainnet.</small></form>}
            {walletTab==='swap' && <div className="wallet-tab-panel wallet-swap wallet-swap-form">
              <div className="swap-heading"><span className="swap-mark">⇄</span><div><strong>Swap on Base</strong><small>UNISWAP V3 · DIRECT ON-CHAIN ROUTING</small></div></div>
              <form onSubmit={getSwapQuote}>
                <label>Pay with
                  <SwapCoinPicker
                    value={swapTokenIn}
                    open={swapInPickerOpen}
                    setOpen={setSwapInPickerOpen}
                    onChange={value => { setSwapTokenIn(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Receive
                  <SwapCoinPicker
                    value={swapTokenOut}
                    open={swapOutPickerOpen}
                    setOpen={setSwapOutPickerOpen}
                    onChange={value => { setSwapTokenOut(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Amount<input value={swapAmount} onChange={e=>{setSwapAmount(e.target.value);setSwapQuote(null);}} placeholder="0.00" inputMode="decimal"/></label>
                <label>Slippage<select value={swapSlippage} onChange={e=>setSwapSlippage(e.target.value)}><option value="0.1">0.1%</option><option value="0.5">0.5%</option><option value="1">1.0%</option><option value="2">2.0%</option></select></label>
                <button type="submit" disabled={swapBusy || !authenticated}>{swapBusy?'Fetching quote…':'Get swap quote'}</button>
              </form>
              {swapQuote && <div className="swap-quote"><div><small>ESTIMATED RECEIVE</small><strong>{Number(swapQuote.expected).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</strong></div><p>Minimum received: {Number(swapQuote.minimum).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</p><p>Uniswap v3 fee tier: {(swapQuote.fee/10000).toFixed(2)}% · Slippage: {swapSlippage}%</p><button type="button" onClick={executeSwap} disabled={swapBusy}>{swapBusy?'Confirming…':'Approve & swap'}</button></div>}
              <small>Direct single-pool Uniswap v3 swaps on Base. ETH input is wrapped to WETH first. Token approvals are limited to the quoted amount. Review every wallet prompt.</small>
              {swapError && <p className="wallet-error" role="alert">{swapError}</p>}
              {swapTx && <p className="wallet-tx">Swap transaction: <a href={'https://basescan.org/tx/'+swapTx} target="_blank" rel="noreferrer">{swapTx.slice(0,12)}…{swapTx.slice(-8)} ↗</a></p>}
            </div>}
            {walletError && <p className="wallet-error" role="alert">{walletError}</p>}{walletTx && <p className="wallet-tx">Transaction: <a href={'https://basescan.org/tx/'+walletTx} target="_blank" rel="noreferrer">{walletTx.slice(0,12)}…{walletTx.slice(-8)} ↗</a></p>}
          </>}
        </section>
        <div className="agent-window"><div className="window-bar"><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="agent-greeting"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><div><strong>{authenticated ? 'Wallet connected' : 'Welcome to Clanktune.'}</strong><small>{authenticated ? shortAddress : 'Your music launch companion'}</small></div><span className="network-pill">{deploymentEngine === 'pons' ? 'ON ROBINHOOD' : 'ON BASE'}</span></div><div className="command-panel"><small>{authenticated ? 'PRIVY WALLET CONNECTED · BASE' : 'CLANKER V5 · MUSIC TOKEN LAUNCHPAD'}</small><strong>{authenticated ? 'What are we dropping today?' : 'Connect your wallet to start your first drop.'}</strong><div className="suggestions"><button type="button" onClick={() => setCommand('swap 0.1 ETH to USDC')}>Swap ETH → USDC</button><button type="button" onClick={() => {setWalletTab('send');setCommandFeedback('Enter the exact amount and destination address in the Send panel, then review carefully.');}}>Send USDC</button><button type="button" onClick={() => setCommand('Launch a music community token called Afterhours ticker AFTER')}>Launch a music token</button></div></div><form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try: launch a token for my music community" aria-label="Describe your music token launch"/><button aria-label="Run command"></button></form>{commandFeedback && <div className="command-feedback" role="status">{commandFeedback}</div>}{deploymentDraft && <div className="agent-builder"><div className="builder-heading"><strong>New music drop</strong><span>{deploymentEngine === 'pons' ? 'PONS · ROBINHOOD CHAIN' : 'CLANKER V5 · BASE'}</span></div><label>Launch engine<select value={deploymentEngine} onChange={e=>{setDeploymentEngine(e.target.value);setDeploymentStage('draft');setDeploymentError('');setDeploymentTx('');setDeploymentAddress('');}}><option value="clanker">Clanker · Base</option><option value="pons" disabled>Pons · Robinhood Chain (coming soon)</option></select></label><label>Drop name / token name<input value={deploymentDraft.name} onChange={e => updateDraft('name',e.target.value)} maxLength={32}/></label><label>Ticker / symbol<input value={deploymentDraft.symbol} onChange={e => updateDraft('symbol',e.target.value.toUpperCase())} maxLength={10}/></label><label>Description<textarea value={deploymentDraft.description} onChange={e => updateDraft('description',e.target.value)} rows={2} maxLength={500} placeholder="Tell the story behind this music community…"/></label><section className="song-upload-panel"><div className="song-upload-heading"><strong>Attach your original song</strong><span>MP3 · WAV · FLAC / MAX 15 MB</span></div><label>Song title<input value={songTitle} onChange={e => setSongTitle(e.target.value)} maxLength={64} placeholder="Your track title"/></label><label>Artist name<input value={songArtist} onChange={e => setSongArtist(e.target.value)} maxLength={64} placeholder="Artist or creator name"/></label><label className="song-file-picker"><input type="file" accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac" onChange={handleSongSelect} disabled={songUploading || deploymentBusy}/><span>{songUploading ? 'Uploading song…' : songFile ? 'Choose another audio file' : 'Choose audio file'}</span></label>{songPreview && <div className="song-preview"><div><strong>{songFile?.name}</strong><small>{songUrl ? 'Uploaded and attached to this token draft' : 'Local preview'}</small></div><audio controls preload="metadata" src={songPreview}/></div>}<p>Your audio is hosted separately from the token. By uploading, you confirm you own or have permission to distribute it. Token ownership does not grant music copyright or royalty rights.</p></section><div className="artwork-upload-field"><label>Token artwork <span className="optional-label">JPG / PNG · MAX 1 MB</span></label><div className="artwork-upload-control">{imagePreview && <img className="artwork-upload-preview" src={imagePreview} alt="Selected token artwork preview"/>}<label className="artwork-pick-button"><input type="file" accept="image/jpeg,image/png" onChange={handleArtworkSelect} disabled={imageUploading || deploymentBusy}/><span>{imageUploading ? 'Uploading artwork…' : imagePreview ? 'Choose another image' : 'Choose from gallery'}</span></label>{imagePreview && !imageUploading && <span className="artwork-upload-done">UPLOADED</span>}</div>{!imagePreview && <input className="artwork-url-fallback" value={deploymentDraft.image} onChange={e => { updateDraft('image',e.target.value); setImagePreview(''); }} placeholder="Or paste an IPFS / HTTPS image URL"/>}</div><label>Artist or community X URL <span className="optional-label">OPTIONAL</span><input value={deploymentDraft.socialUrl} onChange={e => updateDraft('socialUrl',e.target.value)} placeholder="https://x.com/…"/></label>{deploymentEngine === 'clanker' ? <div className="builder-fees"><label>Buy tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.buyFee} onChange={e => updateDraft('buyFee',e.target.value)}/></label><label>Sell tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.sellFee} onChange={e => updateDraft('sellFee',e.target.value)}/></label></div> : <><div className="pons-engine-note"><strong>pons V2 · Robinhood Chain</strong><span>Native ETH launch · bonding-curve start · supply, launch fee and active configuration are read live from the verified factory before signing.</span><span>Your Privy wallet signs directly on-chain. No private key is sent to Clanktune or Pons.</span><div className="pons-engine-links"><a href="https://ponsfamily.com" target="_blank" rel="noreferrer">Open Pons launchpad ↗</a><a href="https://docs.ponsfamily.com/v2" target="_blank" rel="noreferrer">Integration docs ↗</a></div></div></>}{deploymentError && <p className="builder-error" role="alert">{deploymentError}</p>}{deploymentAddress ? <div className="builder-success"><strong>Drop is live onchain</strong>{songUrl && <div className="launched-song-player"><span>YOUR RELEASE</span><strong>{songTitle || deploymentDraft.name}</strong>{songArtist && <small>{songArtist}</small>}<audio controls preload="metadata" src={songUrl}/></div>}<span>{deploymentAddress}</span><a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/token/' : 'https://basescan.org/token/')+deploymentAddress} target="_blank" rel="noreferrer">View token ↗</a>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View deployment transaction ↗</a>}</div> : deploymentStage === 'uncertain' ? <div className="builder-success builder-uncertain"><strong>Transaction status needs checking</strong><span>{deploymentTx || 'Wallet/RPC submission could not be confirmed.'}</span>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">Check transaction ↗</a>}<p>Do not submit another launch until you confirm whether this transaction succeeded.</p></div> : <><div className="builder-actions"><button type="button" disabled={deploymentBusy || imageUploading || songUploading || deploymentEngine === 'pons' || ['sending','confirming','complete','uncertain'].includes(deploymentStage)} onClick={deployToken}>{deploymentEngine === 'pons' ? 'Pons launch integration pending' : deploymentBusy ? 'Launching…' : 'Launch token'}</button><button type="button" className="builder-cancel" disabled={deploymentBusy} onClick={() => {setDeploymentDraft(null);setDeploymentStage('');setDeploymentError('');setImagePreview('');}}>Cancel</button></div>{deploymentStage === 'sending' || deploymentStage === 'confirming' ? <p className="builder-status">{deploymentStage === 'sending' ? 'Waiting for wallet approval…' : `Transaction submitted. Waiting for ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'} confirmation…`} {deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View transaction</a>}</p> : deploymentStage === 'ready' ? <p className="builder-status">{deploymentEngine === 'pons' ? `Pons launch requires its direct wallet integration before it can be enabled.` : 'Ready to launch. Your wallet will ask you to approve the on-chain transaction.'}</p> : <p className="builder-status">Launching submits a real on-chain transaction after wallet approval. Network and gas fees apply.</p>}</>}</div>}<div className="agent-foot"><span>{authenticated ? `Your wallet signs every launch · ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'}` : 'Connect your wallet to launch your sound'}</span><Sparkles size={14}/></div><div className="window-network"><span/> {deploymentEngine === 'pons' ? 'ROBINHOOD CHAIN' : 'BASE NETWORK'}</div></div><div className="command-page-note"><span className="live-dot"/> PRIVATE KEY NEVER LEAVES YOUR WALLET</div></div>
    </section>
    <footer className="footer section-wrap"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="/">BACK HOME ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
  return <main className="site-shell">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="/studio" onClick={event => { event.preventDefault(); setMenuOpen(false); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/command" onClick={() => setMenuOpen(false)}>Launch Studio</a><a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a><a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => { window.location.href = '/command'; }} disabled={!privyReady}>{authenticated ? 'Launch App' : 'Launch Agent'} </button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>
    <section className="hero section-wrap" id="home">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> MUSIC CULTURE, ON BASE</div><h1>Music has a new home.<br/><em>Onchain.</em></h1><p className="hero-lede">Clanktune brings music culture to Base — a place to discover music-led tokens, launch a community asset, and give every release an onchain home.</p><div className="hero-actions"><button className="secondary-button" onClick={() => scrollTo('market')}>Discover </button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Token Scanner</button></div><div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> MUSIC CULTURE <i/> POWERED BY BASE</div></div>
      <div className="agent-wrap home-command-card"><div className="agent-window"><div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="home-command-art"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><span className="network-pill">ON BASE</span><HomeMusicPlayer/><h2>Music moves.<br/><em>Communities follow.</em></h2><p>A home for music-led communities, with token launches signed directly by your wallet.</p><a className="primary-button" href="/command">Launch App </a></div><div className="agent-foot"><span>CLANKER V5 · ONCHAIN MUSIC LAUNCHES</span><Sparkles size={14}/></div></div><div className="agent-caption"><ShieldCheck size={14}/> Make music. Build community. Own the culture.</div></div>
    </section>
    <section className="tools-section section-wrap" id="tools"><div className="section-heading"><div><div className="eyebrow cyan">LIVE TOOLS</div><h2>Make noise onchain.</h2><p>Discover emerging music communities, explore token activity, and launch a project with your wallet.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} </button></article>)}</div></section>
    <section className="market-section section-wrap" id="market"><div className="market-head"><div><div className="eyebrow cyan">THE SOUND OF ONCHAIN</div><h2>Fresh drops on Base </h2><p>Discover the latest tokens moving through the onchain music scene.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') setShowAll(true);}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} </button></div></div><div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search drops, artists, tokens..." aria-label="Search tokens"/></div>{(marketLoading || marketError) && <div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError}</div>}<div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i} role="button" tabIndex={0} onClick={() => setSelectedToken(token)} onKeyDown={e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedToken(token); } }}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.image ? <img src={token.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><div className="token-card-actions"><button className={watchlist.includes(token.address || token.ticker) ? 'watch-button saved' : 'watch-button'} aria-label={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} title={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} onClick={e => { e.stopPropagation(); toggleWatchlist(token); }}><Sparkles size={13}/></button><span className="hot-pill"><Zap size={10}/> HOT</span></div></div><div className="token-stats token-stats-market"><div><small>Price</small><strong>{token.price}</strong></div><div><small>Market cap</small><strong>{token.marketCap}</strong></div><div className="align-right"><small>24h volume</small><strong>{token.volume}</strong></div></div><div className="token-bottom"><span>24h {token.change}</span><span>{token.date}</span></div></article>)}</div>{nextCursor && <div className="market-load-more"><button type="button" onClick={loadMoreTokens} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more tokens'}</button></div>}{!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">{tab === 'Watchlist' ? 'Your watchlist is empty. Save tokens with the star control on any token card.' : 'No tokens match your search.'}</div>}</section>
    <section className="simple-section section-wrap" id="analyze">
      <div className="eyebrow cyan">TOKEN SCANNER / BASE MAINNET</div>
      <h2>Explore any token.</h2>
      <p className="section-intro">Inspect a Base wallet or token contract. Review ETH balances, contract details, and available token metadata before interacting.</p>
      <form className="analyzer-form" onSubmit={analyzeAddress}>
        <input value={analysisAddress} onChange={e => setAnalysisAddress(e.target.value)} placeholder="Paste a Base wallet or contract address (0x…)" aria-label="Base wallet or contract address"/>
        <button type="submit" disabled={analysisLoading}>{analysisLoading ? 'Scanning…' : 'Scan address'}</button>
      </form>
      {analysisError && <p className="analyzer-error" role="alert">{analysisError}</p>}
      {analysis && <div className="analysis-result">
        <div className="analysis-result-head">
          <div><span className="result-label">ADDRESS TYPE</span><strong>{analysis.type === 'contract' ? 'Smart contract' : 'Wallet address'}</strong></div>
          <span className="network-pill">BASE MAINNET</span>
        </div>
        <div className="analysis-address">{analysis.address}</div>
        <div className="analysis-metrics">
          <div><small>ETH balance</small><strong>{Number(analysis.balanceEth).toFixed(6)} ETH</strong></div>
          <div><small>Transactions sent</small><strong>{Number(analysis.transactionCount || 0).toLocaleString('en-US')}</strong></div>
          {analysis.contract && <div><small>Contract bytecode</small><strong>{Number(analysis.contract.bytecodeBytes || 0).toLocaleString('en-US')} bytes</strong></div>}
          {analysis.token && <>
            <div><small>Token name</small><strong>{analysis.token.name || 'Not available'}</strong></div>
            <div><small>Symbol</small><strong>{analysis.token.symbol || 'Not available'}</strong></div>
            <div><small>Decimals</small><strong>{analysis.token.decimals ?? '—'}</strong></div>
            <div><small>Total supply</small><strong>{analysis.token.totalSupply || 'Not available'}</strong></div>
          </>}
        </div>
        {analysis.token?.market && <div className="scanner-market">
          <div className="scanner-market-head"><strong>Live market snapshot</strong><span>DEXSCREENER · BASE</span></div>
          <div className="scanner-market-grid">
            <div><small>Price</small><strong>{analysis.token.market.priceUsd == null ? '—' : '$' + Number(analysis.token.market.priceUsd).toPrecision(6)}</strong></div>
            <div><small>Liquidity</small><strong>{analysis.token.market.liquidityUsd == null ? '—' : '$' + Number(analysis.token.market.liquidityUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h volume</small><strong>{analysis.token.market.volume24hUsd == null ? '—' : '$' + Number(analysis.token.market.volume24hUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>Market cap / FDV</small><strong>{analysis.token.market.marketCapUsd == null ? '—' : '$' + Number(analysis.token.market.marketCapUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h change</small><strong>{analysis.token.market.change24h == null ? '—' : (analysis.token.market.change24h > 0 ? '+' : '') + Number(analysis.token.market.change24h).toFixed(2) + '%'}</strong></div>
            <div><small>Pool</small><strong>{analysis.token.market.dexId || 'Not available'}</strong></div>
          </div>
          {analysis.token.market.url && <a href={analysis.token.market.url} target="_blank" rel="noreferrer">Open trading pair</a>}
        </div>}
        <a href={analysis.blockExplorer} target="_blank" rel="noreferrer">View address on BaseScan</a>
      </div>}
      <p className="analyzer-disclaimer">READ-ONLY LOOKUP · BASE MAINNET · NO TRANSACTIONS ARE SIGNED</p>
    </section>
    
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="#home">BACK TO TOP ↑</a></footer>
    {selectedToken && <div className="token-modal-backdrop" onClick={() => setSelectedToken(null)}><section className="token-modal" role="dialog" aria-modal="true" aria-label={selectedToken.name + ' token details'} onClick={e => e.stopPropagation()}><button className="token-modal-close" onClick={() => setSelectedToken(null)} aria-label="Close token details"><X size={18}/></button><div className="eyebrow cyan">DROP DETAILS</div><div className="token-modal-title"><div className={'token-avatar '+selectedToken.tone}>{selectedToken.image ? <img src={selectedToken.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : selectedToken.symbol}</div><div><h3>{selectedToken.name}</h3><span>{selectedToken.ticker}</span></div></div><div className="token-modal-stats"><div><small>Price</small><strong>{selectedToken.price}</strong></div><div><small>Market cap</small><strong>{selectedToken.marketCap}</strong></div><div><small>24h volume</small><strong>{selectedToken.volume}</strong></div><div><small>24h change</small><strong>{selectedToken.change}</strong></div></div><div className="token-modal-address"><small>CONTRACT ADDRESS</small><span>{selectedToken.address || 'Contract address not supplied by market feed'}</span></div>{selectedToken.address && <a className="token-modal-link" href={'https://www.clanker.world/clanker/'+selectedToken.address} target="_blank" rel="noreferrer">View token on Clanker </a>}<p>Market information is supplied by the Clanker token feed and may be delayed. Always verify contract addresses before interacting.</p></section></div>}
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}
 + String(symbol).replace(/^\$/, ''),
    symbol: String(symbol).slice(0, 1).toUpperCase(),
    image,
    audioUrl,
    trackTitle,
    artist,
    description,
    price: money(price),
    marketCap: money(marketCap),
    change: change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%',
    volume: volume === null ? '—' : money(volume),
    date: parsedDate,
    address,
    tone: ['mint', 'silver', 'peach', 'violet', 'purple', 'blue'][i % 6]
  };
}
const TOKEN_ADDRESSES = { USDC: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', WETH: '0x4200000000000000000000000000000000000006' };
const UNISWAP_V3 = {
  factory: '0x33128a8fc17869897dce68ed026d694621f6fdfd',
  quoter: '0x3d4e44eb1374240ce5f1b871ab261cd16335b76a',
  router: '0x2626664c2603336e57b271c5c0b26f421741e481',
  weth: '0x4200000000000000000000000000000000000006'
};
const factoryAbi = [{type:'function',name:'getPool',stateMutability:'view',inputs:[{name:'tokenA',type:'address'},{name:'tokenB',type:'address'},{name:'fee',type:'uint24'}],outputs:[{name:'pool',type:'address'}]}];
const quoterAbi = [{type:'function',name:'quoteExactInputSingle',stateMutability:'nonpayable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},{name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksCrossed',type:'uint32'},{name:'gasEstimate',type:'uint256'}]}];
const swapRouterAbi = [{type:'function',name:'exactInputSingle',stateMutability:'payable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},{name:'recipient',type:'address'},{name:'amountIn',type:'uint256'},{name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'}]}];
const wethAbi = [{type:'function',name:'deposit',stateMutability:'payable',inputs:[],outputs:[]}];

const swapRouterNativeOutAbi = [
  {type:'function',name:'multicall',stateMutability:'payable',inputs:[{name:'data',type:'bytes[]'}],outputs:[{name:'results',type:'bytes[]'}]},
  {type:'function',name:'unwrapWETH9',stateMutability:'payable',inputs:[{name:'amountMinimum',type:'uint256'},{name:'recipient',type:'address'}],outputs:[]}
];
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function SwapTokenIcon({ type, symbol }) {
  if (type === 'usdc') return <span className="swap-token-icon usdc" aria-label="USDC logo"><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#2775CA"/><path d="M20 7.5v3.1m0 18.8v3.1M25.7 14.2c-.9-1.1-2.5-1.8-4.8-1.8-3 0-5 1.4-5 3.6 0 5.4 9.8 2.2 9.8 7.6 0 2.2-2 3.9-5.5 3.9-2.5 0-4.5-.8-5.8-2.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"/><path d="M9.7 13.5a12.5 12.5 0 0 0 0 13m20.6 0a12.5 12.5 0 0 0 0-13" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg></span>;
  if (type === 'eth' || type === 'weth') return <span className="swap-token-icon eth" aria-label={type === 'weth' ? 'Wrapped Ether logo' : 'Ethereum logo'}><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#627EEA"/><g fill="#fff"><path d="M20 6.5 10.8 21.1 20 25.3l9.2-4.2L20 6.5Z" opacity=".95"/><path d="m20 27.1-9.2-4.2L20 33.5l9.2-10.6-9.2 4.2Z" opacity=".7"/></g></svg></span>;
  return <span className="swap-coin-symbol">{symbol || '?'}</span>;
}
function SwapCoinPicker({ value, onChange, options, open, setOpen }) {
  const selected = options.find(option => option.value === value) || options[0];
  return <div className="swap-coin-picker">
    <button type="button" className={`swap-coin-trigger ${open ? 'is-open' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
      <SwapTokenIcon type={selected?.icon} symbol={selected?.symbol} />
      <span className="swap-coin-copy"><strong>{selected?.label || 'Select coin'}</strong><small>{selected?.detail || 'Base network'}</small></span>
      <span className="swap-coin-chevron">⌄</span>
    </button>
    {open && <div className="swap-coin-menu">{options.map(option => <button type="button" key={option.value} className={option.value === value ? 'selected' : ''} onClick={() => { onChange(option.value); setOpen(false); }}>
      <SwapTokenIcon type={option.icon} symbol={option.symbol} /><span className="swap-coin-copy"><strong>{option.label}</strong><small>{option.detail || 'Base network'}</small></span>{option.value === value && <span className="swap-coin-check">✓</span>}
    </button>)}</div>}
  </div>;
}

function AudioSpectrum({ audioRef }) {
  const barsRef = useRef([]);
  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return undefined;
    let context, analyser, source, frame = 0, data;
    let disposed = false;
    const setup = () => {
      if (disposed) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!context) {
          context = new AudioContextClass();
          analyser = context.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.82;
          data = new Uint8Array(analyser.frequencyBinCount);
          source = context.createMediaElementSource(audio);
          source.connect(analyser);
          analyser.connect(context.destination);
        }
        if (context.state === 'suspended') context.resume();
        cancelAnimationFrame(frame);
        const draw = () => {
          if (disposed) return;
          analyser.getByteFrequencyData(data);
          const count = barsRef.current.length;
          for (let i = 0; i < count; i++) {
            const bin = Math.min(data.length - 1, Math.floor(Math.pow(i / count, 1.55) * data.length));
            const energy = data[bin] / 255;
            const neighbor = data[Math.min(data.length - 1, bin + 1)] / 255;
            const level = Math.max(0.035, Math.min(1, energy * 0.82 + neighbor * 0.18));
            const bar = barsRef.current[i];
            if (bar) {
              bar.style.transform = 'scaleY(' + (0.08 + level * 0.92) + ')';
              bar.style.opacity = String(0.35 + level * 0.65);
            }
          }
          frame = requestAnimationFrame(draw);
        };
        draw();
      } catch (error) {
        console.warn('Audio visualizer could not connect:', error);
      }
    };
    const stop = () => cancelAnimationFrame(frame);
    audio.addEventListener('play', setup);
    audio.addEventListener('pause', stop);
    audio.addEventListener('ended', stop);
    if (!audio.paused) setup();
    return () => {
      disposed = true;
      stop();
      audio.removeEventListener('play', setup);
      audio.removeEventListener('pause', stop);
      audio.removeEventListener('ended', stop);
      try { source?.disconnect(); analyser?.disconnect(); context?.close(); } catch {}
    };
  }, [audioRef]);
  return <div className="audio-spectrum is-live" role="img" aria-label="Live audio spectrum synchronized to the playing track">
    <div className="spectrum-label"><span><i /> LIVE AUDIO SIGNAL</span><small>CLANKTUNE VISUALIZER</small></div>
    <div className="spectrum-bars">{Array.from({ length: 42 }, (_, i) => <i key={i} ref={el => { barsRef.current[i] = el; }} />)}</div>
    <div className="spectrum-footer"><span>REAL-TIME FREQUENCY</span><span>SYNCED TO TRACK</span></div>
  </div>;
}
function CommandMusicPlayer() {
  const audioRef = useRef(null);
  const [playError, setPlayError] = useState('');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setPlayError('Tap Play to start the music — your browser blocked autoplay.'));
  }, []);
  return <section className="command-music-player">
    <div className="command-music-head"><div><span className="eyebrow">CLANKTUNE RADIO / FEATURED TRACK</span><h2>ClankTune on Base.</h2></div><a href="https://x.com/ClankTune" target="_blank" rel="noreferrer">CLANKTUNE </a></div>
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setPlayError('')} />
    {playError && <p className="command-music-note">{playError}</p>}
  </section>;
}

function HomeMusicPlayer() {
  const audioRef = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setBlocked(true));
  }, []);
  return <div className="home-music-player">
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setBlocked(false)}/>
    {blocked && <p className="command-music-note">Tap Play to start the track. Your browser may block automatic playback with sound.</p>}
  </div>;
}

function VantaBackground() {
  const containerRef = useRef(null);
  useEffect(() => {
    if (!containerRef.current) return undefined;
    let effect;
    try {
      effect = NET({
        el: containerRef.current,
        THREE,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1,
        scaleMobile: 0.62,
        color: 0x9270ff,
        backgroundColor: 0x08070b,
        points: 8,
        maxDistance: 22,
        spacing: 18,
        showDots: true
      });
    } catch (error) {
      console.warn('Clanktune background animation could not start:', error);
    }
    return () => effect?.destroy?.();
  }, []);
  return <div className="vanta-layer" ref={containerRef} aria-hidden="true" />;
}


function musicErrorText(value, fallback) {
  if (typeof value === 'string' && value.trim()) return value;
  if (Array.isArray(value)) return value.map(item => musicErrorText(item, '')).filter(Boolean).join(' · ') || fallback;
  if (value && typeof value === 'object') {
    const detail = value.message || value.detail || value.error || value.msg;
    if (detail) return musicErrorText(detail, fallback);
    try { return JSON.stringify(value); } catch {}
  }
  return fallback;
}

function detectRhythmOnsets(audioBuffer) {
  // Analyze bass, midrange and treble separately so the chart follows more than kick drums.
  const sampleRate = audioBuffer.sampleRate;
  const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, i) => audioBuffer.getChannelData(i));
  const windowSize = 1024;
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * 150 / sampleRate);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * 1200 / sampleRate);
  let low = 0;
  let high = 0;
  let energyBass = 0;
  let energyMid = 0;
  let energyTreble = 0;
  let count = 0;
  const envelopes = { bass: [], mid: [], treble: [] };
  for (let i = 0; i < audioBuffer.length; i++) {
    let sample = 0;
    for (let c = 0; c < channels.length; c++) sample += channels[c][i] || 0;
    sample /= channels.length;
    low += lowAlpha * (sample - low);
    high += highAlpha * (sample - high);
    const bass = low;
    const mid = high - low;
    const treble = sample - high;
    energyBass += bass * bass;
    energyMid += mid * mid;
    energyTreble += treble * treble;
    count++;
    if (count >= windowSize) {
      envelopes.bass.push(Math.sqrt(energyBass / count));
      envelopes.mid.push(Math.sqrt(energyMid / count));
      envelopes.treble.push(Math.sqrt(energyTreble / count));
      energyBass = energyMid = energyTreble = 0;
      count = 0;
    }
  }
  const hopSeconds = windowSize / sampleRate;
  const rawEvents = [];
  const bandConfig = [
    { band: 'bass', lane: 0, floor: 1.65, local: 0.8, gap: 0.19 },
    { band: 'mid', lane: 1, floor: 1.45, local: 0.65, gap: 0.14 },
    { band: 'treble', lane: 3, floor: 1.5, local: 0.7, gap: 0.12 }
  ];
  for (const config of bandConfig) {
    const envelope = envelopes[config.band];
    if (envelope.length < 8) continue;
    const flux = envelope.map((value, i) => i ? Math.max(0, value - envelope[i - 1]) : 0);
    const smooth = flux.map((_, i) => (flux[i - 1] || 0) * 0.25 + flux[i] * 0.5 + (flux[i + 1] || 0) * 0.25);
    const sorted = [...smooth].sort((a, b) => a - b);
    const globalFloor = sorted[Math.floor(sorted.length * 0.55)] || 0;
    const radius = Math.max(2, Math.round(0.5 / hopSeconds));
    const candidates = [];
    for (let i = 2; i < smooth.length - 2; i++) {
      if (smooth[i] < smooth[i - 1] || smooth[i] <= smooth[i + 1]) continue;
      let sum = 0, sumSq = 0, n = 0;
      for (let j = Math.max(0, i - radius); j <= Math.min(smooth.length - 1, i + radius); j++) {
        sum += smooth[j]; sumSq += smooth[j] * smooth[j]; n++;
      }
      const mean = sum / n;
      const deviation = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      const threshold = Math.max(globalFloor * config.floor, mean + deviation * config.local);
      if (smooth[i] > threshold) {
        const lane = config.band === 'bass' ? 0 : config.band === 'mid' ? 1 + (candidates.length % 2) : 3 + (candidates.length % 2);
        candidates.push({ time: i * hopSeconds, lane, band: config.band, strength: smooth[i] });
      }
    }
    const selected = [];
    for (const item of candidates.sort((a, b) => b.strength - a.strength)) {
      if (selected.every(existing => Math.abs(existing.time - item.time) > config.gap)) selected.push(item);
    }
    rawEvents.push(...selected);
  }
  rawEvents.sort((a, b) => a.time - b.time);
  const events = rawEvents.filter(item => item.time > 0.15 && item.time < audioBuffer.duration - 0.1);
  return events.map((event, index) => {
    const chord = events.some((other, otherIndex) => otherIndex !== index &&
      other.band !== event.band && Math.abs(other.time - event.time) <= 0.045);
    return { ...event, kind: chord ? 'chord' : 'tap' };
  });
}

function MusicStudioPage() {
  const audioRef = useRef(null);
  const frameRef = useRef(0);
  const notesRef = useRef([]);
  const noteNodesRef = useRef(new Map());
  const [difficulty, setDifficulty] = useState('Normal');
  const [beatTimes, setBeatTimes] = useState([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [clock, setClock] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [hits, setHits] = useState({ perfect: 0, good: 0, miss: 0 });
  const [lastHit, setLastHit] = useState('READY');
  const [finished, setFinished] = useState(false);
  const laneColors = ['#ff5478', '#ffc34d', '#65df9a', '#54b8ff', '#bd83ff'];
  const keys = ['D', 'F', 'SPACE', 'J', 'K'];
  const approach = 2.2;
  const chart = useMemo(() => {
    const settings = {
      Easy:   { bands: ['bass'], every: { bass: 2 }, minGap: 0.48, chord: false },
      Normal: { bands: ['bass', 'mid'], every: { bass: 1, mid: 3 }, minGap: 0.34, chord: false },
      Hard:   { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 2, treble: 3 }, minGap: 0.23, chord: false },
      Expert: { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 1, treble: 1 }, minGap: 0.14, chord: true }
    }[difficulty];
    const counts = { bass: 0, mid: 0, treble: 0 };
    const candidates = beatTimes.filter(event => {
      if (!settings.bands.includes(event.band)) return false;
      counts[event.band] = (counts[event.band] || 0) + 1;
      return counts[event.band] % (settings.every[event.band] || 1) === 0;
    }).sort((a, b) => a.time - b.time);
    const spaced = [];
    for (const event of candidates) {
      const previous = spaced[spaced.length - 1];
      if (previous && event.time - previous.time < settings.minGap) {
        // Keep the stronger transient when two detected events are too close.
        if ((event.strength || 0) > (previous.strength || 0)) spaced[spaced.length - 1] = event;
        continue;
      }
      spaced.push(event);
    }
    return spaced.map((event, id) => ({
      id, lane: event.lane, time: event.time,
      kind: settings.chord && event.kind === 'chord' ? 'chord' : 'tap',
      band: event.band
    }));
  }, [beatTimes, difficulty]);
  const timing = {
    Easy: { perfect: 0.11, good: 0.31 },
    Normal: { perfect: 0.10, good: 0.27 },
    Hard: { perfect: 0.09, good: 0.23 },
    Expert: { perfect: 0.085, good: 0.20 }
  }[difficulty];
  useEffect(() => {
    let cancelled = false;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setChartError('Audio analysis is not supported in this browser.');
      setChartLoading(false);
      return;
    }
    (async () => {
      try {
        const response = await fetch('/audio/clanktune-featured.mp3');
        if (!response.ok) throw new Error('Could not load the Clanktune soundtrack.');
        const bytes = await response.arrayBuffer();
        const context = new AudioContextClass();
        try {
          const decoded = await context.decodeAudioData(bytes);
          const detected = detectRhythmOnsets(decoded);
          if (!detected.length) throw new Error('No clear beat transients were detected in this track.');
          if (!cancelled) {
            setBeatTimes(detected);
            setChartError('');
          }
        } finally {
          await context.close();
        }
      } catch (error) {
        if (!cancelled) setChartError(error.message || 'Could not analyze the soundtrack.');
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { notesRef.current = chart.map(note => ({ ...note, judged: false })); }, [chart]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => { setPlaying(true); setStarted(true); setFinished(false); };
    const onPause = () => setPlaying(false);
    const onEnded = () => { setPlaying(false); setFinished(true); };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);
  useEffect(() => {
    if (!playing) { cancelAnimationFrame(frameRef.current); return; }
    let lastUiUpdate = 0;
    const tick = (frameTime) => {
      const now = audioRef.current?.currentTime || 0;
      let missed = 0;
      notesRef.current.forEach(note => {
        const node = noteNodesRef.current.get(note.id);
        const remaining = note.time - now;
        if (!note.judged && now - note.time > timing.good) { note.judged = true; missed++; }
        if (node) {
          const visible = !note.judged && remaining <= approach && remaining >= -timing.good;
          node.style.visibility = visible ? 'visible' : 'hidden';
          if (visible) {
            const progress = Math.max(0, Math.min(1, (approach - remaining) / approach));
            const laneHeight = node.parentElement?.clientHeight || 0;
            node.style.transform = 'translate3d(0,' + (progress * laneHeight * 0.86) + 'px,0) translateY(-50%)';
          }
        }
      });
      if (frameTime - lastUiUpdate >= 120) {
        setClock(now);
        lastUiUpdate = frameTime;
      }
      if (missed) {
        setHits(current => ({ ...current, miss: current.miss + missed }));
        setCombo(0);
        setLastHit('MISS');
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [playing, difficulty, timing.good]);
  const resetGame = () => {
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    notesRef.current = chart.map(note => ({ ...note, judged: false }));
    setClock(0); setScore(0); setCombo(0); setBestCombo(0);
    setHits({ perfect: 0, good: 0, miss: 0 });
    setLastHit('READY'); setStarted(false); setFinished(false);
  };
  const startGame = async () => {
    if (finished || started) resetGame();
    const audio = audioRef.current;
    if (!audio) return;
    try { await audio.play(); } catch { setLastHit('TAP PLAY TO START'); }
  };
  const hitLane = (lane) => {
    if (!playing || !audioRef.current || chartLoading) return;
    const now = audioRef.current.currentTime;
    const candidate = notesRef.current
      .filter(note => !note.judged && note.lane === lane)
      .map(note => ({ note, delta: Math.abs(note.time - now) }))
      .filter(item => item.delta <= timing.good)
      .sort((a, b) => a.delta - b.delta)[0];
    if (!candidate) { setLastHit('NO NOTE'); return; }
    candidate.note.judged = true;
    const perfect = candidate.delta <= timing.perfect;
    const points = perfect ? 1000 : 500;
    setScore(value => value + points + Math.min(combo, 50) * 10);
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setBestCombo(best => Math.max(best, nextCombo));
    setHits(current => ({ ...current, [perfect ? 'perfect' : 'good']: current[perfect ? 'perfect' : 'good'] + 1 }));
    setLastHit(perfect ? 'PERFECT' : 'GOOD');
  };
  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const map = { d: 0, f: 1, ' ': 2, j: 3, k: 4 };
      const lane = map[event.key.toLowerCase()];
      if (lane !== undefined) { event.preventDefault(); hitLane(lane); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, combo]);
  const total = hits.perfect + hits.good + hits.miss;
  const accuracy = total ? Math.round(((hits.perfect + hits.good * 0.5) / total) * 100) : 100;
  return <main className="site-shell music-studio-page rhythm-page"><VantaBackground/>
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links"><a href="/">Home</a><a href="/command">Launch Studio</a><a href="/#market">Discover</a></nav>
      <div className="nav-actions"><a className="launch-button" href="/command">Launch App </a></div>
    </header>
    <section className="rhythm-wrap">
      <a className="command-back" href="/">← Back to Clanktune</a>
      <div className="rhythm-heading">
        <span className="eyebrow"><span className="eyebrow-dot"/> CLANKTUNE ARCADE / RHYTHM GAME</span>
        <h1>Feel the beat.<br/><em>Hit the notes.</em></h1>
        <p>A music rhythm challenge powered by Clanktune's original soundtrack. Follow the falling notes, build your combo, and chase a higher score.</p>
      </div>
      <div className="rhythm-toolbar">
        <div><small>TRACK SELECTED</small><strong>ClankTune on Base</strong><small>{chartLoading ? 'ANALYZING AUDIO BEATS…' : chartError ? 'BEAT ANALYSIS ISSUE' : `${chart.length} BASS / MELODY EVENTS DETECTED`}</small></div>
        <label>DIFFICULTY<select value={difficulty} onChange={event => { if (playing) return; setDifficulty(event.target.value); resetGame(); }} disabled={playing}><option>Easy</option><option>Normal</option><option>Hard</option><option>Expert</option></select></label>
        <button type="button" className="rhythm-reset" onClick={resetGame}> <RotateCcw size={14}/> Reset</button>
      </div>
      <div className="rhythm-stats">
        <div><small>SCORE</small><strong>{score.toLocaleString('en-US')}</strong></div>
        <div><small>COMBO</small><strong>{combo}x</strong></div>
        <div><small>ACCURACY</small><strong>{accuracy}%</strong></div>
        <div><small>BEST COMBO</small><strong>{bestCombo}x</strong></div>
      </div>
      <div className="rhythm-game-frame">
        <div className="rhythm-game-top"><span><i/> LIVE RHYTHM SESSION</span><strong>{lastHit}</strong><span>{Math.floor(clock/60).toString().padStart(2,'0')}:{Math.floor(clock%60).toString().padStart(2,'0')}</span></div>
        {chartLoading && <div className="rhythm-analysis-status">Analyzing the original soundtrack to map its real beats…</div>}
        {chartError && <div className="rhythm-analysis-status">{chartError}</div>}
        <div className="rhythm-lanes">
          {keys.map((key, lane) => <div className="rhythm-lane" key={key} style={{'--lane-color':laneColors[lane]}}>
            <div className="rhythm-lane-glow"/>
            {chart.filter(note => note.lane === lane).map(note => <i
              key={note.id}
              className={`rhythm-note ${note.kind === 'chord' ? 'is-chord' : ''} band-${note.band || 'bass'}`}
              ref={node => {
                if (node) noteNodesRef.current.set(note.id, node);
                else noteNodesRef.current.delete(note.id);
              }}
            />)}
            <div className="rhythm-hit-zone"/>
            <button type="button" className="rhythm-hit-button" onPointerDown={event => { event.preventDefault(); hitLane(lane); }} aria-label={'Hit lane '+(lane+1)+', key '+key}><span>{key === 'SPACE' ? '●' : key}</span></button>
          </div>)}
        </div>
        {!playing && <div className="rhythm-overlay">
          <div className="rhythm-overlay-card">
            <span className="eyebrow">CLANKTUNE ORIGINAL SOUNDTRACK</span>
            <h2>{finished ? 'Run complete.' : started ? 'Paused.' : 'Ready to play?'}</h2>
            <p>{finished ? 'Nice run. Reset the track and try to beat your score.' : 'Press the start button, then hit each note as it reaches the glowing line.'}</p>
            <button type="button" className="rhythm-start" onClick={startGame} disabled={chartLoading || !!chartError}><Play size={15} fill="currentColor"/> {chartLoading ? 'Analyzing beats…' : finished || started ? 'Play again' : 'Start game'}</button>
          </div>
        </div>}
        <div className="rhythm-game-bottom"><span>PERFECT <b>{hits.perfect}</b></span><span>GOOD <b>{hits.good}</b></span><span>MISS <b>{hits.miss}</b></span></div>
      </div>
      <div className="rhythm-audio-panel"><div><span className="eyebrow">NOW PLAYING</span><strong>ClankTune on Base</strong><small>Original Clanktune soundtrack</small></div><audio ref={audioRef} src="/audio/clanktune-featured.mp3" controls preload="metadata"/></div>
      <div className="rhythm-help"><strong>HOW TO PLAY</strong><span>Keyboard: D · F · SPACE · J · K</span><span>Mobile: tap the five colored lane buttons</span><span>Hit near the glowing line for PERFECT or GOOD timing.</span></div>
      <footer className="footer"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a href="/command">LAUNCH STUDIO ↑</a></footer>
    </section>
  </main>;
}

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
  const [commandFeedback, setCommandFeedback] = useState('');
  const [deploymentDraft, setDeploymentDraft] = useState(null);
  const [deploymentEngine, setDeploymentEngine] = useState('clanker');
  const [ponsLaunchRequest, setPonsLaunchRequest] = useState(null);
  const [deploymentBusy, setDeploymentBusy] = useState(false);
  const [deploymentStage, setDeploymentStage] = useState('');
  const [deploymentError, setDeploymentError] = useState('');
  const [deploymentTx, setDeploymentTx] = useState('');
  const [deploymentAddress, setDeploymentAddress] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [songUploading, setSongUploading] = useState(false);
  const [songFile, setSongFile] = useState(null);
  const [songPreview, setSongPreview] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketError, setMarketError] = useState('');
  const [analysisAddress, setAnalysisAddress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [selectedToken, setSelectedToken] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  const [walletTab, setWalletTab] = useState('portfolio');
  const [nativeBalance, setNativeBalance] = useState('0');
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [walletTx, setWalletTx] = useState('');
  const [sendAsset, setSendAsset] = useState('ETH');
  const [sendTo, setSendTo] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [tokenContractInput, setTokenContractInput] = useState('');
  const [customToken, setCustomToken] = useState(null);
  const [customTokenBalance, setCustomTokenBalance] = useState('0');
  const [swapTokenIn, setSwapTokenIn] = useState('ETH');
  const [swapInPickerOpen, setSwapInPickerOpen] = useState(false);
  const [swapOutPickerOpen, setSwapOutPickerOpen] = useState(false);
  const [swapTokenOut, setSwapTokenOut] = useState('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
  const [swapAmount, setSwapAmount] = useState('');
  const [swapInMeta, setSwapInMeta] = useState(null);
  const [swapOutMeta, setSwapOutMeta] = useState(null);
  const [swapQuote, setSwapQuote] = useState(null);
  const [swapBusy, setSwapBusy] = useState(false);
  const [swapError, setSwapError] = useState('');
  const [swapTx, setSwapTx] = useState('');
  const [swapSlippage, setSwapSlippage] = useState('1');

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
      setNextCursor(null);
      if (query.trim().length === 1) {
        setTokens([]);
        setMarketError('Type at least 2 characters to search Clanker tokens.');
        setMarketLoading(false);
        return;
      }
      setMarketLoading(true);
      setMarketError('');
      try {
        const params = new URLSearchParams({ chainId: '8453', limit: '20' });
        if (query.trim()) params.set('q', query.trim());
        else if (tab === 'Trending') params.set('view', 'top');
        const response = await fetch('/api/tokens?' + params.toString());
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
        if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
        if (active) {
          setTokens(rows.map(normalizeToken));
          setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
          setMarketError(rows.length ? '' : (query.trim() ? 'No Clanker tokens match your search.' : (payload.error || 'Clanker returned no Base tokens.')));
        }
      } catch (error) {
        if (active) setMarketError(error?.message || 'Live Clanker token data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    const debounce = window.setTimeout(load, query.trim() ? 350 : 0);
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearTimeout(debounce); window.clearInterval(timer); };
  }, [query, tab]);
  const loadMoreTokens = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ chainId: '8453', limit: '20', cursor: nextCursor });
      if (query.trim()) params.set('q', query.trim());
      const response = await fetch('/api/tokens?' + params.toString());
      if (!response.ok) throw new Error('Clanker API returned ' + response.status);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
      if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
      setTokens(current => [...current, ...rows.map(normalizeToken)]);
      setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
    } catch (error) { setMarketError(error?.message || 'Unable to load more Clanker tokens.'); }
    finally { setLoadingMore(false); }
  };
  const filtered = useMemo(() => { const matches = tokens.filter(t => (t.name + ' ' + t.ticker + ' ' + (t.address || '')).toLowerCase().includes(query.toLowerCase())); return tab === 'Watchlist' ? matches.filter(t => watchlist.includes(t.address || t.ticker)) : matches; }, [tokens, query, tab, watchlist]);
  const toggleWatchlist = (token) => { const key = token.address || token.ticker; setWatchlist(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); };
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => {
    e.preventDefault();
    const raw = command.trim();
    if (!raw) return;
    setCommandFeedback('');
    if (!authenticated || !walletAddress) {
      setCommandFeedback('Connect your Privy wallet first. Your commands prepare transactions for your own wallet to approve.');
      return;
    }
    const swapMatch = raw.match(/^(?:swap|trade)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+(?:to|for)\s+([a-z0-9]+)(?:\s+with\s+([0-9]+(?:\.[0-9]+)?)%\s+slippage)?$/i);
    if (swapMatch) {
      const amount = swapMatch[1], fromSymbol = swapMatch[2].toUpperCase(), toSymbol = swapMatch[3].toUpperCase();
      const resolveToken = (symbol) => symbol === 'ETH' ? 'ETH' : TOKEN_ADDRESSES[symbol] || (customToken?.symbol?.toUpperCase() === symbol ? customToken.address : null);
      const from = resolveToken(fromSymbol), to = resolveToken(toSymbol);
      if (!from || !to) { setCommandFeedback('Token not recognized. Supported: ETH, WETH, USDC, or your added custom token.'); return; }
      if (from === to) { setCommandFeedback('Choose two different tokens for this swap.'); return; }
      setSwapTokenIn(from); setSwapTokenOut(to); setSwapAmount(amount);
      if (swapMatch[4] && ['0.1','0.5','1','2'].includes(swapMatch[4])) setSwapSlippage(swapMatch[4]);
      setSwapQuote(null); setSwapError(''); setSwapTx(''); setWalletTab('swap');
      setCommandFeedback('Swap prepared: ' + amount + ' ' + fromSymbol + ' → ' + toSymbol + '. Request a live quote below. Nothing has been signed or sent.');
      setCommand(''); return;
    }
    const sendMatch = raw.match(/^(?:send|transfer)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+to\s+(0x[a-fA-F0-9]{40})$/i);
    if (sendMatch) {
      const amount = sendMatch[1], symbol = sendMatch[2].toUpperCase();
      if (!(symbol === 'ETH' || symbol === 'USDC' || customToken?.symbol?.toUpperCase() === symbol)) {
        setCommandFeedback('Token not recognized for sending. Supported: ETH, USDC, or your added custom ERC-20 token.'); return;
      }
      setSendAsset(symbol === 'ETH' ? 'ETH' : symbol === 'USDC' ? 'USDC' : 'TOKEN');
      setSendAmount(amount); setSendTo(sendMatch[3]); setWalletError(''); setWalletTx(''); setWalletTab('send');
      setCommandFeedback('Transfer prepared: ' + amount + ' ' + symbol + ' to ' + sendMatch[3] + '. Verify the address, then choose Review & send. No transaction has been sent.');
      setCommand(''); return;
    }
    const named = raw.match(/(?:called|named)\s+["']?([^"'(),]+?)["']?(?:\s+(?:ticker|symbol)\s+([A-Za-z0-9]{2,10}))?$/i);
    const pair = raw.match(/(?:deploy|launch)\s+(?:a\s+)?(?:new\s+)?token\s+["']?([^"'(),]+?)["']?\s+\(([A-Za-z0-9]{2,10})\)/i);
    if (!/\b(deploy|launch)\b/i.test(raw)) {
      setCommandFeedback('Try a music token launch, or use the wallet panels to swap assets and send tokens on Base.');
      return;
    }
    const name = (named?.[1] || pair?.[1] || '').trim(), symbol = (named?.[2] || pair?.[2] || '').trim().toUpperCase();
    setImagePreview('');
    setDeploymentDraft({ name: name || 'New Token', initialBuyEth: '0', symbol: symbol || (name ? name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() : 'TOKEN'), description: '', image: '', socialUrl: '', buyFee: '1', sellFee: '1' });
    setDeploymentStage('draft'); setDeploymentError(''); setDeploymentTx(''); setDeploymentAddress('');
    setCommandFeedback('Token launch draft prepared. Complete the details, then launch directly from your wallet.');
    setCommand('');
  };
  const updateDraft = (key, value) => { setDeploymentDraft(current => ({ ...current, [key]: value })); if (deploymentStage === 'ready') setDeploymentStage('draft'); };
  const handleArtworkSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setDeploymentError('Choose a JPG or PNG image.'); return; }
    if (file.size > 1024 * 1024) { setDeploymentError('Artwork must be 1 MB or smaller.'); return; }
    setDeploymentError('');
    setImageUploading(true);
    setImagePreview(URL.createObjectURL(file));
    setDeploymentStage('draft');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload-image', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Artwork upload failed. Check the image upload configuration.');
      updateDraft('image', payload.url);
      notify('Artwork uploaded and ready for launch.');
    } catch (error) {
      setImagePreview('');
      setDeploymentError(error?.message || 'Artwork upload failed.');
    } finally { setImageUploading(false); }
  };
  const handleSongSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/x-flac'];
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowed.includes(file.type) && !['mp3', 'wav', 'flac'].includes(extension)) { setDeploymentError('Choose an MP3, WAV, or FLAC audio file.'); return; }
    if (file.size < 1 || file.size > 15 * 1024 * 1024) { setDeploymentError('Audio file must be 15 MB or smaller.'); return; }
    setDeploymentError(''); setSongUploading(true); setSongFile(file); setSongPreview(URL.createObjectURL(file)); setSongUrl('');
    if (!songTitle) setSongTitle(file.name.replace(/\\.[^.]+$/, '').slice(0, 64));
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/upload-song', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Song upload failed. Check the audio upload configuration.');
      setSongUrl(payload.url); notify('Song uploaded and ready to attach to your token.');
    } catch (error) { setSongPreview(''); setSongFile(null); setDeploymentError(error?.message || 'Song upload failed.'); }
    finally { setSongUploading(false); }
  };
  const makeDeploymentConfig = () => ({
    name: deploymentDraft.name.trim(),
    symbol: deploymentDraft.symbol.trim().toUpperCase(),
    ...(deploymentDraft.image.trim() ? { image: deploymentDraft.image.trim() } : {}),
    metadata: {
      description: [deploymentDraft.description.trim(), songTitle.trim() ? `Track: ${songTitle.trim()}` : '', songArtist.trim() ? `Artist: ${songArtist.trim()}` : '', songUrl ? `Listen: ${songUrl}` : ''].filter(Boolean).join('\n\n'),
      socialMediaUrls: deploymentDraft.socialUrl.trim() ? [{ platform: 'x', url: deploymentDraft.socialUrl.trim() }] : [],
      auditUrls: []
    },
    context: { interface: 'Clanktune', platform: 'Clanktune', messageId: 'Clanktune agent launch', id: 'CLANKTUNE-' + deploymentDraft.symbol.trim().toUpperCase() },
    buyFee: Number(deploymentDraft.buyFee),
    sellFee: Number(deploymentDraft.sellFee)
  });
  const getClankerClient = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before deploying.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    const publicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
    const wallet = createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
    return new Clanker({ wallet, publicClient });
  };
  const simulateDeployment = async () => {
    if (deploymentEngine === 'pons') {
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('simulating');
      try {
        if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before launching on Pons.');
        if (!deploymentDraft?.name.trim() || deploymentDraft.name.trim().length > 64 || !/^[A-Za-z0-9]{2,16}$/.test(deploymentDraft.symbol.trim())) throw new Error('Pons requires a name (max 64 characters) and a ticker of 2–16 letters or numbers.');
        if (deploymentDraft.description.trim().length > 2048) throw new Error('Description must be 2,048 characters or fewer.');
        await connectedWallet.switchChain(4663);
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const [enabled, allowed, fee, configCount] = await Promise.all([
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchEnabled' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'canLaunch', args: [walletAddress] }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchFee' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchConfigCount' })
        ]);
        if (!enabled) throw new Error('Pons V2 is not currently accepting launches.');
        if (!allowed) throw new Error('This wallet is not currently allowlisted to launch on Pons.');
        let configId = -1;
        for (let i = 0; i < Number(configCount); i++) {
          const config = await publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'getLaunchConfig', args: [BigInt(i)] });
          if (config.enabled) { configId = i; break; }
        }
        if (configId < 0) throw new Error('Pons has no enabled launch configuration at the moment.');
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        const salt = keccak256(stringToBytes(walletAddress.toLowerCase() + ':' + Date.now() + ':' + Math.random()));
        const params = {
          name: deploymentDraft.name.trim(), symbol: deploymentDraft.symbol.trim().toUpperCase(),
          logo: deploymentDraft.image.trim(), description: deploymentDraft.description.trim(),
          socials: { twitter: deploymentDraft.socialUrl.trim(), telegram: '', discord: '', website: '', farcaster: '' },
          creatorFeeRecipient: walletAddress, creatorTaxBps: 0, buybackEnabled: false, expectedEconomics: zeroHash, salt
        };
        const { request } = await publicClient.simulateContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchToken', args: [params, BigInt(configId), zeroAddress], account: walletAddress, value: fee });
        setPonsLaunchRequest({ request, fee: fee.toString(), configId, walletAddress });
        setDeploymentStage('ready');
        notify('Pons launch simulation passed. Review the launch fee and sign in your wallet.');
      } catch (error) { setDeploymentStage('draft'); setDeploymentError(error?.shortMessage || error?.message || 'Pons simulation failed.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('simulating');
    try {
      if (!deploymentDraft?.name.trim() || !/^[A-Za-z0-9]{2,10}$/.test(deploymentDraft.symbol.trim())) throw new Error('Enter a token name and a symbol of 2–10 letters or numbers.');
      if (!Number.isFinite(Number(deploymentDraft.buyFee)) || Number(deploymentDraft.buyFee) < 1 || Number(deploymentDraft.buyFee) > 10 || !Number.isFinite(Number(deploymentDraft.sellFee)) || Number(deploymentDraft.sellFee) < 1 || Number(deploymentDraft.sellFee) > 10) throw new Error('Buy and sell tax must each be between 1% and 10%.');
      const clanker = await getClankerClient();
      const result = await clanker.deploySimulate(makeDeploymentConfig(), { account: walletAddress });
      if (result?.error) throw result.error;
      setDeploymentStage('ready');
      notify('Simulation successful. Review the details, then confirm deployment.');
    } catch (error) {
      setDeploymentStage('draft');
      setDeploymentError(error?.shortMessage || error?.message || 'Simulation failed.');
    } finally { setDeploymentBusy(false); }
  };
  const deployToken = async () => {
    if (!deploymentDraft || deploymentBusy || ['sending','confirming','complete','uncertain'].includes(deploymentStage)) return;
    if (deploymentEngine === 'pons') {
      if (!ponsLaunchRequest || ponsLaunchRequest.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) { setDeploymentError('Wallet changed. Run simulation again before signing.'); setDeploymentStage('draft'); return; }
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('sending');
      let submittedHash = '';
      try {
        await connectedWallet.switchChain(4663);
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        submittedHash = await wallet.writeContract(ponsLaunchRequest.request);
        setDeploymentTx(submittedHash); setDeploymentStage('confirming');
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const receipt = await publicClient.waitForTransactionReceipt({ hash: submittedHash });
        if (receipt.status !== 'success') throw new Error('Pons launch transaction reverted. Check the transaction on Robinhood Explorer.');
        const logs = await publicClient.getLogs({ address: PONS_V2_FACTORY, fromBlock: receipt.blockNumber, toBlock: receipt.blockNumber });
        let tokenAddress = '';
        for (const log of logs) {
          try { const decoded = decodeEventLog({ abi: PONS_V2_ABI, data: log.data, topics: log.topics }); if (decoded.eventName === 'TokenLaunched' && decoded.args.deployer?.toLowerCase() === walletAddress.toLowerCase()) { tokenAddress = decoded.args.token; break; } } catch {}
        }
        if (!tokenAddress) throw new Error('Transaction confirmed, but the token address could not be decoded. Open the transaction to verify the launch.');
        setDeploymentAddress(tokenAddress); setDeploymentStage('complete'); setPonsLaunchRequest(null); notify('Token launched successfully on Pons.');
      } catch (error) { setDeploymentStage(submittedHash ? 'uncertain' : 'failed'); setDeploymentError(error?.shortMessage || error?.message || 'Pons deployment failed. Check wallet activity before retrying.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('sending');
    let submittedHash = '';
    let uncertainSend = false;
    try {
      const clanker = await getClankerClient();
      const { txHash, waitForTransaction, error } = await clanker.deploy(makeDeploymentConfig());
      if (error) {
        if (error?.data?.rawName === 'SEND_UNCERTAIN') { uncertainSend = true; throw new Error('Wallet/RPC could not confirm submission. Check your wallet activity before trying again. ' + (error.message || '')); }
        throw error;
      }
      if (txHash) { submittedHash = txHash; setDeploymentTx(txHash); }
      setDeploymentStage('confirming');
      const result = await waitForTransaction();
      if (result?.error) throw result.error;
      setDeploymentAddress(result.address || '');
      setDeploymentStage('complete');
      notify('Drop is live onchain successfully on Base.');
    } catch (error) {
      setDeploymentStage(submittedHash || uncertainSend ? 'uncertain' : 'failed');
      setDeploymentError(error?.shortMessage || error?.message || 'Deployment failed. Check wallet activity before retrying.');
    } finally { setDeploymentBusy(false); }
  };
  const analyzeAddress = async (e) => {
    e.preventDefault();
    setAnalysis(null); setAnalysisError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(analysisAddress.trim())) { setAnalysisError('Enter a valid wallet or contract address.'); return; }
    setAnalysisLoading(true);
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: analysisAddress.trim() }) });
      const contentType = response.headers.get('content-type') || '';
      const responseText = await response.text();
      let data;
      if (contentType.toLowerCase().includes('application/json')) {
        try { data = JSON.parse(responseText); }
        catch { throw new Error('Address analysis returned an invalid JSON response. Please try again.'); }
      } else {
        throw new Error(response.status === 404
          ? 'Address analysis API is not available on this deployment yet. Please try again shortly.'
          : 'Address analysis service returned a webpage instead of data. Please try again shortly.');
      }
      if (!response.ok) throw new Error(data?.error || 'Address analysis failed.');
      setAnalysis(data);
    } catch (error) { setAnalysisError(error.message || 'Unable to analyze this address.'); }
    finally { setAnalysisLoading(false); }
  };

  const basePublicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
  const loadWalletPortfolio = async () => {
    if (!walletAddress) return;
    setWalletError('');
    try {
      const balance = await basePublicClient.getBalance({ address: walletAddress });
      setNativeBalance(formatEther(balance));
      if (customToken?.address) {
        const [raw, decimals] = await Promise.all([
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] }),
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'decimals' })
        ]);
        setCustomTokenBalance(formatUnits(raw, decimals));
      }
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Unable to load wallet balances.'); }
  };
  useEffect(() => { if (authenticated && walletAddress) loadWalletPortfolio(); }, [authenticated, walletAddress, customToken?.address]);
  const walletClientForAction = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect your Privy wallet first.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    return createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
  };
  const addPortfolioToken = async () => {
    setWalletError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(tokenContractInput.trim())) { setWalletError('Enter a valid ERC-20 contract address.'); return; }
    setWalletBusy(true);
    try {
      const address = tokenContractInput.trim();
      const [symbol, decimals] = await Promise.all([
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
      ]);
      setCustomToken({ address, symbol, decimals: Number(decimals) });
      setTokenContractInput('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Could not read this ERC-20 token.'); }
    finally { setWalletBusy(false); }
  };
  const sendWalletAsset = async (event) => {
    event.preventDefault();
    setWalletError(''); setWalletTx('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(sendTo.trim())) { setWalletError('Enter a valid destination address.'); return; }
    if (!sendAmount || !Number.isFinite(Number(sendAmount)) || Number(sendAmount) <= 0) { setWalletError('Enter an amount greater than zero.'); return; }
    if (!window.confirm('Review the destination and amount carefully. Continue to your wallet for transaction approval?')) return;
    setWalletBusy(true);
    try {
      const walletClient = await walletClientForAction();
      let hash;
      if (sendAsset === 'ETH') {
        hash = await walletClient.sendTransaction({ account: walletAddress, to: sendTo.trim(), value: parseEther(sendAmount) });
      } else {
        const token = sendAsset === 'USDC' ? { address: TOKEN_ADDRESSES.USDC, decimals: 6 } : sendAsset === 'WETH' ? { address: TOKEN_ADDRESSES.WETH, decimals: 18 } : customToken;
        if (!token) throw new Error('Add an ERC-20 token contract first.');
        const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [sendTo.trim(), parseUnits(sendAmount, token.decimals)] });
        hash = await walletClient.sendTransaction({ account: walletAddress, to: token.address, data });
      }
      setWalletTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      await loadWalletPortfolio();
      notify('Transfer confirmed on Base.');
      setSendAmount('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Transfer failed. Check your wallet activity before retrying.'); }
    finally { setWalletBusy(false); }
  };
  const resolveSwapToken = async (value) => {
    const address = value === 'ETH' ? UNISWAP_V3.weth : value.trim().toLowerCase();
    if (!/^0x[a-f0-9]{40}$/.test(address)) throw new Error('Enter a valid ERC-20 token address.');
    const [symbol, decimals] = await Promise.all([
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
    ]);
    return { address, symbol: String(symbol), decimals: Number(decimals), native: value === 'ETH' };
  };
  const getSwapQuote = async (event) => {
    event?.preventDefault();
    setSwapError(''); setSwapQuote(null); setSwapTx('');
    if (!authenticated || !walletAddress) { setSwapError('Connect your Privy wallet first.'); return; }
    if (!swapAmount || !Number.isFinite(Number(swapAmount)) || Number(swapAmount) <= 0) { setSwapError('Enter an amount greater than zero.'); return; }
    if (!/^(0\.1|0\.5|1|2)$/.test(swapSlippage)) { setSwapError('Choose a slippage setting between 0.1% and 2%.'); return; }
    setSwapBusy(true);
    try {
      const [input, output] = await Promise.all([resolveSwapToken(swapTokenIn), resolveSwapToken(swapTokenOut)]);
      if (input.address === output.address) throw new Error('Choose two different tokens.');
      const amountIn = parseUnits(swapAmount, input.decimals);
      const inputBalance = input.native
        ? await basePublicClient.getBalance({ address: walletAddress })
        : await basePublicClient.readContract({ address: input.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] });
      if (inputBalance < amountIn) {
        const available = formatUnits(inputBalance, input.decimals);
        throw new Error(`Insufficient ${input.symbol} balance. Available: ${Number(available).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${input.symbol}.`);
      }
      const fees = [500, 3000, 10000];
      const candidates = await Promise.all(fees.map(async fee => {
        try {
          const pool = await basePublicClient.readContract({ address: UNISWAP_V3.factory, abi: factoryAbi, functionName: 'getPool', args: [input.address, output.address, fee] });
          if (!pool || pool === '0x0000000000000000000000000000000000000000') return null;
          const result = await basePublicClient.readContract({ address: UNISWAP_V3.quoter, abi: quoterAbi, functionName: 'quoteExactInputSingle', args: [{ tokenIn: input.address, tokenOut: output.address, amountIn, fee, sqrtPriceLimitX96: 0n }] });
          return { fee, amountOut: result[0], gasEstimate: result[3] };
        } catch { return null; }
      }));
      const best = candidates.filter(Boolean).sort((a,b) => a.amountOut > b.amountOut ? -1 : 1)[0];
      if (!best) throw new Error('No direct Uniswap v3 pool with liquidity was found for this pair on Base.');
      const minOut = best.amountOut * BigInt(Math.round((100 - Number(swapSlippage)) * 100)) / 10000n;
      setSwapInMeta(input); setSwapOutMeta(output);
      setSwapQuote({ ...best, amountIn, minOut, expected: formatUnits(best.amountOut, output.decimals), minimum: formatUnits(minOut, output.decimals) });
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Unable to get a Uniswap quote.'); }
    finally { setSwapBusy(false); }
  };
  const executeSwap = async () => {
    if (!swapQuote || !swapInMeta || !swapOutMeta) return;
    if (!window.confirm('Review the swap in your Privy wallet. Continue?')) return;
    setSwapBusy(true); setSwapError(''); setSwapTx('');
    try {
      const walletClient = await walletClientForAction();
      if (swapInMeta.native) {
        const wrapHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: UNISWAP_V3.weth, abi: wethAbi, functionName: 'deposit', value: swapQuote.amountIn });
        await basePublicClient.waitForTransactionReceipt({ hash: wrapHash });
      }
      const allowance = await basePublicClient.readContract({ address: swapInMeta.address, abi: erc20Abi, functionName: 'allowance', args: [walletAddress, UNISWAP_V3.router] });
      if (allowance < swapQuote.amountIn) {
        const approvalHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: swapInMeta.address, abi: erc20Abi, functionName: 'approve', args: [UNISWAP_V3.router, swapQuote.amountIn] });
        await basePublicClient.waitForTransactionReceipt({ hash: approvalHash });
      }
      const swapParams = { tokenIn: swapInMeta.address, tokenOut: swapOutMeta.address, fee: swapQuote.fee, recipient: swapOutMeta.native ? UNISWAP_V3.router : walletAddress, amountIn: swapQuote.amountIn, amountOutMinimum: swapQuote.minOut, sqrtPriceLimitX96: 0n };
      let hash;
      if (swapOutMeta.native) {
        const swapCall = encodeFunctionData({ abi: swapRouterAbi, functionName: 'exactInputSingle', args: [swapParams] });
        const unwrapCall = encodeFunctionData({ abi: swapRouterNativeOutAbi, functionName: 'unwrapWETH9', args: [swapQuote.minOut, walletAddress] });
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router,
          abi: swapRouterNativeOutAbi, functionName: 'multicall', args: [[swapCall, unwrapCall]]
        });
      } else {
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router, abi: swapRouterAbi, functionName: 'exactInputSingle',
          args: [swapParams]
        });
      }
      setSwapTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      setSwapQuote(null); setSwapAmount('');
      await loadWalletPortfolio();
      notify('Uniswap swap confirmed on Base.');
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Swap failed. Check wallet activity before retrying.'); }
    finally { setSwapBusy(false); }
  };
  const isLegalPage = (window.location.pathname === '/legal' || window.location.pathname === '/legal/');
  if (isLegalPage) return <LegalPage />;
  const isMusicStudioPage = (window.location.pathname === '/studio' || window.location.pathname === '/studio/');
  if (isMusicStudioPage) return <MusicStudioPage />;
  const isCommandPage = (window.location.pathname === '/command' || window.location.pathname === '/command/');
  if (isCommandPage) return <main className="site-shell command-page">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links command-nav"><a href="/">Home</a><a href="/studio" onClick={event => { event.preventDefault(); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/#market">Discover</a><a href="/#analyze">Analyze</a></nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? notify('Wallet connected on Base.') : login()} disabled={!privyReady}>{authenticated ? 'Wallet Connected' : 'Connect Wallet'} </button></div>
    </header>
    <section className="command-page-main">
      <div className="command-page-intro"><a href="/" className="command-back">← Back to Clanktune</a><div className="eyebrow"><span className="eyebrow-dot"/> TOKEN LAUNCH / BASE MAINNET</div><h1>Launch<br/><em>Studio.</em></h1><p>Turn your music community into an onchain drop. Set your token identity, connect your wallet, and launch through Clanker on Base.</p><div className="command-trust"><ShieldCheck size={14}/> Your wallet signs every on-chain transaction.</div></div>
      <div className="command-workspace">
        <CommandMusicPlayer/>
        <section className="wallet-dashboard">
          <div className="wallet-dash-head"><div><span className="eyebrow">PRIVY EMBEDDED WALLET</span><h2>Wallet <em>overview.</em></h2></div><button type="button" className="wallet-refresh" disabled={!authenticated || walletBusy} onClick={loadWalletPortfolio}>↻ Refresh</button></div>
          {!authenticated ? <div className="wallet-connect-prompt"><p>Connect your wallet to manage the ETH and tokens behind your next onchain release.</p><button type="button" className="launch-button" onClick={login}>Connect wallet </button></div> : <>
            <div className="wallet-address-card"><small>YOUR BASE ADDRESS</small><strong>{walletAddress}</strong><div><button type="button" onClick={() => {navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy address</button><a href={'https://basescan.org/address/'+walletAddress} target="_blank" rel="noreferrer">View on BaseScan ↗</a></div></div>
            <div className="wallet-balance-grid"><div><small>BASE ETH BALANCE</small><strong>{Number(nativeBalance).toFixed(6)} ETH</strong><span>Native asset · Base</span></div>{customToken && <div><small>{customToken.symbol} BALANCE</small><strong>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})} {customToken.symbol}</strong><span>ERC-20 · Base</span></div>}</div>
            <div className="wallet-tabs"><button className={walletTab==='portfolio'?'active':''} onClick={()=>setWalletTab('portfolio')}>Portfolio</button><button className={walletTab==='receive'?'active':''} onClick={()=>setWalletTab('receive')}>Receive</button><button className={walletTab==='send'?'active':''} onClick={()=>setWalletTab('send')}>Send</button><button className={walletTab==='swap'?'active':''} onClick={()=>setWalletTab('swap')}>Swap</button></div>
            {walletTab==='portfolio' && <div className="wallet-tab-panel"><div className="wallet-asset-row"><span className="wallet-coin">Ξ</span><div><strong>Ethereum</strong><small>ETH · Base</small></div><b>{Number(nativeBalance).toFixed(6)} ETH</b></div>{customToken && <div className="wallet-asset-row"><span className="wallet-coin token-coin">{customToken.symbol.slice(0,2)}</span><div><strong>{customToken.symbol}</strong><small>{customToken.address.slice(0,8)}…{customToken.address.slice(-6)}</small></div><b>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})}</b></div>}<div className="wallet-add-token"><input value={tokenContractInput} onChange={e=>setTokenContractInput(e.target.value)} placeholder="Add ERC-20 contract address"/><button type="button" onClick={addPortfolioToken} disabled={walletBusy}>Add token</button></div><small className="wallet-footnote">ETH balance is read directly from Base. Add an ERC-20 contract to inspect its balance. Token prices and total USD valuation are not yet available in this wallet view.</small></div>}
            {walletTab==='receive' && <div className="wallet-tab-panel wallet-receive"><img alt="Wallet address QR code" src={'https://api.qrserver.com/v1/create-qr-code/?size=168x168&data='+encodeURIComponent(walletAddress)}/><div><strong>Receive on Base</strong><p>Send only Base-compatible assets to this address. Sending assets on another network may result in permanent loss.</p><button type="button" onClick={()=>{navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy wallet address</button></div></div>}
            {walletTab==='send' && <form className="wallet-tab-panel wallet-send" onSubmit={sendWalletAsset}><label>Asset<select value={sendAsset} onChange={e=>setSendAsset(e.target.value)}><option value="ETH">ETH</option><option value="USDC">USDC</option><option value="WETH">WETH</option>{customToken && <option value="TOKEN">{customToken.symbol}</option>}</select></label><label>Recipient address<input value={sendTo} onChange={e=>setSendTo(e.target.value)} placeholder="0x…" autoComplete="off"/></label><label>Amount<input value={sendAmount} onChange={e=>setSendAmount(e.target.value)} placeholder="0.00" inputMode="decimal"/></label><button type="submit" disabled={walletBusy}>{walletBusy?'Waiting for wallet…':'Review & send'}</button><small>Transactions are signed by your Privy wallet. Network: Base mainnet.</small></form>}
            {walletTab==='swap' && <div className="wallet-tab-panel wallet-swap wallet-swap-form">
              <div className="swap-heading"><span className="swap-mark">⇄</span><div><strong>Swap on Base</strong><small>UNISWAP V3 · DIRECT ON-CHAIN ROUTING</small></div></div>
              <form onSubmit={getSwapQuote}>
                <label>Pay with
                  <SwapCoinPicker
                    value={swapTokenIn}
                    open={swapInPickerOpen}
                    setOpen={setSwapInPickerOpen}
                    onChange={value => { setSwapTokenIn(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Receive
                  <SwapCoinPicker
                    value={swapTokenOut}
                    open={swapOutPickerOpen}
                    setOpen={setSwapOutPickerOpen}
                    onChange={value => { setSwapTokenOut(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Amount<input value={swapAmount} onChange={e=>{setSwapAmount(e.target.value);setSwapQuote(null);}} placeholder="0.00" inputMode="decimal"/></label>
                <label>Slippage<select value={swapSlippage} onChange={e=>setSwapSlippage(e.target.value)}><option value="0.1">0.1%</option><option value="0.5">0.5%</option><option value="1">1.0%</option><option value="2">2.0%</option></select></label>
                <button type="submit" disabled={swapBusy || !authenticated}>{swapBusy?'Fetching quote…':'Get swap quote'}</button>
              </form>
              {swapQuote && <div className="swap-quote"><div><small>ESTIMATED RECEIVE</small><strong>{Number(swapQuote.expected).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</strong></div><p>Minimum received: {Number(swapQuote.minimum).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</p><p>Uniswap v3 fee tier: {(swapQuote.fee/10000).toFixed(2)}% · Slippage: {swapSlippage}%</p><button type="button" onClick={executeSwap} disabled={swapBusy}>{swapBusy?'Confirming…':'Approve & swap'}</button></div>}
              <small>Direct single-pool Uniswap v3 swaps on Base. ETH input is wrapped to WETH first. Token approvals are limited to the quoted amount. Review every wallet prompt.</small>
              {swapError && <p className="wallet-error" role="alert">{swapError}</p>}
              {swapTx && <p className="wallet-tx">Swap transaction: <a href={'https://basescan.org/tx/'+swapTx} target="_blank" rel="noreferrer">{swapTx.slice(0,12)}…{swapTx.slice(-8)} ↗</a></p>}
            </div>}
            {walletError && <p className="wallet-error" role="alert">{walletError}</p>}{walletTx && <p className="wallet-tx">Transaction: <a href={'https://basescan.org/tx/'+walletTx} target="_blank" rel="noreferrer">{walletTx.slice(0,12)}…{walletTx.slice(-8)} ↗</a></p>}
          </>}
        </section>
        <div className="agent-window"><div className="window-bar"><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="agent-greeting"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><div><strong>{authenticated ? 'Wallet connected' : 'Welcome to Clanktune.'}</strong><small>{authenticated ? shortAddress : 'Your music launch companion'}</small></div><span className="network-pill">{deploymentEngine === 'pons' ? 'ON ROBINHOOD' : 'ON BASE'}</span></div><div className="command-panel"><small>{authenticated ? 'PRIVY WALLET CONNECTED · BASE' : 'CLANKER V5 · MUSIC TOKEN LAUNCHPAD'}</small><strong>{authenticated ? 'What are we dropping today?' : 'Connect your wallet to start your first drop.'}</strong><div className="suggestions"><button type="button" onClick={() => setCommand('swap 0.1 ETH to USDC')}>Swap ETH → USDC</button><button type="button" onClick={() => {setWalletTab('send');setCommandFeedback('Enter the exact amount and destination address in the Send panel, then review carefully.');}}>Send USDC</button><button type="button" onClick={() => setCommand('Launch a music community token called Afterhours ticker AFTER')}>Launch a music token</button></div></div><form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try: launch a token for my music community" aria-label="Describe your music token launch"/><button aria-label="Run command"></button></form>{commandFeedback && <div className="command-feedback" role="status">{commandFeedback}</div>}{deploymentDraft && <div className="agent-builder"><div className="builder-heading"><strong>New music drop</strong><span>{deploymentEngine === 'pons' ? 'PONS · ROBINHOOD CHAIN' : 'CLANKER V5 · BASE'}</span></div><label>Launch engine<select value={deploymentEngine} onChange={e=>{setDeploymentEngine(e.target.value);setDeploymentStage('draft');setDeploymentError('');setDeploymentTx('');setDeploymentAddress('');}}><option value="clanker">Clanker · Base</option><option value="pons" disabled>Pons · Robinhood Chain (coming soon)</option></select></label><label>Drop name / token name<input value={deploymentDraft.name} onChange={e => updateDraft('name',e.target.value)} maxLength={32}/></label><label>Ticker / symbol<input value={deploymentDraft.symbol} onChange={e => updateDraft('symbol',e.target.value.toUpperCase())} maxLength={10}/></label><label>Description<textarea value={deploymentDraft.description} onChange={e => updateDraft('description',e.target.value)} rows={2} maxLength={500} placeholder="Tell the story behind this music community…"/></label><section className="song-upload-panel"><div className="song-upload-heading"><strong>Attach your original song</strong><span>MP3 · WAV · FLAC / MAX 15 MB</span></div><label>Song title<input value={songTitle} onChange={e => setSongTitle(e.target.value)} maxLength={64} placeholder="Your track title"/></label><label>Artist name<input value={songArtist} onChange={e => setSongArtist(e.target.value)} maxLength={64} placeholder="Artist or creator name"/></label><label className="song-file-picker"><input type="file" accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac" onChange={handleSongSelect} disabled={songUploading || deploymentBusy}/><span>{songUploading ? 'Uploading song…' : songFile ? 'Choose another audio file' : 'Choose audio file'}</span></label>{songPreview && <div className="song-preview"><div><strong>{songFile?.name}</strong><small>{songUrl ? 'Uploaded and attached to this token draft' : 'Local preview'}</small></div><audio controls preload="metadata" src={songPreview}/></div>}<p>Your audio is hosted separately from the token. By uploading, you confirm you own or have permission to distribute it. Token ownership does not grant music copyright or royalty rights.</p></section><div className="artwork-upload-field"><label>Token artwork <span className="optional-label">JPG / PNG · MAX 1 MB</span></label><div className="artwork-upload-control">{imagePreview && <img className="artwork-upload-preview" src={imagePreview} alt="Selected token artwork preview"/>}<label className="artwork-pick-button"><input type="file" accept="image/jpeg,image/png" onChange={handleArtworkSelect} disabled={imageUploading || deploymentBusy}/><span>{imageUploading ? 'Uploading artwork…' : imagePreview ? 'Choose another image' : 'Choose from gallery'}</span></label>{imagePreview && !imageUploading && <span className="artwork-upload-done">UPLOADED</span>}</div>{!imagePreview && <input className="artwork-url-fallback" value={deploymentDraft.image} onChange={e => { updateDraft('image',e.target.value); setImagePreview(''); }} placeholder="Or paste an IPFS / HTTPS image URL"/>}</div><label>Artist or community X URL <span className="optional-label">OPTIONAL</span><input value={deploymentDraft.socialUrl} onChange={e => updateDraft('socialUrl',e.target.value)} placeholder="https://x.com/…"/></label>{deploymentEngine === 'clanker' ? <div className="builder-fees"><label>Buy tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.buyFee} onChange={e => updateDraft('buyFee',e.target.value)}/></label><label>Sell tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.sellFee} onChange={e => updateDraft('sellFee',e.target.value)}/></label></div> : <><div className="pons-engine-note"><strong>pons V2 · Robinhood Chain</strong><span>Native ETH launch · bonding-curve start · supply, launch fee and active configuration are read live from the verified factory before signing.</span><span>Your Privy wallet signs directly on-chain. No private key is sent to Clanktune or Pons.</span><div className="pons-engine-links"><a href="https://ponsfamily.com" target="_blank" rel="noreferrer">Open Pons launchpad ↗</a><a href="https://docs.ponsfamily.com/v2" target="_blank" rel="noreferrer">Integration docs ↗</a></div></div></>}{deploymentError && <p className="builder-error" role="alert">{deploymentError}</p>}{deploymentAddress ? <div className="builder-success"><strong>Drop is live onchain</strong>{songUrl && <div className="launched-song-player"><span>YOUR RELEASE</span><strong>{songTitle || deploymentDraft.name}</strong>{songArtist && <small>{songArtist}</small>}<audio controls preload="metadata" src={songUrl}/></div>}<span>{deploymentAddress}</span><a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/token/' : 'https://basescan.org/token/')+deploymentAddress} target="_blank" rel="noreferrer">View token ↗</a>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View deployment transaction ↗</a>}</div> : deploymentStage === 'uncertain' ? <div className="builder-success builder-uncertain"><strong>Transaction status needs checking</strong><span>{deploymentTx || 'Wallet/RPC submission could not be confirmed.'}</span>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">Check transaction ↗</a>}<p>Do not submit another launch until you confirm whether this transaction succeeded.</p></div> : <><div className="builder-actions"><button type="button" disabled={deploymentBusy || imageUploading || songUploading || deploymentEngine === 'pons' || ['sending','confirming','complete','uncertain'].includes(deploymentStage)} onClick={deployToken}>{deploymentEngine === 'pons' ? 'Pons launch integration pending' : deploymentBusy ? 'Launching…' : 'Launch token'}</button><button type="button" className="builder-cancel" disabled={deploymentBusy} onClick={() => {setDeploymentDraft(null);setDeploymentStage('');setDeploymentError('');setImagePreview('');}}>Cancel</button></div>{deploymentStage === 'sending' || deploymentStage === 'confirming' ? <p className="builder-status">{deploymentStage === 'sending' ? 'Waiting for wallet approval…' : `Transaction submitted. Waiting for ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'} confirmation…`} {deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View transaction</a>}</p> : deploymentStage === 'ready' ? <p className="builder-status">{deploymentEngine === 'pons' ? `Pons launch requires its direct wallet integration before it can be enabled.` : 'Ready to launch. Your wallet will ask you to approve the on-chain transaction.'}</p> : <p className="builder-status">Launching submits a real on-chain transaction after wallet approval. Network and gas fees apply.</p>}</>}</div>}<div className="agent-foot"><span>{authenticated ? `Your wallet signs every launch · ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'}` : 'Connect your wallet to launch your sound'}</span><Sparkles size={14}/></div><div className="window-network"><span/> {deploymentEngine === 'pons' ? 'ROBINHOOD CHAIN' : 'BASE NETWORK'}</div></div><div className="command-page-note"><span className="live-dot"/> PRIVATE KEY NEVER LEAVES YOUR WALLET</div></div>
    </section>
    <footer className="footer section-wrap"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="/">BACK HOME ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
  return <main className="site-shell">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="/studio" onClick={event => { event.preventDefault(); setMenuOpen(false); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/command" onClick={() => setMenuOpen(false)}>Launch Studio</a><a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a><a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => { window.location.href = '/command'; }} disabled={!privyReady}>{authenticated ? 'Launch App' : 'Launch Agent'} </button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>
    <section className="hero section-wrap" id="home">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> MUSIC CULTURE, ON BASE</div><h1>Music has a new home.<br/><em>Onchain.</em></h1><p className="hero-lede">Clanktune brings music culture to Base — a place to discover music-led tokens, launch a community asset, and give every release an onchain home.</p><div className="hero-actions"><button className="secondary-button" onClick={() => scrollTo('market')}>Discover </button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Token Scanner</button></div><div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> MUSIC CULTURE <i/> POWERED BY BASE</div></div>
      <div className="agent-wrap home-command-card"><div className="agent-window"><div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="home-command-art"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><span className="network-pill">ON BASE</span><HomeMusicPlayer/><h2>Music moves.<br/><em>Communities follow.</em></h2><p>A home for music-led communities, with token launches signed directly by your wallet.</p><a className="primary-button" href="/command">Launch App </a></div><div className="agent-foot"><span>CLANKER V5 · ONCHAIN MUSIC LAUNCHES</span><Sparkles size={14}/></div></div><div className="agent-caption"><ShieldCheck size={14}/> Make music. Build community. Own the culture.</div></div>
    </section>
    <section className="tools-section section-wrap" id="tools"><div className="section-heading"><div><div className="eyebrow cyan">LIVE TOOLS</div><h2>Make noise onchain.</h2><p>Discover emerging music communities, explore token activity, and launch a project with your wallet.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} </button></article>)}</div></section>
    <section className="market-section section-wrap" id="market"><div className="market-head"><div><div className="eyebrow cyan">THE SOUND OF ONCHAIN</div><h2>Fresh drops on Base </h2><p>Discover the latest tokens moving through the onchain music scene.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') setShowAll(true);}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} </button></div></div><div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search drops, artists, tokens..." aria-label="Search tokens"/></div>{(marketLoading || marketError) && <div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError}</div>}<div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i} role="button" tabIndex={0} onClick={() => setSelectedToken(token)} onKeyDown={e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedToken(token); } }}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.image ? <img src={token.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><div className="token-card-actions"><button className={watchlist.includes(token.address || token.ticker) ? 'watch-button saved' : 'watch-button'} aria-label={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} title={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} onClick={e => { e.stopPropagation(); toggleWatchlist(token); }}><Sparkles size={13}/></button><span className="hot-pill"><Zap size={10}/> HOT</span></div></div><div className="token-stats token-stats-market"><div><small>Price</small><strong>{token.price}</strong></div><div><small>Market cap</small><strong>{token.marketCap}</strong></div><div className="align-right"><small>24h volume</small><strong>{token.volume}</strong></div></div><div className="token-bottom"><span>24h {token.change}</span><span>{token.date}</span></div></article>)}</div>{nextCursor && <div className="market-load-more"><button type="button" onClick={loadMoreTokens} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more tokens'}</button></div>}{!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">{tab === 'Watchlist' ? 'Your watchlist is empty. Save tokens with the star control on any token card.' : 'No tokens match your search.'}</div>}</section>
    <section className="simple-section section-wrap" id="analyze">
      <div className="eyebrow cyan">TOKEN SCANNER / BASE MAINNET</div>
      <h2>Explore any token.</h2>
      <p className="section-intro">Inspect a Base wallet or token contract. Review ETH balances, contract details, and available token metadata before interacting.</p>
      <form className="analyzer-form" onSubmit={analyzeAddress}>
        <input value={analysisAddress} onChange={e => setAnalysisAddress(e.target.value)} placeholder="Paste a Base wallet or contract address (0x…)" aria-label="Base wallet or contract address"/>
        <button type="submit" disabled={analysisLoading}>{analysisLoading ? 'Scanning…' : 'Scan address'}</button>
      </form>
      {analysisError && <p className="analyzer-error" role="alert">{analysisError}</p>}
      {analysis && <div className="analysis-result">
        <div className="analysis-result-head">
          <div><span className="result-label">ADDRESS TYPE</span><strong>{analysis.type === 'contract' ? 'Smart contract' : 'Wallet address'}</strong></div>
          <span className="network-pill">BASE MAINNET</span>
        </div>
        <div className="analysis-address">{analysis.address}</div>
        <div className="analysis-metrics">
          <div><small>ETH balance</small><strong>{Number(analysis.balanceEth).toFixed(6)} ETH</strong></div>
          <div><small>Transactions sent</small><strong>{Number(analysis.transactionCount || 0).toLocaleString('en-US')}</strong></div>
          {analysis.contract && <div><small>Contract bytecode</small><strong>{Number(analysis.contract.bytecodeBytes || 0).toLocaleString('en-US')} bytes</strong></div>}
          {analysis.token && <>
            <div><small>Token name</small><strong>{analysis.token.name || 'Not available'}</strong></div>
            <div><small>Symbol</small><strong>{analysis.token.symbol || 'Not available'}</strong></div>
            <div><small>Decimals</small><strong>{analysis.token.decimals ?? '—'}</strong></div>
            <div><small>Total supply</small><strong>{analysis.token.totalSupply || 'Not available'}</strong></div>
          </>}
        </div>
        {analysis.token?.market && <div className="scanner-market">
          <div className="scanner-market-head"><strong>Live market snapshot</strong><span>DEXSCREENER · BASE</span></div>
          <div className="scanner-market-grid">
            <div><small>Price</small><strong>{analysis.token.market.priceUsd == null ? '—' : '$' + Number(analysis.token.market.priceUsd).toPrecision(6)}</strong></div>
            <div><small>Liquidity</small><strong>{analysis.token.market.liquidityUsd == null ? '—' : '$' + Number(analysis.token.market.liquidityUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h volume</small><strong>{analysis.token.market.volume24hUsd == null ? '—' : '$' + Number(analysis.token.market.volume24hUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>Market cap / FDV</small><strong>{analysis.token.market.marketCapUsd == null ? '—' : '$' + Number(analysis.token.market.marketCapUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h change</small><strong>{analysis.token.market.change24h == null ? '—' : (analysis.token.market.change24h > 0 ? '+' : '') + Number(analysis.token.market.change24h).toFixed(2) + '%'}</strong></div>
            <div><small>Pool</small><strong>{analysis.token.market.dexId || 'Not available'}</strong></div>
          </div>
          {analysis.token.market.url && <a href={analysis.token.market.url} target="_blank" rel="noreferrer">Open trading pair</a>}
        </div>}
        <a href={analysis.blockExplorer} target="_blank" rel="noreferrer">View address on BaseScan</a>
      </div>}
      <p className="analyzer-disclaimer">READ-ONLY LOOKUP · BASE MAINNET · NO TRANSACTIONS ARE SIGNED</p>
    </section>
    
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="#home">BACK TO TOP ↑</a></footer>
    {selectedToken && <div className="token-modal-backdrop" onClick={() => setSelectedToken(null)}><section className="token-modal" role="dialog" aria-modal="true" aria-label={selectedToken.name + ' release details'} onClick={e => e.stopPropagation()}><button className="token-modal-close" onClick={() => setSelectedToken(null)} aria-label="Close token details"><X size={18}/></button><div className="eyebrow cyan">CLANKTUNE RELEASE</div><div className="token-modal-title"><div className={'token-avatar '+selectedToken.tone}>{selectedToken.image ? <img src={selectedToken.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : selectedToken.symbol}</div><div><h3>{selectedToken.name}</h3><span>{selectedToken.ticker} · BASE</span></div></div>{selectedToken.audioUrl && <div className="release-player"><div className="release-player-copy"><small>NOW PLAYING</small><strong>{selectedToken.trackTitle || selectedToken.name}</strong>{selectedToken.artist && <span>{selectedToken.artist}</span>}</div><audio controls preload="none" src={selectedToken.audioUrl}>Your browser does not support audio playback.</audio></div>}{selectedToken.description && <p className="release-description">{selectedToken.description}</p>}<div className="token-modal-stats"><div><small>Price</small><strong>{selectedToken.price}</strong></div><div><small>Market cap</small><strong>{selectedToken.marketCap}</strong></div><div><small>24h volume</small><strong>{selectedToken.volume}</strong></div><div><small>24h change</small><strong>{selectedToken.change}</strong></div></div><div className="token-modal-address"><small>CONTRACT ADDRESS</small><span>{selectedToken.address || 'Contract address not supplied by market feed'}</span></div><div className="release-links">{selectedToken.address && <><a className="token-modal-link" href={'https://basescan.org/token/'+selectedToken.address} target="_blank" rel="noreferrer">BaseScan</a><a className="token-modal-link" href={'https://www.clanker.world/clanker/'+selectedToken.address} target="_blank" rel="noreferrer">Clanker</a></>}</div><p>Market data may be delayed. Audio is provided by the creator; token ownership does not automatically grant music copyright or royalty rights. Verify contract details before interacting.</p></section></div>}
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}
 + String(symbol).replace(/^\\$/, ''), symbol:String(symbol).slice(0,1).toUpperCase(), image, audioUrl, trackTitle, artist, description, price:money(price), marketCap:money(marketCap), change:change === null ? '—' : (Number(change) > 0 ? '+' : '') + Number(change).toFixed(2) + '%', volume:volume === null ? '—' : money(volume), date:parsedDate, address, tone:['mint','silver','peach','violet','purple','blue'][i % 6] };
}
const TOKEN_ADDRESSES = { USDC: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', WETH: '0x4200000000000000000000000000000000000006' };
const UNISWAP_V3 = {
  factory: '0x33128a8fc17869897dce68ed026d694621f6fdfd',
  quoter: '0x3d4e44eb1374240ce5f1b871ab261cd16335b76a',
  router: '0x2626664c2603336e57b271c5c0b26f421741e481',
  weth: '0x4200000000000000000000000000000000000006'
};
const factoryAbi = [{type:'function',name:'getPool',stateMutability:'view',inputs:[{name:'tokenA',type:'address'},{name:'tokenB',type:'address'},{name:'fee',type:'uint24'}],outputs:[{name:'pool',type:'address'}]}];
const quoterAbi = [{type:'function',name:'quoteExactInputSingle',stateMutability:'nonpayable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},{name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksCrossed',type:'uint32'},{name:'gasEstimate',type:'uint256'}]}];
const swapRouterAbi = [{type:'function',name:'exactInputSingle',stateMutability:'payable',inputs:[{name:'params',type:'tuple',components:[{name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},{name:'recipient',type:'address'},{name:'amountIn',type:'uint256'},{name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}]}],outputs:[{name:'amountOut',type:'uint256'}]}];
const wethAbi = [{type:'function',name:'deposit',stateMutability:'payable',inputs:[],outputs:[]}];

const swapRouterNativeOutAbi = [
  {type:'function',name:'multicall',stateMutability:'payable',inputs:[{name:'data',type:'bytes[]'}],outputs:[{name:'results',type:'bytes[]'}]},
  {type:'function',name:'unwrapWETH9',stateMutability:'payable',inputs:[{name:'amountMinimum',type:'uint256'},{name:'recipient',type:'address'}],outputs:[]}
];
function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function SwapTokenIcon({ type, symbol }) {
  if (type === 'usdc') return <span className="swap-token-icon usdc" aria-label="USDC logo"><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#2775CA"/><path d="M20 7.5v3.1m0 18.8v3.1M25.7 14.2c-.9-1.1-2.5-1.8-4.8-1.8-3 0-5 1.4-5 3.6 0 5.4 9.8 2.2 9.8 7.6 0 2.2-2 3.9-5.5 3.9-2.5 0-4.5-.8-5.8-2.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"/><path d="M9.7 13.5a12.5 12.5 0 0 0 0 13m20.6 0a12.5 12.5 0 0 0 0-13" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg></span>;
  if (type === 'eth' || type === 'weth') return <span className="swap-token-icon eth" aria-label={type === 'weth' ? 'Wrapped Ether logo' : 'Ethereum logo'}><svg viewBox="0 0 40 40" role="img"><circle cx="20" cy="20" r="20" fill="#627EEA"/><g fill="#fff"><path d="M20 6.5 10.8 21.1 20 25.3l9.2-4.2L20 6.5Z" opacity=".95"/><path d="m20 27.1-9.2-4.2L20 33.5l9.2-10.6-9.2 4.2Z" opacity=".7"/></g></svg></span>;
  return <span className="swap-coin-symbol">{symbol || '?'}</span>;
}
function SwapCoinPicker({ value, onChange, options, open, setOpen }) {
  const selected = options.find(option => option.value === value) || options[0];
  return <div className="swap-coin-picker">
    <button type="button" className={`swap-coin-trigger ${open ? 'is-open' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
      <SwapTokenIcon type={selected?.icon} symbol={selected?.symbol} />
      <span className="swap-coin-copy"><strong>{selected?.label || 'Select coin'}</strong><small>{selected?.detail || 'Base network'}</small></span>
      <span className="swap-coin-chevron">⌄</span>
    </button>
    {open && <div className="swap-coin-menu">{options.map(option => <button type="button" key={option.value} className={option.value === value ? 'selected' : ''} onClick={() => { onChange(option.value); setOpen(false); }}>
      <SwapTokenIcon type={option.icon} symbol={option.symbol} /><span className="swap-coin-copy"><strong>{option.label}</strong><small>{option.detail || 'Base network'}</small></span>{option.value === value && <span className="swap-coin-check">✓</span>}
    </button>)}</div>}
  </div>;
}

function AudioSpectrum({ audioRef }) {
  const barsRef = useRef([]);
  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return undefined;
    let context, analyser, source, frame = 0, data;
    let disposed = false;
    const setup = () => {
      if (disposed) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        if (!context) {
          context = new AudioContextClass();
          analyser = context.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.82;
          data = new Uint8Array(analyser.frequencyBinCount);
          source = context.createMediaElementSource(audio);
          source.connect(analyser);
          analyser.connect(context.destination);
        }
        if (context.state === 'suspended') context.resume();
        cancelAnimationFrame(frame);
        const draw = () => {
          if (disposed) return;
          analyser.getByteFrequencyData(data);
          const count = barsRef.current.length;
          for (let i = 0; i < count; i++) {
            const bin = Math.min(data.length - 1, Math.floor(Math.pow(i / count, 1.55) * data.length));
            const energy = data[bin] / 255;
            const neighbor = data[Math.min(data.length - 1, bin + 1)] / 255;
            const level = Math.max(0.035, Math.min(1, energy * 0.82 + neighbor * 0.18));
            const bar = barsRef.current[i];
            if (bar) {
              bar.style.transform = 'scaleY(' + (0.08 + level * 0.92) + ')';
              bar.style.opacity = String(0.35 + level * 0.65);
            }
          }
          frame = requestAnimationFrame(draw);
        };
        draw();
      } catch (error) {
        console.warn('Audio visualizer could not connect:', error);
      }
    };
    const stop = () => cancelAnimationFrame(frame);
    audio.addEventListener('play', setup);
    audio.addEventListener('pause', stop);
    audio.addEventListener('ended', stop);
    if (!audio.paused) setup();
    return () => {
      disposed = true;
      stop();
      audio.removeEventListener('play', setup);
      audio.removeEventListener('pause', stop);
      audio.removeEventListener('ended', stop);
      try { source?.disconnect(); analyser?.disconnect(); context?.close(); } catch {}
    };
  }, [audioRef]);
  return <div className="audio-spectrum is-live" role="img" aria-label="Live audio spectrum synchronized to the playing track">
    <div className="spectrum-label"><span><i /> LIVE AUDIO SIGNAL</span><small>CLANKTUNE VISUALIZER</small></div>
    <div className="spectrum-bars">{Array.from({ length: 42 }, (_, i) => <i key={i} ref={el => { barsRef.current[i] = el; }} />)}</div>
    <div className="spectrum-footer"><span>REAL-TIME FREQUENCY</span><span>SYNCED TO TRACK</span></div>
  </div>;
}
function CommandMusicPlayer() {
  const audioRef = useRef(null);
  const [playError, setPlayError] = useState('');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setPlayError('Tap Play to start the music — your browser blocked autoplay.'));
  }, []);
  return <section className="command-music-player">
    <div className="command-music-head"><div><span className="eyebrow">CLANKTUNE RADIO / FEATURED TRACK</span><h2>ClankTune on Base.</h2></div><a href="https://x.com/ClankTune" target="_blank" rel="noreferrer">CLANKTUNE </a></div>
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setPlayError('')} />
    {playError && <p className="command-music-note">{playError}</p>}
  </section>;
}

function HomeMusicPlayer() {
  const audioRef = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const attempt = audio.play();
    if (attempt?.catch) attempt.catch(() => setBlocked(true));
  }, []);
  return <div className="home-music-player">
    <AudioSpectrum audioRef={audioRef}/>
    <audio ref={audioRef} className="command-audio-element" src="/audio/clanktune-featured.mp3" controls autoPlay preload="auto" onPlay={() => setBlocked(false)}/>
    {blocked && <p className="command-music-note">Tap Play to start the track. Your browser may block automatic playback with sound.</p>}
  </div>;
}

function VantaBackground() {
  const containerRef = useRef(null);
  useEffect(() => {
    if (!containerRef.current) return undefined;
    let effect;
    try {
      effect = NET({
        el: containerRef.current,
        THREE,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1,
        scaleMobile: 0.62,
        color: 0x9270ff,
        backgroundColor: 0x08070b,
        points: 8,
        maxDistance: 22,
        spacing: 18,
        showDots: true
      });
    } catch (error) {
      console.warn('Clanktune background animation could not start:', error);
    }
    return () => effect?.destroy?.();
  }, []);
  return <div className="vanta-layer" ref={containerRef} aria-hidden="true" />;
}


function musicErrorText(value, fallback) {
  if (typeof value === 'string' && value.trim()) return value;
  if (Array.isArray(value)) return value.map(item => musicErrorText(item, '')).filter(Boolean).join(' · ') || fallback;
  if (value && typeof value === 'object') {
    const detail = value.message || value.detail || value.error || value.msg;
    if (detail) return musicErrorText(detail, fallback);
    try { return JSON.stringify(value); } catch {}
  }
  return fallback;
}

function detectRhythmOnsets(audioBuffer) {
  // Analyze bass, midrange and treble separately so the chart follows more than kick drums.
  const sampleRate = audioBuffer.sampleRate;
  const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, i) => audioBuffer.getChannelData(i));
  const windowSize = 1024;
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * 150 / sampleRate);
  const highAlpha = 1 - Math.exp(-2 * Math.PI * 1200 / sampleRate);
  let low = 0;
  let high = 0;
  let energyBass = 0;
  let energyMid = 0;
  let energyTreble = 0;
  let count = 0;
  const envelopes = { bass: [], mid: [], treble: [] };
  for (let i = 0; i < audioBuffer.length; i++) {
    let sample = 0;
    for (let c = 0; c < channels.length; c++) sample += channels[c][i] || 0;
    sample /= channels.length;
    low += lowAlpha * (sample - low);
    high += highAlpha * (sample - high);
    const bass = low;
    const mid = high - low;
    const treble = sample - high;
    energyBass += bass * bass;
    energyMid += mid * mid;
    energyTreble += treble * treble;
    count++;
    if (count >= windowSize) {
      envelopes.bass.push(Math.sqrt(energyBass / count));
      envelopes.mid.push(Math.sqrt(energyMid / count));
      envelopes.treble.push(Math.sqrt(energyTreble / count));
      energyBass = energyMid = energyTreble = 0;
      count = 0;
    }
  }
  const hopSeconds = windowSize / sampleRate;
  const rawEvents = [];
  const bandConfig = [
    { band: 'bass', lane: 0, floor: 1.65, local: 0.8, gap: 0.19 },
    { band: 'mid', lane: 1, floor: 1.45, local: 0.65, gap: 0.14 },
    { band: 'treble', lane: 3, floor: 1.5, local: 0.7, gap: 0.12 }
  ];
  for (const config of bandConfig) {
    const envelope = envelopes[config.band];
    if (envelope.length < 8) continue;
    const flux = envelope.map((value, i) => i ? Math.max(0, value - envelope[i - 1]) : 0);
    const smooth = flux.map((_, i) => (flux[i - 1] || 0) * 0.25 + flux[i] * 0.5 + (flux[i + 1] || 0) * 0.25);
    const sorted = [...smooth].sort((a, b) => a - b);
    const globalFloor = sorted[Math.floor(sorted.length * 0.55)] || 0;
    const radius = Math.max(2, Math.round(0.5 / hopSeconds));
    const candidates = [];
    for (let i = 2; i < smooth.length - 2; i++) {
      if (smooth[i] < smooth[i - 1] || smooth[i] <= smooth[i + 1]) continue;
      let sum = 0, sumSq = 0, n = 0;
      for (let j = Math.max(0, i - radius); j <= Math.min(smooth.length - 1, i + radius); j++) {
        sum += smooth[j]; sumSq += smooth[j] * smooth[j]; n++;
      }
      const mean = sum / n;
      const deviation = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      const threshold = Math.max(globalFloor * config.floor, mean + deviation * config.local);
      if (smooth[i] > threshold) {
        const lane = config.band === 'bass' ? 0 : config.band === 'mid' ? 1 + (candidates.length % 2) : 3 + (candidates.length % 2);
        candidates.push({ time: i * hopSeconds, lane, band: config.band, strength: smooth[i] });
      }
    }
    const selected = [];
    for (const item of candidates.sort((a, b) => b.strength - a.strength)) {
      if (selected.every(existing => Math.abs(existing.time - item.time) > config.gap)) selected.push(item);
    }
    rawEvents.push(...selected);
  }
  rawEvents.sort((a, b) => a.time - b.time);
  const events = rawEvents.filter(item => item.time > 0.15 && item.time < audioBuffer.duration - 0.1);
  return events.map((event, index) => {
    const chord = events.some((other, otherIndex) => otherIndex !== index &&
      other.band !== event.band && Math.abs(other.time - event.time) <= 0.045);
    return { ...event, kind: chord ? 'chord' : 'tap' };
  });
}

function MusicStudioPage() {
  const audioRef = useRef(null);
  const frameRef = useRef(0);
  const notesRef = useRef([]);
  const noteNodesRef = useRef(new Map());
  const [difficulty, setDifficulty] = useState('Normal');
  const [beatTimes, setBeatTimes] = useState([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [chartError, setChartError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [clock, setClock] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [hits, setHits] = useState({ perfect: 0, good: 0, miss: 0 });
  const [lastHit, setLastHit] = useState('READY');
  const [finished, setFinished] = useState(false);
  const laneColors = ['#ff5478', '#ffc34d', '#65df9a', '#54b8ff', '#bd83ff'];
  const keys = ['D', 'F', 'SPACE', 'J', 'K'];
  const approach = 2.2;
  const chart = useMemo(() => {
    const settings = {
      Easy:   { bands: ['bass'], every: { bass: 2 }, minGap: 0.48, chord: false },
      Normal: { bands: ['bass', 'mid'], every: { bass: 1, mid: 3 }, minGap: 0.34, chord: false },
      Hard:   { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 2, treble: 3 }, minGap: 0.23, chord: false },
      Expert: { bands: ['bass', 'mid', 'treble'], every: { bass: 1, mid: 1, treble: 1 }, minGap: 0.14, chord: true }
    }[difficulty];
    const counts = { bass: 0, mid: 0, treble: 0 };
    const candidates = beatTimes.filter(event => {
      if (!settings.bands.includes(event.band)) return false;
      counts[event.band] = (counts[event.band] || 0) + 1;
      return counts[event.band] % (settings.every[event.band] || 1) === 0;
    }).sort((a, b) => a.time - b.time);
    const spaced = [];
    for (const event of candidates) {
      const previous = spaced[spaced.length - 1];
      if (previous && event.time - previous.time < settings.minGap) {
        // Keep the stronger transient when two detected events are too close.
        if ((event.strength || 0) > (previous.strength || 0)) spaced[spaced.length - 1] = event;
        continue;
      }
      spaced.push(event);
    }
    return spaced.map((event, id) => ({
      id, lane: event.lane, time: event.time,
      kind: settings.chord && event.kind === 'chord' ? 'chord' : 'tap',
      band: event.band
    }));
  }, [beatTimes, difficulty]);
  const timing = {
    Easy: { perfect: 0.11, good: 0.31 },
    Normal: { perfect: 0.10, good: 0.27 },
    Hard: { perfect: 0.09, good: 0.23 },
    Expert: { perfect: 0.085, good: 0.20 }
  }[difficulty];
  useEffect(() => {
    let cancelled = false;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setChartError('Audio analysis is not supported in this browser.');
      setChartLoading(false);
      return;
    }
    (async () => {
      try {
        const response = await fetch('/audio/clanktune-featured.mp3');
        if (!response.ok) throw new Error('Could not load the Clanktune soundtrack.');
        const bytes = await response.arrayBuffer();
        const context = new AudioContextClass();
        try {
          const decoded = await context.decodeAudioData(bytes);
          const detected = detectRhythmOnsets(decoded);
          if (!detected.length) throw new Error('No clear beat transients were detected in this track.');
          if (!cancelled) {
            setBeatTimes(detected);
            setChartError('');
          }
        } finally {
          await context.close();
        }
      } catch (error) {
        if (!cancelled) setChartError(error.message || 'Could not analyze the soundtrack.');
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { notesRef.current = chart.map(note => ({ ...note, judged: false })); }, [chart]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => { setPlaying(true); setStarted(true); setFinished(false); };
    const onPause = () => setPlaying(false);
    const onEnded = () => { setPlaying(false); setFinished(true); };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);
  useEffect(() => {
    if (!playing) { cancelAnimationFrame(frameRef.current); return; }
    let lastUiUpdate = 0;
    const tick = (frameTime) => {
      const now = audioRef.current?.currentTime || 0;
      let missed = 0;
      notesRef.current.forEach(note => {
        const node = noteNodesRef.current.get(note.id);
        const remaining = note.time - now;
        if (!note.judged && now - note.time > timing.good) { note.judged = true; missed++; }
        if (node) {
          const visible = !note.judged && remaining <= approach && remaining >= -timing.good;
          node.style.visibility = visible ? 'visible' : 'hidden';
          if (visible) {
            const progress = Math.max(0, Math.min(1, (approach - remaining) / approach));
            const laneHeight = node.parentElement?.clientHeight || 0;
            node.style.transform = 'translate3d(0,' + (progress * laneHeight * 0.86) + 'px,0) translateY(-50%)';
          }
        }
      });
      if (frameTime - lastUiUpdate >= 120) {
        setClock(now);
        lastUiUpdate = frameTime;
      }
      if (missed) {
        setHits(current => ({ ...current, miss: current.miss + missed }));
        setCombo(0);
        setLastHit('MISS');
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [playing, difficulty, timing.good]);
  const resetGame = () => {
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    notesRef.current = chart.map(note => ({ ...note, judged: false }));
    setClock(0); setScore(0); setCombo(0); setBestCombo(0);
    setHits({ perfect: 0, good: 0, miss: 0 });
    setLastHit('READY'); setStarted(false); setFinished(false);
  };
  const startGame = async () => {
    if (finished || started) resetGame();
    const audio = audioRef.current;
    if (!audio) return;
    try { await audio.play(); } catch { setLastHit('TAP PLAY TO START'); }
  };
  const hitLane = (lane) => {
    if (!playing || !audioRef.current || chartLoading) return;
    const now = audioRef.current.currentTime;
    const candidate = notesRef.current
      .filter(note => !note.judged && note.lane === lane)
      .map(note => ({ note, delta: Math.abs(note.time - now) }))
      .filter(item => item.delta <= timing.good)
      .sort((a, b) => a.delta - b.delta)[0];
    if (!candidate) { setLastHit('NO NOTE'); return; }
    candidate.note.judged = true;
    const perfect = candidate.delta <= timing.perfect;
    const points = perfect ? 1000 : 500;
    setScore(value => value + points + Math.min(combo, 50) * 10);
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setBestCombo(best => Math.max(best, nextCombo));
    setHits(current => ({ ...current, [perfect ? 'perfect' : 'good']: current[perfect ? 'perfect' : 'good'] + 1 }));
    setLastHit(perfect ? 'PERFECT' : 'GOOD');
  };
  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const map = { d: 0, f: 1, ' ': 2, j: 3, k: 4 };
      const lane = map[event.key.toLowerCase()];
      if (lane !== undefined) { event.preventDefault(); hitLane(lane); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, combo]);
  const total = hits.perfect + hits.good + hits.miss;
  const accuracy = total ? Math.round(((hits.perfect + hits.good * 0.5) / total) * 100) : 100;
  return <main className="site-shell music-studio-page rhythm-page"><VantaBackground/>
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links"><a href="/">Home</a><a href="/command">Launch Studio</a><a href="/#market">Discover</a></nav>
      <div className="nav-actions"><a className="launch-button" href="/command">Launch App </a></div>
    </header>
    <section className="rhythm-wrap">
      <a className="command-back" href="/">← Back to Clanktune</a>
      <div className="rhythm-heading">
        <span className="eyebrow"><span className="eyebrow-dot"/> CLANKTUNE ARCADE / RHYTHM GAME</span>
        <h1>Feel the beat.<br/><em>Hit the notes.</em></h1>
        <p>A music rhythm challenge powered by Clanktune's original soundtrack. Follow the falling notes, build your combo, and chase a higher score.</p>
      </div>
      <div className="rhythm-toolbar">
        <div><small>TRACK SELECTED</small><strong>ClankTune on Base</strong><small>{chartLoading ? 'ANALYZING AUDIO BEATS…' : chartError ? 'BEAT ANALYSIS ISSUE' : `${chart.length} BASS / MELODY EVENTS DETECTED`}</small></div>
        <label>DIFFICULTY<select value={difficulty} onChange={event => { if (playing) return; setDifficulty(event.target.value); resetGame(); }} disabled={playing}><option>Easy</option><option>Normal</option><option>Hard</option><option>Expert</option></select></label>
        <button type="button" className="rhythm-reset" onClick={resetGame}> <RotateCcw size={14}/> Reset</button>
      </div>
      <div className="rhythm-stats">
        <div><small>SCORE</small><strong>{score.toLocaleString('en-US')}</strong></div>
        <div><small>COMBO</small><strong>{combo}x</strong></div>
        <div><small>ACCURACY</small><strong>{accuracy}%</strong></div>
        <div><small>BEST COMBO</small><strong>{bestCombo}x</strong></div>
      </div>
      <div className="rhythm-game-frame">
        <div className="rhythm-game-top"><span><i/> LIVE RHYTHM SESSION</span><strong>{lastHit}</strong><span>{Math.floor(clock/60).toString().padStart(2,'0')}:{Math.floor(clock%60).toString().padStart(2,'0')}</span></div>
        {chartLoading && <div className="rhythm-analysis-status">Analyzing the original soundtrack to map its real beats…</div>}
        {chartError && <div className="rhythm-analysis-status">{chartError}</div>}
        <div className="rhythm-lanes">
          {keys.map((key, lane) => <div className="rhythm-lane" key={key} style={{'--lane-color':laneColors[lane]}}>
            <div className="rhythm-lane-glow"/>
            {chart.filter(note => note.lane === lane).map(note => <i
              key={note.id}
              className={`rhythm-note ${note.kind === 'chord' ? 'is-chord' : ''} band-${note.band || 'bass'}`}
              ref={node => {
                if (node) noteNodesRef.current.set(note.id, node);
                else noteNodesRef.current.delete(note.id);
              }}
            />)}
            <div className="rhythm-hit-zone"/>
            <button type="button" className="rhythm-hit-button" onPointerDown={event => { event.preventDefault(); hitLane(lane); }} aria-label={'Hit lane '+(lane+1)+', key '+key}><span>{key === 'SPACE' ? '●' : key}</span></button>
          </div>)}
        </div>
        {!playing && <div className="rhythm-overlay">
          <div className="rhythm-overlay-card">
            <span className="eyebrow">CLANKTUNE ORIGINAL SOUNDTRACK</span>
            <h2>{finished ? 'Run complete.' : started ? 'Paused.' : 'Ready to play?'}</h2>
            <p>{finished ? 'Nice run. Reset the track and try to beat your score.' : 'Press the start button, then hit each note as it reaches the glowing line.'}</p>
            <button type="button" className="rhythm-start" onClick={startGame} disabled={chartLoading || !!chartError}><Play size={15} fill="currentColor"/> {chartLoading ? 'Analyzing beats…' : finished || started ? 'Play again' : 'Start game'}</button>
          </div>
        </div>}
        <div className="rhythm-game-bottom"><span>PERFECT <b>{hits.perfect}</b></span><span>GOOD <b>{hits.good}</b></span><span>MISS <b>{hits.miss}</b></span></div>
      </div>
      <div className="rhythm-audio-panel"><div><span className="eyebrow">NOW PLAYING</span><strong>ClankTune on Base</strong><small>Original Clanktune soundtrack</small></div><audio ref={audioRef} src="/audio/clanktune-featured.mp3" controls preload="metadata"/></div>
      <div className="rhythm-help"><strong>HOW TO PLAY</strong><span>Keyboard: D · F · SPACE · J · K</span><span>Mobile: tap the five colored lane buttons</span><span>Hit near the glowing line for PERFECT or GOOD timing.</span></div>
      <footer className="footer"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt=""/></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a href="/command">LAUNCH STUDIO ↑</a></footer>
    </section>
  </main>;
}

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
  const [commandFeedback, setCommandFeedback] = useState('');
  const [deploymentDraft, setDeploymentDraft] = useState(null);
  const [deploymentEngine, setDeploymentEngine] = useState('clanker');
  const [ponsLaunchRequest, setPonsLaunchRequest] = useState(null);
  const [deploymentBusy, setDeploymentBusy] = useState(false);
  const [deploymentStage, setDeploymentStage] = useState('');
  const [deploymentError, setDeploymentError] = useState('');
  const [deploymentTx, setDeploymentTx] = useState('');
  const [deploymentAddress, setDeploymentAddress] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [songUploading, setSongUploading] = useState(false);
  const [songFile, setSongFile] = useState(null);
  const [songPreview, setSongPreview] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketError, setMarketError] = useState('');
  const [analysisAddress, setAnalysisAddress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [selectedToken, setSelectedToken] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  const [walletTab, setWalletTab] = useState('portfolio');
  const [nativeBalance, setNativeBalance] = useState('0');
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [walletTx, setWalletTx] = useState('');
  const [sendAsset, setSendAsset] = useState('ETH');
  const [sendTo, setSendTo] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [tokenContractInput, setTokenContractInput] = useState('');
  const [customToken, setCustomToken] = useState(null);
  const [customTokenBalance, setCustomTokenBalance] = useState('0');
  const [swapTokenIn, setSwapTokenIn] = useState('ETH');
  const [swapInPickerOpen, setSwapInPickerOpen] = useState(false);
  const [swapOutPickerOpen, setSwapOutPickerOpen] = useState(false);
  const [swapTokenOut, setSwapTokenOut] = useState('0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
  const [swapAmount, setSwapAmount] = useState('');
  const [swapInMeta, setSwapInMeta] = useState(null);
  const [swapOutMeta, setSwapOutMeta] = useState(null);
  const [swapQuote, setSwapQuote] = useState(null);
  const [swapBusy, setSwapBusy] = useState(false);
  const [swapError, setSwapError] = useState('');
  const [swapTx, setSwapTx] = useState('');
  const [swapSlippage, setSwapSlippage] = useState('1');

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
      setNextCursor(null);
      if (query.trim().length === 1) {
        setTokens([]);
        setMarketError('Type at least 2 characters to search Clanker tokens.');
        setMarketLoading(false);
        return;
      }
      setMarketLoading(true);
      setMarketError('');
      try {
        const params = new URLSearchParams({ chainId: '8453', limit: '20' });
        if (query.trim()) params.set('q', query.trim());
        else if (tab === 'Trending') params.set('view', 'top');
        const response = await fetch('/api/tokens?' + params.toString());
        if (!response.ok) throw new Error('Clanker API returned ' + response.status);
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
        if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
        if (active) {
          setTokens(rows.map(normalizeToken));
          setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
          setMarketError(rows.length ? '' : (query.trim() ? 'No Clanker tokens match your search.' : (payload.error || 'Clanker returned no Base tokens.')));
        }
      } catch (error) {
        if (active) setMarketError(error?.message || 'Live Clanker token data is temporarily unavailable.');
      } finally { if (active) setMarketLoading(false); }
    };
    const debounce = window.setTimeout(load, query.trim() ? 350 : 0);
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearTimeout(debounce); window.clearInterval(timer); };
  }, [query, tab]);
  const loadMoreTokens = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ chainId: '8453', limit: '20', cursor: nextCursor });
      if (query.trim()) params.set('q', query.trim());
      const response = await fetch('/api/tokens?' + params.toString());
      if (!response.ok) throw new Error('Clanker API returned ' + response.status);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload : payload.tokens || payload.data?.tokens || payload.data?.data?.tokens || payload.results || payload.items || [];
      if (!Array.isArray(rows)) throw new Error(payload.error || 'Unexpected token data format');
      setTokens(current => [...current, ...rows.map(normalizeToken)]);
      setNextCursor(payload.cursor || payload.nextCursor || payload.next_cursor || null);
    } catch (error) { setMarketError(error?.message || 'Unable to load more Clanker tokens.'); }
    finally { setLoadingMore(false); }
  };
  const filtered = useMemo(() => { const matches = tokens.filter(t => (t.name + ' ' + t.ticker + ' ' + (t.address || '')).toLowerCase().includes(query.toLowerCase())); return tab === 'Watchlist' ? matches.filter(t => watchlist.includes(t.address || t.ticker)) : matches; }, [tokens, query, tab, watchlist]);
  const toggleWatchlist = (token) => { const key = token.address || token.ticker; setWatchlist(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); };
  const notify = (msg) => { setNotice(msg); window.setTimeout(() => setNotice(''), 2800); };
  const submitCommand = (e) => {
    e.preventDefault();
    const raw = command.trim();
    if (!raw) return;
    setCommandFeedback('');
    if (!authenticated || !walletAddress) {
      setCommandFeedback('Connect your Privy wallet first. Your commands prepare transactions for your own wallet to approve.');
      return;
    }
    const swapMatch = raw.match(/^(?:swap|trade)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+(?:to|for)\s+([a-z0-9]+)(?:\s+with\s+([0-9]+(?:\.[0-9]+)?)%\s+slippage)?$/i);
    if (swapMatch) {
      const amount = swapMatch[1], fromSymbol = swapMatch[2].toUpperCase(), toSymbol = swapMatch[3].toUpperCase();
      const resolveToken = (symbol) => symbol === 'ETH' ? 'ETH' : TOKEN_ADDRESSES[symbol] || (customToken?.symbol?.toUpperCase() === symbol ? customToken.address : null);
      const from = resolveToken(fromSymbol), to = resolveToken(toSymbol);
      if (!from || !to) { setCommandFeedback('Token not recognized. Supported: ETH, WETH, USDC, or your added custom token.'); return; }
      if (from === to) { setCommandFeedback('Choose two different tokens for this swap.'); return; }
      setSwapTokenIn(from); setSwapTokenOut(to); setSwapAmount(amount);
      if (swapMatch[4] && ['0.1','0.5','1','2'].includes(swapMatch[4])) setSwapSlippage(swapMatch[4]);
      setSwapQuote(null); setSwapError(''); setSwapTx(''); setWalletTab('swap');
      setCommandFeedback('Swap prepared: ' + amount + ' ' + fromSymbol + ' → ' + toSymbol + '. Request a live quote below. Nothing has been signed or sent.');
      setCommand(''); return;
    }
    const sendMatch = raw.match(/^(?:send|transfer)\s+([0-9]+(?:\.[0-9]+)?)\s+([a-z0-9]+)\s+to\s+(0x[a-fA-F0-9]{40})$/i);
    if (sendMatch) {
      const amount = sendMatch[1], symbol = sendMatch[2].toUpperCase();
      if (!(symbol === 'ETH' || symbol === 'USDC' || customToken?.symbol?.toUpperCase() === symbol)) {
        setCommandFeedback('Token not recognized for sending. Supported: ETH, USDC, or your added custom ERC-20 token.'); return;
      }
      setSendAsset(symbol === 'ETH' ? 'ETH' : symbol === 'USDC' ? 'USDC' : 'TOKEN');
      setSendAmount(amount); setSendTo(sendMatch[3]); setWalletError(''); setWalletTx(''); setWalletTab('send');
      setCommandFeedback('Transfer prepared: ' + amount + ' ' + symbol + ' to ' + sendMatch[3] + '. Verify the address, then choose Review & send. No transaction has been sent.');
      setCommand(''); return;
    }
    const named = raw.match(/(?:called|named)\s+["']?([^"'(),]+?)["']?(?:\s+(?:ticker|symbol)\s+([A-Za-z0-9]{2,10}))?$/i);
    const pair = raw.match(/(?:deploy|launch)\s+(?:a\s+)?(?:new\s+)?token\s+["']?([^"'(),]+?)["']?\s+\(([A-Za-z0-9]{2,10})\)/i);
    if (!/\b(deploy|launch)\b/i.test(raw)) {
      setCommandFeedback('Try a music token launch, or use the wallet panels to swap assets and send tokens on Base.');
      return;
    }
    const name = (named?.[1] || pair?.[1] || '').trim(), symbol = (named?.[2] || pair?.[2] || '').trim().toUpperCase();
    setImagePreview('');
    setDeploymentDraft({ name: name || 'New Token', initialBuyEth: '0', symbol: symbol || (name ? name.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() : 'TOKEN'), description: '', image: '', socialUrl: '', buyFee: '1', sellFee: '1' });
    setDeploymentStage('draft'); setDeploymentError(''); setDeploymentTx(''); setDeploymentAddress('');
    setCommandFeedback('Token launch draft prepared. Complete the details, then launch directly from your wallet.');
    setCommand('');
  };
  const updateDraft = (key, value) => { setDeploymentDraft(current => ({ ...current, [key]: value })); if (deploymentStage === 'ready') setDeploymentStage('draft'); };
  const handleArtworkSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setDeploymentError('Choose a JPG or PNG image.'); return; }
    if (file.size > 1024 * 1024) { setDeploymentError('Artwork must be 1 MB or smaller.'); return; }
    setDeploymentError('');
    setImageUploading(true);
    setImagePreview(URL.createObjectURL(file));
    setDeploymentStage('draft');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload-image', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Artwork upload failed. Check the image upload configuration.');
      updateDraft('image', payload.url);
      notify('Artwork uploaded and ready for launch.');
    } catch (error) {
      setImagePreview('');
      setDeploymentError(error?.message || 'Artwork upload failed.');
    } finally { setImageUploading(false); }
  };
  const handleSongSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/x-flac'];
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowed.includes(file.type) && !['mp3', 'wav', 'flac'].includes(extension)) { setDeploymentError('Choose an MP3, WAV, or FLAC audio file.'); return; }
    if (file.size < 1 || file.size > 15 * 1024 * 1024) { setDeploymentError('Audio file must be 15 MB or smaller.'); return; }
    setDeploymentError(''); setSongUploading(true); setSongFile(file); setSongPreview(URL.createObjectURL(file)); setSongUrl('');
    if (!songTitle) setSongTitle(file.name.replace(/\\.[^.]+$/, '').slice(0, 64));
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/upload-song', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Song upload failed. Check the audio upload configuration.');
      setSongUrl(payload.url); notify('Song uploaded and ready to attach to your token.');
    } catch (error) { setSongPreview(''); setSongFile(null); setDeploymentError(error?.message || 'Song upload failed.'); }
    finally { setSongUploading(false); }
  };
  const makeDeploymentConfig = () => ({
    name: deploymentDraft.name.trim(),
    symbol: deploymentDraft.symbol.trim().toUpperCase(),
    ...(deploymentDraft.image.trim() ? { image: deploymentDraft.image.trim() } : {}),
    metadata: {
      description: [deploymentDraft.description.trim(), songTitle.trim() ? `Track: ${songTitle.trim()}` : '', songArtist.trim() ? `Artist: ${songArtist.trim()}` : '', songUrl ? `Listen: ${songUrl}` : ''].filter(Boolean).join('\n\n'),
      socialMediaUrls: deploymentDraft.socialUrl.trim() ? [{ platform: 'x', url: deploymentDraft.socialUrl.trim() }] : [],
      auditUrls: []
    },
    context: { interface: 'Clanktune', platform: 'Clanktune', messageId: 'Clanktune agent launch', id: 'CLANKTUNE-' + deploymentDraft.symbol.trim().toUpperCase() },
    buyFee: Number(deploymentDraft.buyFee),
    sellFee: Number(deploymentDraft.sellFee)
  });
  const getClankerClient = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before deploying.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    const publicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
    const wallet = createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
    return new Clanker({ wallet, publicClient });
  };
  const simulateDeployment = async () => {
    if (deploymentEngine === 'pons') {
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('simulating');
      try {
        if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect a Privy wallet before launching on Pons.');
        if (!deploymentDraft?.name.trim() || deploymentDraft.name.trim().length > 64 || !/^[A-Za-z0-9]{2,16}$/.test(deploymentDraft.symbol.trim())) throw new Error('Pons requires a name (max 64 characters) and a ticker of 2–16 letters or numbers.');
        if (deploymentDraft.description.trim().length > 2048) throw new Error('Description must be 2,048 characters or fewer.');
        await connectedWallet.switchChain(4663);
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const [enabled, allowed, fee, configCount] = await Promise.all([
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchEnabled' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'canLaunch', args: [walletAddress] }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchFee' }),
          publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchConfigCount' })
        ]);
        if (!enabled) throw new Error('Pons V2 is not currently accepting launches.');
        if (!allowed) throw new Error('This wallet is not currently allowlisted to launch on Pons.');
        let configId = -1;
        for (let i = 0; i < Number(configCount); i++) {
          const config = await publicClient.readContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'getLaunchConfig', args: [BigInt(i)] });
          if (config.enabled) { configId = i; break; }
        }
        if (configId < 0) throw new Error('Pons has no enabled launch configuration at the moment.');
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        const salt = keccak256(stringToBytes(walletAddress.toLowerCase() + ':' + Date.now() + ':' + Math.random()));
        const params = {
          name: deploymentDraft.name.trim(), symbol: deploymentDraft.symbol.trim().toUpperCase(),
          logo: deploymentDraft.image.trim(), description: deploymentDraft.description.trim(),
          socials: { twitter: deploymentDraft.socialUrl.trim(), telegram: '', discord: '', website: '', farcaster: '' },
          creatorFeeRecipient: walletAddress, creatorTaxBps: 0, buybackEnabled: false, expectedEconomics: zeroHash, salt
        };
        const { request } = await publicClient.simulateContract({ address: PONS_V2_FACTORY, abi: PONS_V2_ABI, functionName: 'launchToken', args: [params, BigInt(configId), zeroAddress], account: walletAddress, value: fee });
        setPonsLaunchRequest({ request, fee: fee.toString(), configId, walletAddress });
        setDeploymentStage('ready');
        notify('Pons launch simulation passed. Review the launch fee and sign in your wallet.');
      } catch (error) { setDeploymentStage('draft'); setDeploymentError(error?.shortMessage || error?.message || 'Pons simulation failed.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('simulating');
    try {
      if (!deploymentDraft?.name.trim() || !/^[A-Za-z0-9]{2,10}$/.test(deploymentDraft.symbol.trim())) throw new Error('Enter a token name and a symbol of 2–10 letters or numbers.');
      if (!Number.isFinite(Number(deploymentDraft.buyFee)) || Number(deploymentDraft.buyFee) < 1 || Number(deploymentDraft.buyFee) > 10 || !Number.isFinite(Number(deploymentDraft.sellFee)) || Number(deploymentDraft.sellFee) < 1 || Number(deploymentDraft.sellFee) > 10) throw new Error('Buy and sell tax must each be between 1% and 10%.');
      const clanker = await getClankerClient();
      const result = await clanker.deploySimulate(makeDeploymentConfig(), { account: walletAddress });
      if (result?.error) throw result.error;
      setDeploymentStage('ready');
      notify('Simulation successful. Review the details, then confirm deployment.');
    } catch (error) {
      setDeploymentStage('draft');
      setDeploymentError(error?.shortMessage || error?.message || 'Simulation failed.');
    } finally { setDeploymentBusy(false); }
  };
  const deployToken = async () => {
    if (!deploymentDraft || deploymentBusy || ['sending','confirming','complete','uncertain'].includes(deploymentStage)) return;
    if (deploymentEngine === 'pons') {
      if (!ponsLaunchRequest || ponsLaunchRequest.walletAddress.toLowerCase() !== walletAddress.toLowerCase()) { setDeploymentError('Wallet changed. Run simulation again before signing.'); setDeploymentStage('draft'); return; }
      setDeploymentBusy(true); setDeploymentError(''); setDeploymentStage('sending');
      let submittedHash = '';
      try {
        await connectedWallet.switchChain(4663);
        const provider = await connectedWallet.getEthereumProvider();
        const wallet = createWalletClient({ account: walletAddress, chain: robinhoodChain, transport: custom(provider) });
        submittedHash = await wallet.writeContract(ponsLaunchRequest.request);
        setDeploymentTx(submittedHash); setDeploymentStage('confirming');
        const publicClient = createPublicClient({ chain: robinhoodChain, transport: http('https://rpc.mainnet.chain.robinhood.com') });
        const receipt = await publicClient.waitForTransactionReceipt({ hash: submittedHash });
        if (receipt.status !== 'success') throw new Error('Pons launch transaction reverted. Check the transaction on Robinhood Explorer.');
        const logs = await publicClient.getLogs({ address: PONS_V2_FACTORY, fromBlock: receipt.blockNumber, toBlock: receipt.blockNumber });
        let tokenAddress = '';
        for (const log of logs) {
          try { const decoded = decodeEventLog({ abi: PONS_V2_ABI, data: log.data, topics: log.topics }); if (decoded.eventName === 'TokenLaunched' && decoded.args.deployer?.toLowerCase() === walletAddress.toLowerCase()) { tokenAddress = decoded.args.token; break; } } catch {}
        }
        if (!tokenAddress) throw new Error('Transaction confirmed, but the token address could not be decoded. Open the transaction to verify the launch.');
        setDeploymentAddress(tokenAddress); setDeploymentStage('complete'); setPonsLaunchRequest(null); notify('Token launched successfully on Pons.');
      } catch (error) { setDeploymentStage(submittedHash ? 'uncertain' : 'failed'); setDeploymentError(error?.shortMessage || error?.message || 'Pons deployment failed. Check wallet activity before retrying.'); }
      finally { setDeploymentBusy(false); }
      return;
    }
    setDeploymentBusy(true);
    setDeploymentError('');
    setDeploymentStage('sending');
    let submittedHash = '';
    let uncertainSend = false;
    try {
      const clanker = await getClankerClient();
      const { txHash, waitForTransaction, error } = await clanker.deploy(makeDeploymentConfig());
      if (error) {
        if (error?.data?.rawName === 'SEND_UNCERTAIN') { uncertainSend = true; throw new Error('Wallet/RPC could not confirm submission. Check your wallet activity before trying again. ' + (error.message || '')); }
        throw error;
      }
      if (txHash) { submittedHash = txHash; setDeploymentTx(txHash); }
      setDeploymentStage('confirming');
      const result = await waitForTransaction();
      if (result?.error) throw result.error;
      setDeploymentAddress(result.address || '');
      setDeploymentStage('complete');
      notify('Drop is live onchain successfully on Base.');
    } catch (error) {
      setDeploymentStage(submittedHash || uncertainSend ? 'uncertain' : 'failed');
      setDeploymentError(error?.shortMessage || error?.message || 'Deployment failed. Check wallet activity before retrying.');
    } finally { setDeploymentBusy(false); }
  };
  const analyzeAddress = async (e) => {
    e.preventDefault();
    setAnalysis(null); setAnalysisError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(analysisAddress.trim())) { setAnalysisError('Enter a valid wallet or contract address.'); return; }
    setAnalysisLoading(true);
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: analysisAddress.trim() }) });
      const contentType = response.headers.get('content-type') || '';
      const responseText = await response.text();
      let data;
      if (contentType.toLowerCase().includes('application/json')) {
        try { data = JSON.parse(responseText); }
        catch { throw new Error('Address analysis returned an invalid JSON response. Please try again.'); }
      } else {
        throw new Error(response.status === 404
          ? 'Address analysis API is not available on this deployment yet. Please try again shortly.'
          : 'Address analysis service returned a webpage instead of data. Please try again shortly.');
      }
      if (!response.ok) throw new Error(data?.error || 'Address analysis failed.');
      setAnalysis(data);
    } catch (error) { setAnalysisError(error.message || 'Unable to analyze this address.'); }
    finally { setAnalysisLoading(false); }
  };

  const basePublicClient = createPublicClient({ chain: base, transport: http('https://mainnet.base.org') });
  const loadWalletPortfolio = async () => {
    if (!walletAddress) return;
    setWalletError('');
    try {
      const balance = await basePublicClient.getBalance({ address: walletAddress });
      setNativeBalance(formatEther(balance));
      if (customToken?.address) {
        const [raw, decimals] = await Promise.all([
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] }),
          basePublicClient.readContract({ address: customToken.address, abi: erc20Abi, functionName: 'decimals' })
        ]);
        setCustomTokenBalance(formatUnits(raw, decimals));
      }
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Unable to load wallet balances.'); }
  };
  useEffect(() => { if (authenticated && walletAddress) loadWalletPortfolio(); }, [authenticated, walletAddress, customToken?.address]);
  const walletClientForAction = async () => {
    if (!authenticated || !connectedWallet || !walletAddress) throw new Error('Connect your Privy wallet first.');
    await connectedWallet.switchChain(8453);
    const provider = await connectedWallet.getEthereumProvider();
    return createWalletClient({ account: walletAddress, chain: base, transport: custom(provider) });
  };
  const addPortfolioToken = async () => {
    setWalletError('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(tokenContractInput.trim())) { setWalletError('Enter a valid ERC-20 contract address.'); return; }
    setWalletBusy(true);
    try {
      const address = tokenContractInput.trim();
      const [symbol, decimals] = await Promise.all([
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
        basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
      ]);
      setCustomToken({ address, symbol, decimals: Number(decimals) });
      setTokenContractInput('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Could not read this ERC-20 token.'); }
    finally { setWalletBusy(false); }
  };
  const sendWalletAsset = async (event) => {
    event.preventDefault();
    setWalletError(''); setWalletTx('');
    if (!/^0x[a-fA-F0-9]{40}$/.test(sendTo.trim())) { setWalletError('Enter a valid destination address.'); return; }
    if (!sendAmount || !Number.isFinite(Number(sendAmount)) || Number(sendAmount) <= 0) { setWalletError('Enter an amount greater than zero.'); return; }
    if (!window.confirm('Review the destination and amount carefully. Continue to your wallet for transaction approval?')) return;
    setWalletBusy(true);
    try {
      const walletClient = await walletClientForAction();
      let hash;
      if (sendAsset === 'ETH') {
        hash = await walletClient.sendTransaction({ account: walletAddress, to: sendTo.trim(), value: parseEther(sendAmount) });
      } else {
        const token = sendAsset === 'USDC' ? { address: TOKEN_ADDRESSES.USDC, decimals: 6 } : sendAsset === 'WETH' ? { address: TOKEN_ADDRESSES.WETH, decimals: 18 } : customToken;
        if (!token) throw new Error('Add an ERC-20 token contract first.');
        const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [sendTo.trim(), parseUnits(sendAmount, token.decimals)] });
        hash = await walletClient.sendTransaction({ account: walletAddress, to: token.address, data });
      }
      setWalletTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      await loadWalletPortfolio();
      notify('Transfer confirmed on Base.');
      setSendAmount('');
    } catch (error) { setWalletError(error?.shortMessage || error?.message || 'Transfer failed. Check your wallet activity before retrying.'); }
    finally { setWalletBusy(false); }
  };
  const resolveSwapToken = async (value) => {
    const address = value === 'ETH' ? UNISWAP_V3.weth : value.trim().toLowerCase();
    if (!/^0x[a-f0-9]{40}$/.test(address)) throw new Error('Enter a valid ERC-20 token address.');
    const [symbol, decimals] = await Promise.all([
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'symbol' }),
      basePublicClient.readContract({ address, abi: erc20Abi, functionName: 'decimals' })
    ]);
    return { address, symbol: String(symbol), decimals: Number(decimals), native: value === 'ETH' };
  };
  const getSwapQuote = async (event) => {
    event?.preventDefault();
    setSwapError(''); setSwapQuote(null); setSwapTx('');
    if (!authenticated || !walletAddress) { setSwapError('Connect your Privy wallet first.'); return; }
    if (!swapAmount || !Number.isFinite(Number(swapAmount)) || Number(swapAmount) <= 0) { setSwapError('Enter an amount greater than zero.'); return; }
    if (!/^(0\.1|0\.5|1|2)$/.test(swapSlippage)) { setSwapError('Choose a slippage setting between 0.1% and 2%.'); return; }
    setSwapBusy(true);
    try {
      const [input, output] = await Promise.all([resolveSwapToken(swapTokenIn), resolveSwapToken(swapTokenOut)]);
      if (input.address === output.address) throw new Error('Choose two different tokens.');
      const amountIn = parseUnits(swapAmount, input.decimals);
      const inputBalance = input.native
        ? await basePublicClient.getBalance({ address: walletAddress })
        : await basePublicClient.readContract({ address: input.address, abi: erc20Abi, functionName: 'balanceOf', args: [walletAddress] });
      if (inputBalance < amountIn) {
        const available = formatUnits(inputBalance, input.decimals);
        throw new Error(`Insufficient ${input.symbol} balance. Available: ${Number(available).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${input.symbol}.`);
      }
      const fees = [500, 3000, 10000];
      const candidates = await Promise.all(fees.map(async fee => {
        try {
          const pool = await basePublicClient.readContract({ address: UNISWAP_V3.factory, abi: factoryAbi, functionName: 'getPool', args: [input.address, output.address, fee] });
          if (!pool || pool === '0x0000000000000000000000000000000000000000') return null;
          const result = await basePublicClient.readContract({ address: UNISWAP_V3.quoter, abi: quoterAbi, functionName: 'quoteExactInputSingle', args: [{ tokenIn: input.address, tokenOut: output.address, amountIn, fee, sqrtPriceLimitX96: 0n }] });
          return { fee, amountOut: result[0], gasEstimate: result[3] };
        } catch { return null; }
      }));
      const best = candidates.filter(Boolean).sort((a,b) => a.amountOut > b.amountOut ? -1 : 1)[0];
      if (!best) throw new Error('No direct Uniswap v3 pool with liquidity was found for this pair on Base.');
      const minOut = best.amountOut * BigInt(Math.round((100 - Number(swapSlippage)) * 100)) / 10000n;
      setSwapInMeta(input); setSwapOutMeta(output);
      setSwapQuote({ ...best, amountIn, minOut, expected: formatUnits(best.amountOut, output.decimals), minimum: formatUnits(minOut, output.decimals) });
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Unable to get a Uniswap quote.'); }
    finally { setSwapBusy(false); }
  };
  const executeSwap = async () => {
    if (!swapQuote || !swapInMeta || !swapOutMeta) return;
    if (!window.confirm('Review the swap in your Privy wallet. Continue?')) return;
    setSwapBusy(true); setSwapError(''); setSwapTx('');
    try {
      const walletClient = await walletClientForAction();
      if (swapInMeta.native) {
        const wrapHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: UNISWAP_V3.weth, abi: wethAbi, functionName: 'deposit', value: swapQuote.amountIn });
        await basePublicClient.waitForTransactionReceipt({ hash: wrapHash });
      }
      const allowance = await basePublicClient.readContract({ address: swapInMeta.address, abi: erc20Abi, functionName: 'allowance', args: [walletAddress, UNISWAP_V3.router] });
      if (allowance < swapQuote.amountIn) {
        const approvalHash = await walletClient.writeContract({ account: walletAddress, chain: base, address: swapInMeta.address, abi: erc20Abi, functionName: 'approve', args: [UNISWAP_V3.router, swapQuote.amountIn] });
        await basePublicClient.waitForTransactionReceipt({ hash: approvalHash });
      }
      const swapParams = { tokenIn: swapInMeta.address, tokenOut: swapOutMeta.address, fee: swapQuote.fee, recipient: swapOutMeta.native ? UNISWAP_V3.router : walletAddress, amountIn: swapQuote.amountIn, amountOutMinimum: swapQuote.minOut, sqrtPriceLimitX96: 0n };
      let hash;
      if (swapOutMeta.native) {
        const swapCall = encodeFunctionData({ abi: swapRouterAbi, functionName: 'exactInputSingle', args: [swapParams] });
        const unwrapCall = encodeFunctionData({ abi: swapRouterNativeOutAbi, functionName: 'unwrapWETH9', args: [swapQuote.minOut, walletAddress] });
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router,
          abi: swapRouterNativeOutAbi, functionName: 'multicall', args: [[swapCall, unwrapCall]]
        });
      } else {
        hash = await walletClient.writeContract({
          account: walletAddress, chain: base, address: UNISWAP_V3.router, abi: swapRouterAbi, functionName: 'exactInputSingle',
          args: [swapParams]
        });
      }
      setSwapTx(hash);
      await basePublicClient.waitForTransactionReceipt({ hash });
      setSwapQuote(null); setSwapAmount('');
      await loadWalletPortfolio();
      notify('Uniswap swap confirmed on Base.');
    } catch (error) { setSwapError(error?.shortMessage || error?.message || 'Swap failed. Check wallet activity before retrying.'); }
    finally { setSwapBusy(false); }
  };
  const isLegalPage = (window.location.pathname === '/legal' || window.location.pathname === '/legal/');
  if (isLegalPage) return <LegalPage />;
  const isMusicStudioPage = (window.location.pathname === '/studio' || window.location.pathname === '/studio/');
  if (isMusicStudioPage) return <MusicStudioPage />;
  const isCommandPage = (window.location.pathname === '/command' || window.location.pathname === '/command/');
  if (isCommandPage) return <main className="site-shell command-page">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="/" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className="nav-links command-nav"><a href="/">Home</a><a href="/studio" onClick={event => { event.preventDefault(); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/#market">Discover</a><a href="/#analyze">Analyze</a></nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => authenticated ? notify('Wallet connected on Base.') : login()} disabled={!privyReady}>{authenticated ? 'Wallet Connected' : 'Connect Wallet'} </button></div>
    </header>
    <section className="command-page-main">
      <div className="command-page-intro"><a href="/" className="command-back">← Back to Clanktune</a><div className="eyebrow"><span className="eyebrow-dot"/> TOKEN LAUNCH / BASE MAINNET</div><h1>Launch<br/><em>Studio.</em></h1><p>Turn your music community into an onchain drop. Set your token identity, connect your wallet, and launch through Clanker on Base.</p><div className="command-trust"><ShieldCheck size={14}/> Your wallet signs every on-chain transaction.</div></div>
      <div className="command-workspace">
        <CommandMusicPlayer/>
        <section className="wallet-dashboard">
          <div className="wallet-dash-head"><div><span className="eyebrow">PRIVY EMBEDDED WALLET</span><h2>Wallet <em>overview.</em></h2></div><button type="button" className="wallet-refresh" disabled={!authenticated || walletBusy} onClick={loadWalletPortfolio}>↻ Refresh</button></div>
          {!authenticated ? <div className="wallet-connect-prompt"><p>Connect your wallet to manage the ETH and tokens behind your next onchain release.</p><button type="button" className="launch-button" onClick={login}>Connect wallet </button></div> : <>
            <div className="wallet-address-card"><small>YOUR BASE ADDRESS</small><strong>{walletAddress}</strong><div><button type="button" onClick={() => {navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy address</button><a href={'https://basescan.org/address/'+walletAddress} target="_blank" rel="noreferrer">View on BaseScan ↗</a></div></div>
            <div className="wallet-balance-grid"><div><small>BASE ETH BALANCE</small><strong>{Number(nativeBalance).toFixed(6)} ETH</strong><span>Native asset · Base</span></div>{customToken && <div><small>{customToken.symbol} BALANCE</small><strong>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})} {customToken.symbol}</strong><span>ERC-20 · Base</span></div>}</div>
            <div className="wallet-tabs"><button className={walletTab==='portfolio'?'active':''} onClick={()=>setWalletTab('portfolio')}>Portfolio</button><button className={walletTab==='receive'?'active':''} onClick={()=>setWalletTab('receive')}>Receive</button><button className={walletTab==='send'?'active':''} onClick={()=>setWalletTab('send')}>Send</button><button className={walletTab==='swap'?'active':''} onClick={()=>setWalletTab('swap')}>Swap</button></div>
            {walletTab==='portfolio' && <div className="wallet-tab-panel"><div className="wallet-asset-row"><span className="wallet-coin">Ξ</span><div><strong>Ethereum</strong><small>ETH · Base</small></div><b>{Number(nativeBalance).toFixed(6)} ETH</b></div>{customToken && <div className="wallet-asset-row"><span className="wallet-coin token-coin">{customToken.symbol.slice(0,2)}</span><div><strong>{customToken.symbol}</strong><small>{customToken.address.slice(0,8)}…{customToken.address.slice(-6)}</small></div><b>{Number(customTokenBalance).toLocaleString('en-US',{maximumFractionDigits:6})}</b></div>}<div className="wallet-add-token"><input value={tokenContractInput} onChange={e=>setTokenContractInput(e.target.value)} placeholder="Add ERC-20 contract address"/><button type="button" onClick={addPortfolioToken} disabled={walletBusy}>Add token</button></div><small className="wallet-footnote">ETH balance is read directly from Base. Add an ERC-20 contract to inspect its balance. Token prices and total USD valuation are not yet available in this wallet view.</small></div>}
            {walletTab==='receive' && <div className="wallet-tab-panel wallet-receive"><img alt="Wallet address QR code" src={'https://api.qrserver.com/v1/create-qr-code/?size=168x168&data='+encodeURIComponent(walletAddress)}/><div><strong>Receive on Base</strong><p>Send only Base-compatible assets to this address. Sending assets on another network may result in permanent loss.</p><button type="button" onClick={()=>{navigator.clipboard?.writeText(walletAddress);notify('Wallet address copied.');}}>Copy wallet address</button></div></div>}
            {walletTab==='send' && <form className="wallet-tab-panel wallet-send" onSubmit={sendWalletAsset}><label>Asset<select value={sendAsset} onChange={e=>setSendAsset(e.target.value)}><option value="ETH">ETH</option><option value="USDC">USDC</option><option value="WETH">WETH</option>{customToken && <option value="TOKEN">{customToken.symbol}</option>}</select></label><label>Recipient address<input value={sendTo} onChange={e=>setSendTo(e.target.value)} placeholder="0x…" autoComplete="off"/></label><label>Amount<input value={sendAmount} onChange={e=>setSendAmount(e.target.value)} placeholder="0.00" inputMode="decimal"/></label><button type="submit" disabled={walletBusy}>{walletBusy?'Waiting for wallet…':'Review & send'}</button><small>Transactions are signed by your Privy wallet. Network: Base mainnet.</small></form>}
            {walletTab==='swap' && <div className="wallet-tab-panel wallet-swap wallet-swap-form">
              <div className="swap-heading"><span className="swap-mark">⇄</span><div><strong>Swap on Base</strong><small>UNISWAP V3 · DIRECT ON-CHAIN ROUTING</small></div></div>
              <form onSubmit={getSwapQuote}>
                <label>Pay with
                  <SwapCoinPicker
                    value={swapTokenIn}
                    open={swapInPickerOpen}
                    setOpen={setSwapInPickerOpen}
                    onChange={value => { setSwapTokenIn(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Receive
                  <SwapCoinPicker
                    value={swapTokenOut}
                    open={swapOutPickerOpen}
                    setOpen={setSwapOutPickerOpen}
                    onChange={value => { setSwapTokenOut(value); setSwapQuote(null); }}
                    options={[
                      { value: 'ETH', symbol: 'Ξ', icon: 'eth', label: 'Ethereum', detail: 'ETH · Native on Base' },
                      ...(customToken ? [{ value: customToken.address, symbol: customToken.symbol.slice(0, 2), label: customToken.symbol, detail: 'Custom ERC-20' }] : []),
                      { value: UNISWAP_V3.weth, symbol: 'W', icon: 'weth', label: 'Wrapped Ether', detail: 'WETH · Base' },
                      { value: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: '$', icon: 'usdc', label: 'USD Coin', detail: 'USDC · Base' }
                    ]}
                  />
                </label>
                <label>Amount<input value={swapAmount} onChange={e=>{setSwapAmount(e.target.value);setSwapQuote(null);}} placeholder="0.00" inputMode="decimal"/></label>
                <label>Slippage<select value={swapSlippage} onChange={e=>setSwapSlippage(e.target.value)}><option value="0.1">0.1%</option><option value="0.5">0.5%</option><option value="1">1.0%</option><option value="2">2.0%</option></select></label>
                <button type="submit" disabled={swapBusy || !authenticated}>{swapBusy?'Fetching quote…':'Get swap quote'}</button>
              </form>
              {swapQuote && <div className="swap-quote"><div><small>ESTIMATED RECEIVE</small><strong>{Number(swapQuote.expected).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</strong></div><p>Minimum received: {Number(swapQuote.minimum).toLocaleString('en-US',{maximumFractionDigits:8})} {swapOutMeta?.symbol}</p><p>Uniswap v3 fee tier: {(swapQuote.fee/10000).toFixed(2)}% · Slippage: {swapSlippage}%</p><button type="button" onClick={executeSwap} disabled={swapBusy}>{swapBusy?'Confirming…':'Approve & swap'}</button></div>}
              <small>Direct single-pool Uniswap v3 swaps on Base. ETH input is wrapped to WETH first. Token approvals are limited to the quoted amount. Review every wallet prompt.</small>
              {swapError && <p className="wallet-error" role="alert">{swapError}</p>}
              {swapTx && <p className="wallet-tx">Swap transaction: <a href={'https://basescan.org/tx/'+swapTx} target="_blank" rel="noreferrer">{swapTx.slice(0,12)}…{swapTx.slice(-8)} ↗</a></p>}
            </div>}
            {walletError && <p className="wallet-error" role="alert">{walletError}</p>}{walletTx && <p className="wallet-tx">Transaction: <a href={'https://basescan.org/tx/'+walletTx} target="_blank" rel="noreferrer">{walletTx.slice(0,12)}…{walletTx.slice(-8)} ↗</a></p>}
          </>}
        </section>
        <div className="agent-window"><div className="window-bar"><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="agent-greeting"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><div><strong>{authenticated ? 'Wallet connected' : 'Welcome to Clanktune.'}</strong><small>{authenticated ? shortAddress : 'Your music launch companion'}</small></div><span className="network-pill">{deploymentEngine === 'pons' ? 'ON ROBINHOOD' : 'ON BASE'}</span></div><div className="command-panel"><small>{authenticated ? 'PRIVY WALLET CONNECTED · BASE' : 'CLANKER V5 · MUSIC TOKEN LAUNCHPAD'}</small><strong>{authenticated ? 'What are we dropping today?' : 'Connect your wallet to start your first drop.'}</strong><div className="suggestions"><button type="button" onClick={() => setCommand('swap 0.1 ETH to USDC')}>Swap ETH → USDC</button><button type="button" onClick={() => {setWalletTab('send');setCommandFeedback('Enter the exact amount and destination address in the Send panel, then review carefully.');}}>Send USDC</button><button type="button" onClick={() => setCommand('Launch a music community token called Afterhours ticker AFTER')}>Launch a music token</button></div></div><form className="command-input" onSubmit={submitCommand}><input value={command} onChange={e => setCommand(e.target.value)} placeholder="Try: launch a token for my music community" aria-label="Describe your music token launch"/><button aria-label="Run command"></button></form>{commandFeedback && <div className="command-feedback" role="status">{commandFeedback}</div>}{deploymentDraft && <div className="agent-builder"><div className="builder-heading"><strong>New music drop</strong><span>{deploymentEngine === 'pons' ? 'PONS · ROBINHOOD CHAIN' : 'CLANKER V5 · BASE'}</span></div><label>Launch engine<select value={deploymentEngine} onChange={e=>{setDeploymentEngine(e.target.value);setDeploymentStage('draft');setDeploymentError('');setDeploymentTx('');setDeploymentAddress('');}}><option value="clanker">Clanker · Base</option><option value="pons" disabled>Pons · Robinhood Chain (coming soon)</option></select></label><label>Drop name / token name<input value={deploymentDraft.name} onChange={e => updateDraft('name',e.target.value)} maxLength={32}/></label><label>Ticker / symbol<input value={deploymentDraft.symbol} onChange={e => updateDraft('symbol',e.target.value.toUpperCase())} maxLength={10}/></label><label>Description<textarea value={deploymentDraft.description} onChange={e => updateDraft('description',e.target.value)} rows={2} maxLength={500} placeholder="Tell the story behind this music community…"/></label><section className="song-upload-panel"><div className="song-upload-heading"><strong>Attach your original song</strong><span>MP3 · WAV · FLAC / MAX 15 MB</span></div><label>Song title<input value={songTitle} onChange={e => setSongTitle(e.target.value)} maxLength={64} placeholder="Your track title"/></label><label>Artist name<input value={songArtist} onChange={e => setSongArtist(e.target.value)} maxLength={64} placeholder="Artist or creator name"/></label><label className="song-file-picker"><input type="file" accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac" onChange={handleSongSelect} disabled={songUploading || deploymentBusy}/><span>{songUploading ? 'Uploading song…' : songFile ? 'Choose another audio file' : 'Choose audio file'}</span></label>{songPreview && <div className="song-preview"><div><strong>{songFile?.name}</strong><small>{songUrl ? 'Uploaded and attached to this token draft' : 'Local preview'}</small></div><audio controls preload="metadata" src={songPreview}/></div>}<p>Your audio is hosted separately from the token. By uploading, you confirm you own or have permission to distribute it. Token ownership does not grant music copyright or royalty rights.</p></section><div className="artwork-upload-field"><label>Token artwork <span className="optional-label">JPG / PNG · MAX 1 MB</span></label><div className="artwork-upload-control">{imagePreview && <img className="artwork-upload-preview" src={imagePreview} alt="Selected token artwork preview"/>}<label className="artwork-pick-button"><input type="file" accept="image/jpeg,image/png" onChange={handleArtworkSelect} disabled={imageUploading || deploymentBusy}/><span>{imageUploading ? 'Uploading artwork…' : imagePreview ? 'Choose another image' : 'Choose from gallery'}</span></label>{imagePreview && !imageUploading && <span className="artwork-upload-done">UPLOADED</span>}</div>{!imagePreview && <input className="artwork-url-fallback" value={deploymentDraft.image} onChange={e => { updateDraft('image',e.target.value); setImagePreview(''); }} placeholder="Or paste an IPFS / HTTPS image URL"/>}</div><label>Artist or community X URL <span className="optional-label">OPTIONAL</span><input value={deploymentDraft.socialUrl} onChange={e => updateDraft('socialUrl',e.target.value)} placeholder="https://x.com/…"/></label>{deploymentEngine === 'clanker' ? <div className="builder-fees"><label>Buy tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.buyFee} onChange={e => updateDraft('buyFee',e.target.value)}/></label><label>Sell tax %<input type="number" min="1" max="10" step="0.1" value={deploymentDraft.sellFee} onChange={e => updateDraft('sellFee',e.target.value)}/></label></div> : <><div className="pons-engine-note"><strong>pons V2 · Robinhood Chain</strong><span>Native ETH launch · bonding-curve start · supply, launch fee and active configuration are read live from the verified factory before signing.</span><span>Your Privy wallet signs directly on-chain. No private key is sent to Clanktune or Pons.</span><div className="pons-engine-links"><a href="https://ponsfamily.com" target="_blank" rel="noreferrer">Open Pons launchpad ↗</a><a href="https://docs.ponsfamily.com/v2" target="_blank" rel="noreferrer">Integration docs ↗</a></div></div></>}{deploymentError && <p className="builder-error" role="alert">{deploymentError}</p>}{deploymentAddress ? <div className="builder-success"><strong>Drop is live onchain</strong>{songUrl && <div className="launched-song-player"><span>YOUR RELEASE</span><strong>{songTitle || deploymentDraft.name}</strong>{songArtist && <small>{songArtist}</small>}<audio controls preload="metadata" src={songUrl}/></div>}<span>{deploymentAddress}</span><a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/token/' : 'https://basescan.org/token/')+deploymentAddress} target="_blank" rel="noreferrer">View token ↗</a>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View deployment transaction ↗</a>}</div> : deploymentStage === 'uncertain' ? <div className="builder-success builder-uncertain"><strong>Transaction status needs checking</strong><span>{deploymentTx || 'Wallet/RPC submission could not be confirmed.'}</span>{deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">Check transaction ↗</a>}<p>Do not submit another launch until you confirm whether this transaction succeeded.</p></div> : <><div className="builder-actions"><button type="button" disabled={deploymentBusy || imageUploading || songUploading || deploymentEngine === 'pons' || ['sending','confirming','complete','uncertain'].includes(deploymentStage)} onClick={deployToken}>{deploymentEngine === 'pons' ? 'Pons launch integration pending' : deploymentBusy ? 'Launching…' : 'Launch token'}</button><button type="button" className="builder-cancel" disabled={deploymentBusy} onClick={() => {setDeploymentDraft(null);setDeploymentStage('');setDeploymentError('');setImagePreview('');}}>Cancel</button></div>{deploymentStage === 'sending' || deploymentStage === 'confirming' ? <p className="builder-status">{deploymentStage === 'sending' ? 'Waiting for wallet approval…' : `Transaction submitted. Waiting for ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'} confirmation…`} {deploymentTx && <a href={(deploymentEngine === 'pons' ? 'https://robinhoodchain.blockscout.com/tx/' : 'https://basescan.org/tx/')+deploymentTx} target="_blank" rel="noreferrer">View transaction</a>}</p> : deploymentStage === 'ready' ? <p className="builder-status">{deploymentEngine === 'pons' ? `Pons launch requires its direct wallet integration before it can be enabled.` : 'Ready to launch. Your wallet will ask you to approve the on-chain transaction.'}</p> : <p className="builder-status">Launching submits a real on-chain transaction after wallet approval. Network and gas fees apply.</p>}</>}</div>}<div className="agent-foot"><span>{authenticated ? `Your wallet signs every launch · ${deploymentEngine === 'pons' ? 'Robinhood Chain' : 'Base'}` : 'Connect your wallet to launch your sound'}</span><Sparkles size={14}/></div><div className="window-network"><span/> {deploymentEngine === 'pons' ? 'ROBINHOOD CHAIN' : 'BASE NETWORK'}</div></div><div className="command-page-note"><span className="live-dot"/> PRIVATE KEY NEVER LEAVES YOUR WALLET</div></div>
    </section>
    <footer className="footer section-wrap"><a className="brand" href="/"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="/">BACK HOME ↑</a></footer>
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
  return <main className="site-shell">
    <VantaBackground />
    <header className="nav">
      <a className="brand" href="#home" aria-label="Clanktune home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        <a href="/studio" onClick={event => { event.preventDefault(); setMenuOpen(false); notify("Rhythm Game will unlock after a ClankTune token has been successfully launched."); }}>Rhythm Game</a><a href="/command" onClick={() => setMenuOpen(false)}>Launch Studio</a><a href="#tools" onClick={() => setMenuOpen(false)}>Explore</a><a href="#market" onClick={() => setMenuOpen(false)}>Discover</a>
      </nav>
      <div className="nav-actions"><button className="icon-button account" onClick={() => authenticated ? logout() : login()} aria-label="Wallet account">{authenticated ? <span className="wallet-short">{shortAddress}</span> : <Wallet size={17}/>}</button><button className="launch-button" onClick={() => { window.location.href = '/command'; }} disabled={!privyReady}>{authenticated ? 'Launch App' : 'Launch Agent'} </button><button className="icon-button menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button></div>
    </header>
    <section className="hero section-wrap" id="home">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> MUSIC CULTURE, ON BASE</div><h1>Music has a new home.<br/><em>Onchain.</em></h1><p className="hero-lede">Clanktune brings music culture to Base — a place to discover music-led tokens, launch a community asset, and give every release an onchain home.</p><div className="hero-actions"><button className="secondary-button" onClick={() => scrollTo('market')}>Discover </button><button className="secondary-button" onClick={() => scrollTo('analyze')}>Token Scanner</button></div><div className="hero-meta"><span className="base-orb"><CircleDot size={12}/></span> MUSIC CULTURE <i/> POWERED BY BASE</div></div>
      <div className="agent-wrap home-command-card"><div className="agent-window"><div className="window-bar"><div className="window-dots"><i/><i/><i/></div><span>CLANKTUNE RADIO</span><Command size={13}/></div><div className="home-command-art"><div className="agent-avatar"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></div><span className="network-pill">ON BASE</span><HomeMusicPlayer/><h2>Music moves.<br/><em>Communities follow.</em></h2><p>A home for music-led communities, with token launches signed directly by your wallet.</p><a className="primary-button" href="/command">Launch App </a></div><div className="agent-foot"><span>CLANKER V5 · ONCHAIN MUSIC LAUNCHES</span><Sparkles size={14}/></div></div><div className="agent-caption"><ShieldCheck size={14}/> Make music. Build community. Own the culture.</div></div>
    </section>
    <section className="tools-section section-wrap" id="tools"><div className="section-heading"><div><div className="eyebrow cyan">LIVE TOOLS</div><h2>Make noise onchain.</h2><p>Discover emerging music communities, explore token activity, and launch a project with your wallet.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,body,action,target}) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={18}/></div><h3>{title}</h3><p>{body}</p><button onClick={() => target === 'launch' ? scrollTo('launch') : scrollTo(target)}>{action} </button></article>)}</div></section>
    <section className="market-section section-wrap" id="market"><div className="market-head"><div><div className="eyebrow cyan">THE SOUND OF ONCHAIN</div><h2>Fresh drops on Base </h2><p>Discover the latest tokens moving through the onchain music scene.</p></div><div className="market-controls"><div className="market-tabs">{['Trending','New','Watchlist'].map(t => <button key={t} className={tab===t?'active':''} onClick={() => {setTab(t); if(t==='Watchlist') setShowAll(true);}}>{t}</button>)}</div><button className="view-all" onClick={() => setShowAll(!showAll)}>{showAll?'Show less':'View all tokens'} </button></div></div><div className="market-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search drops, artists, tokens..." aria-label="Search tokens"/></div>{(marketLoading || marketError) && <div className="market-status">{marketLoading ? 'FETCHING LIVE BASE TOKENS…' : marketError}</div>}<div className="token-grid">{(showAll ? filtered : filtered.slice(0,6)).map((token,i) => <article className="token-card" key={token.address || token.ticker+i} role="button" tabIndex={0} onClick={() => setSelectedToken(token)} onKeyDown={e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedToken(token); } }}><div className="token-top"><div className="token-identity"><div className={'token-avatar '+token.tone}>{token.image ? <img src={token.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : token.symbol}</div><div><strong>{token.name}</strong><small>{token.ticker}</small></div></div><div className="token-card-actions"><button className={watchlist.includes(token.address || token.ticker) ? 'watch-button saved' : 'watch-button'} aria-label={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} title={watchlist.includes(token.address || token.ticker) ? 'Remove from watchlist' : 'Add to watchlist'} onClick={e => { e.stopPropagation(); toggleWatchlist(token); }}><Sparkles size={13}/></button><span className="hot-pill"><Zap size={10}/> HOT</span></div></div><div className="token-stats token-stats-market"><div><small>Price</small><strong>{token.price}</strong></div><div><small>Market cap</small><strong>{token.marketCap}</strong></div><div className="align-right"><small>24h volume</small><strong>{token.volume}</strong></div></div><div className="token-bottom"><span>24h {token.change}</span><span>{token.date}</span></div></article>)}</div>{nextCursor && <div className="market-load-more"><button type="button" onClick={loadMoreTokens} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more tokens'}</button></div>}{!marketLoading && !marketError && filtered.length === 0 && <div className="market-disclaimer">{tab === 'Watchlist' ? 'Your watchlist is empty. Save tokens with the star control on any token card.' : 'No tokens match your search.'}</div>}</section>
    <section className="simple-section section-wrap" id="analyze">
      <div className="eyebrow cyan">TOKEN SCANNER / BASE MAINNET</div>
      <h2>Explore any token.</h2>
      <p className="section-intro">Inspect a Base wallet or token contract. Review ETH balances, contract details, and available token metadata before interacting.</p>
      <form className="analyzer-form" onSubmit={analyzeAddress}>
        <input value={analysisAddress} onChange={e => setAnalysisAddress(e.target.value)} placeholder="Paste a Base wallet or contract address (0x…)" aria-label="Base wallet or contract address"/>
        <button type="submit" disabled={analysisLoading}>{analysisLoading ? 'Scanning…' : 'Scan address'}</button>
      </form>
      {analysisError && <p className="analyzer-error" role="alert">{analysisError}</p>}
      {analysis && <div className="analysis-result">
        <div className="analysis-result-head">
          <div><span className="result-label">ADDRESS TYPE</span><strong>{analysis.type === 'contract' ? 'Smart contract' : 'Wallet address'}</strong></div>
          <span className="network-pill">BASE MAINNET</span>
        </div>
        <div className="analysis-address">{analysis.address}</div>
        <div className="analysis-metrics">
          <div><small>ETH balance</small><strong>{Number(analysis.balanceEth).toFixed(6)} ETH</strong></div>
          <div><small>Transactions sent</small><strong>{Number(analysis.transactionCount || 0).toLocaleString('en-US')}</strong></div>
          {analysis.contract && <div><small>Contract bytecode</small><strong>{Number(analysis.contract.bytecodeBytes || 0).toLocaleString('en-US')} bytes</strong></div>}
          {analysis.token && <>
            <div><small>Token name</small><strong>{analysis.token.name || 'Not available'}</strong></div>
            <div><small>Symbol</small><strong>{analysis.token.symbol || 'Not available'}</strong></div>
            <div><small>Decimals</small><strong>{analysis.token.decimals ?? '—'}</strong></div>
            <div><small>Total supply</small><strong>{analysis.token.totalSupply || 'Not available'}</strong></div>
          </>}
        </div>
        {analysis.token?.market && <div className="scanner-market">
          <div className="scanner-market-head"><strong>Live market snapshot</strong><span>DEXSCREENER · BASE</span></div>
          <div className="scanner-market-grid">
            <div><small>Price</small><strong>{analysis.token.market.priceUsd == null ? '—' : '$' + Number(analysis.token.market.priceUsd).toPrecision(6)}</strong></div>
            <div><small>Liquidity</small><strong>{analysis.token.market.liquidityUsd == null ? '—' : '$' + Number(analysis.token.market.liquidityUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h volume</small><strong>{analysis.token.market.volume24hUsd == null ? '—' : '$' + Number(analysis.token.market.volume24hUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>Market cap / FDV</small><strong>{analysis.token.market.marketCapUsd == null ? '—' : '$' + Number(analysis.token.market.marketCapUsd).toLocaleString('en-US', {maximumFractionDigits:0})}</strong></div>
            <div><small>24h change</small><strong>{analysis.token.market.change24h == null ? '—' : (analysis.token.market.change24h > 0 ? '+' : '') + Number(analysis.token.market.change24h).toFixed(2) + '%'}</strong></div>
            <div><small>Pool</small><strong>{analysis.token.market.dexId || 'Not available'}</strong></div>
          </div>
          {analysis.token.market.url && <a href={analysis.token.market.url} target="_blank" rel="noreferrer">Open trading pair</a>}
        </div>}
        <a href={analysis.blockExplorer} target="_blank" rel="noreferrer">View address on BaseScan</a>
      </div>}
      <p className="analyzer-disclaimer">READ-ONLY LOOKUP · BASE MAINNET · NO TRANSACTIONS ARE SIGNED</p>
    </section>
    
    <footer className="footer section-wrap"><a className="brand" href="#home"><span className="brand-face"><img src="https://iili.io/ouuhkLx.jpg" alt="" /></span><span>Clank<span className="brand-tune">Tune</span></span></a><span>BUILT ON BASE <i/> MADE FOR ONCHAIN</span><a href="/legal">LEGAL &amp; TRUST</a><a className="footer-social" href="https://x.com/ClankTune" target="_blank" rel="noopener noreferrer" aria-label="Follow Clanktune on X">FOLLOW ON X ↗</a><a href="#home">BACK TO TOP ↑</a></footer>
    {selectedToken && <div className="token-modal-backdrop" onClick={() => setSelectedToken(null)}><section className="token-modal" role="dialog" aria-modal="true" aria-label={selectedToken.name + ' token details'} onClick={e => e.stopPropagation()}><button className="token-modal-close" onClick={() => setSelectedToken(null)} aria-label="Close token details"><X size={18}/></button><div className="eyebrow cyan">DROP DETAILS</div><div className="token-modal-title"><div className={'token-avatar '+selectedToken.tone}>{selectedToken.image ? <img src={selectedToken.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : selectedToken.symbol}</div><div><h3>{selectedToken.name}</h3><span>{selectedToken.ticker}</span></div></div><div className="token-modal-stats"><div><small>Price</small><strong>{selectedToken.price}</strong></div><div><small>Market cap</small><strong>{selectedToken.marketCap}</strong></div><div><small>24h volume</small><strong>{selectedToken.volume}</strong></div><div><small>24h change</small><strong>{selectedToken.change}</strong></div></div><div className="token-modal-address"><small>CONTRACT ADDRESS</small><span>{selectedToken.address || 'Contract address not supplied by market feed'}</span></div>{selectedToken.address && <a className="token-modal-link" href={'https://www.clanker.world/clanker/'+selectedToken.address} target="_blank" rel="noreferrer">View token on Clanker </a>}<p>Market information is supplied by the Clanker token feed and may be delayed. Always verify contract addresses before interacting.</p></section></div>}
    {notice && <div className="toast"><Sparkles size={15}/>{notice}</div>}
  </main>;
}
