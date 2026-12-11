import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function Arena({ running, onPlayerHit, onEnemyHit, actionRef }) {
  const host = useRef(null);
  const sceneRef = useRef(null);
  const fightersRef = useRef(null);
  const runningRef = useRef(running);
  const callbacks = useRef({ onPlayerHit, onEnemyHit });
  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => { callbacks.current = { onPlayerHit, onEnemyHit }; }, [onPlayerHit, onEnemyHit]);

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080a12');
    scene.fog = new THREE.Fog('#080a12', 15, 35);
    const camera = new THREE.PerspectiveCamera(38, root.clientWidth / root.clientHeight, .1, 100);
    camera.position.set(0, 4.4, 11.5);
    camera.lookAt(0, 1.1, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    renderer.setSize(root.clientWidth, root.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    root.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xa9c8ff, 0x17101d, 2.0));
    const key = new THREE.DirectionalLight(0xffd8ae, 3.2);
    key.position.set(-4, 8, 6); key.castShadow = true; scene.add(key);
    const rim = new THREE.PointLight(0x5d79ff, 32, 18);
    rim.position.set(5, 4, -3); scene.add(rim);
    const pink = new THREE.PointLight(0xff315f, 24, 16);
    pink.position.set(-6, 3, 1); scene.add(pink);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshStandardMaterial({ color: '#171b2a', roughness: .72, metalness: .22 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.04; floor.receiveShadow = true; scene.add(floor);
    const grid = new THREE.GridHelper(24, 30, 0x58648e, 0x2a314a);
    grid.position.y = -.025; grid.material.transparent = true; grid.material.opacity = .22; scene.add(grid);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, .12, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x7788ff, transparent: true, opacity: .42, side: THREE.DoubleSide }));
    ring.position.y = .02; scene.add(ring);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.BoxGeometry(.09, 2.5, .09), new THREE.MeshStandardMaterial({ color: i % 2 ? '#26365c' : '#54263f', emissive: i % 2 ? '#172f7a' : '#6b1434', emissiveIntensity: .7 }));
      post.position.set(Math.cos(a) * 7.5, 1.2, Math.sin(a) * 5.4 - 1); scene.add(post);
    }
    const platform = new THREE.Mesh(new THREE.BoxGeometry(17, .22, 12), new THREE.MeshStandardMaterial({ color: '#111522', metalness: .55, roughness: .45 }));
    platform.position.set(0, -.19, -1); platform.receiveShadow = true; scene.add(platform);

    const makeFighter = (color, accent, x, z, flip) => {
      const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = flip ? Math.PI : 0;
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .12 });
      const trim = new THREE.MeshStandardMaterial({ color: accent, metalness: .35, roughness: .3, emissive: accent, emissiveIntensity: .12 });
      const skin = new THREE.MeshStandardMaterial({ color: '#c98e70', roughness: .75 });
      const part = (geo, material, pos, parent = group) => { const m = new THREE.Mesh(geo, material); m.position.set(...pos); m.castShadow = true; parent.add(m); return m; };
      part(new THREE.CapsuleGeometry(.34, .72, 5, 10), mat, [0, 1.35, 0]);
      part(new THREE.SphereGeometry(.27, 20, 16), skin, [0, 2.08, 0]);
      part(new THREE.BoxGeometry(.44, .13, .42), trim, [0, 2.31, -.02]);
      part(new THREE.BoxGeometry(.65, .14, .48), trim, [0, 1.7, .02]);
      const arms = [];
      [-1, 1].forEach(side => {
        const pivot = new THREE.Group(); pivot.position.set(side * .43, 1.72, 0); group.add(pivot);
        const arm = part(new THREE.CapsuleGeometry(.13, .58, 4, 8), mat, [0, -.34, 0], pivot);
        part(new THREE.SphereGeometry(.17, 12, 10), trim, [0, -.7, .02], pivot);
        arms.push(pivot);
        const leg = part(new THREE.CapsuleGeometry(.16, .62, 4, 8), mat, [side * .2, .48, 0]);
        part(new THREE.BoxGeometry(.3, .14, .48), trim, [side * .2, .12, .1]);
        leg.rotation.z = side * -.05;
      });
      return { group, arms };
    };
    const player = makeFighter('#d9e1f5', '#55c8ff', -2.0, 1.3, false);
    const rival = makeFighter('#5d1e32', '#ff476f', 2.0, -1.1, true);
    scene.add(player.group, rival.group);
    fightersRef.current = { player, rival };
    sceneRef.current = scene;

    let frame = 0;
    let last = 0;
    const animate = (time) => {
      frame = requestAnimationFrame(animate);
      const t = time * .001;
      const f = fightersRef.current;
      if (f) {
        f.player.group.position.y = Math.sin(t * 3) * .035;
        f.rival.group.position.y = Math.sin(t * 3 + 1) * .035;
        f.player.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 3 + i) * .08; });
        f.rival.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 3.2 + i + 2) * .08; });
        const act = actionRef.current;
        if (act && act.until > time) {
          const fighter = act.side === 'player' ? f.player : f.rival;
          fighter.arms[act.arm || 0].rotation.x = -1.75;
          fighter.group.position.x = act.side === 'player' ? -1.72 : 1.72;
        } else if (act) actionRef.current = null;
        if (runningRef.current && time - last > 2600) {
          last = time;
          callbacks.current.onPlayerHit(4 + Math.floor(Math.random() * 5));
          actionRef.current = { side: 'rival', arm: Math.floor(Math.random() * 2), until: time + 230 };
        }
      }
      renderer.render(scene, camera);
    };
    animate(0);
    const resize = () => {
      if (!root.clientWidth || !root.clientHeight) return;
      camera.aspect = root.clientWidth / root.clientHeight; camera.updateProjectionMatrix();
      renderer.setSize(root.clientWidth, root.clientHeight);
    };
    const observer = new ResizeObserver(resize); observer.observe(root);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); renderer.dispose(); root.removeChild(renderer.domElement); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); };
  }, []);
  return <div className="arena-canvas" ref={host} aria-label="3D fighting arena" />;
}

const MOVES = [
  { key: 'J', label: 'PUNCH', code: 'punch' },
  { key: 'K', label: 'KICK', code: 'kick' },
  { key: 'L', label: 'POWER', code: 'power' },
  { key: 'SPACE', label: 'GUARD', code: 'guard' }
];

export default function App() {
  const [health, setHealth] = useState(100);
  const [enemyHealth, setEnemyHealth] = useState(100);
  const [round, setRound] = useState(1);
  const [timeLeft, setTimeLeft] = useState(90);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('READY TO FIGHT');
  const [combo, setCombo] = useState(0);
  const actionRef = useRef(null);
  const lastHit = useRef(0);

  const playerHit = useCallback((damage) => setHealth(v => Math.max(0, v - damage)), []);
  const enemyHit = useCallback((damage) => setEnemyHealth(v => Math.max(0, v - damage)), []);
  const act = useCallback((move) => {
    if (!running) return;
    const now = Date.now();
    actionRef.current = { side: 'player', arm: move === 'kick' ? 1 : 0, until: performance.now() + 260 };
    if (move === 'guard') { setMessage('GUARD'); return; }
    const damage = move === 'power' ? 16 : move === 'kick' ? 10 : 7;
    enemyHit(damage);
    setCombo(c => now - lastHit.current < 1500 ? c + 1 : 1);
    lastHit.current = now;
    setMessage(move === 'power' ? 'POWER STRIKE!' : move === 'kick' ? 'HIGH KICK!' : 'JAB!');
  }, [running, enemyHit]);

  useEffect(() => {
    const keyMap = { j: 'punch', k: 'kick', l: 'power', ' ': 'guard' };
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (keyMap[k]) { e.preventDefault(); act(keyMap[k]); }
      if (e.key === 'Enter' && !running) start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, running]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTimeLeft(v => Math.max(0, v - 1)), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (enemyHealth <= 0 && running) { setRunning(false); setMessage('K.O. — YOU WIN'); }
    else if (health <= 0 && running) { setRunning(false); setMessage('K.O. — YOU LOSE'); }
    else if (timeLeft <= 0 && running) { setRunning(false); setMessage(health >= enemyHealth ? 'TIME UP — YOU WIN' : 'TIME UP — YOU LOSE'); }
  }, [health, enemyHealth, timeLeft, running]);

  function start() {
    setHealth(100); setEnemyHealth(100); setTimeLeft(90); setCombo(0); setMessage('FIGHT!');
    setRunning(true);
  }
  function nextRound() {
    setRound(r => r + 1); start();
  }

  return <main className="game-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">C</span><span>CLASH<span className="brand-muted">/ARENA</span></span></a>
      <div className="top-center"><span className="live-dot" /> ARCADE MODE <span className="top-divider">/</span> 1 VS 1</div>
      <button className="sound-button" onClick={() => setMessage('SOUND SETTINGS COMING SOON')}>SETTINGS <span>⚙</span></button>
    </header>
    <section className="game-stage">
      <div className="stage-topline"><span>IRON DISTRICT</span><span>STAGE 01 <i>•</i> NIGHTFALL</span></div>
      <div className="fighter-hud">
        <div className="fighter-card player-card">
          <div className="fighter-name"><span className="fighter-number">01</span><div><strong>KAITO</strong><small>THE BLUE PHANTOM</small></div></div>
          <div className="health-track"><span style={{ width: health + '%' }} /></div>
          <div className="health-caption"><span>VITALITY</span><b>{health}%</b></div>
        </div>
        <div className="round-display"><small>ROUND</small><strong>{round}</strong><div className="round-line" /></div>
        <div className="fighter-card rival-card">
          <div className="fighter-name"><div><strong>RAZOR</strong><small>THE RED FANG</small></div><span className="fighter-number">02</span></div>
          <div className="health-track"><span style={{ width: enemyHealth + '%' }} /></div>
          <div className="health-caption"><span>VITALITY</span><b>{enemyHealth}%</b></div>
        </div>
      </div>
      <div className="timer">{String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}</div>
      <Arena running={running} onPlayerHit={playerHit} onEnemyHit={enemyHit} actionRef={actionRef} />
      <div className="stage-message"><span>{message}</span>{combo > 1 && <b>{combo} HIT COMBO</b>}</div>
      {!running && <div className="start-overlay"><div className="overlay-kicker">THE FIGHT IS YOURS</div><h1>{message === 'READY TO FIGHT' ? <>ENTER THE<br/><em>ARENA.</em></> : message}</h1><p>Master your timing. Break their defense. Claim victory.</p><button className="fight-button" onClick={start}> {message.includes('K.O.') || message.includes('TIME UP') ? 'FIGHT AGAIN' : 'START FIGHT'} <span>↗</span></button></div>}
      <div className="stage-bottom"><span>© CLASH ARENA</span><span>3D COMBAT PROTOTYPE <i>•</i> BUILD 001</span></div>
    </section>
    <section className="control-deck">
      <div className="control-copy"><small>PLAYER 01</small><strong>YOUR MOVES</strong><span>Choose your attack and take control.</span></div>
      <div className="move-list">{MOVES.map(m => <button key={m.code} className={'move move-' + m.code} onClick={() => act(m.code)} disabled={!running}><kbd>{m.key === 'SPACE' ? '␣' : m.key}</kbd><span>{m.label}</span></button>)}</div>
      <div className="keyboard-hint"><span>KEYBOARD</span><b>J / K / L</b><small>SPACE TO GUARD</small></div>
    </section>
    <footer className="site-footer"><span>CLASH/ARENA <i>—</i> FIGHT WITH PURPOSE.</span><span>ORIGINAL CHARACTERS · ORIGINAL WORLD</span></footer>
  </main>;
}
