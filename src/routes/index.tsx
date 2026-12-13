import { createFileRoute, useHydrated } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Camera, Check, CheckCircle2, ChevronRight, Copy, ImagePlus, Leaf, LockKeyhole, ScanLine, ShieldCheck, Sparkles, Type, X, Zap } from 'lucide-react';
import { getAccess, unlockAccess, lockAccess } from '@/lib/access.functions';
import { solveWithAI } from '@/lib/solver.functions';
import { solveLocally } from '@/lib/sequence';
import { captureFrame, readUpload, recogniseImage, prepareOcr, releaseOcr } from '@/lib/capture';
import type { SolverAnswer } from '@/lib/solver-schema';

const accessOptions = queryOptions({ queryKey: ['access'], queryFn: () => getAccess(), staleTime: 0 });
export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(accessOptions),
  head: () => ({ meta: [
    { title: 'IQ Solver — A little help with the unknown.' },
    { name: 'description', content: 'A local-first psychometric practice tool. Capture, upload or type a question and understand the pattern with a clear explanation.' },
    { property: 'og:title', content: 'IQ Solver — A little help with the unknown.' },
    { property: 'og:description', content: 'Practice psychometric questions with fast local solving and Claude for the harder ones.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: Index,
});
function Mark() { return <span className="brand-mark" aria-hidden="true"><span/><span/><span/><span/></span>; }
function Index() {
  const { data: access } = useSuspenseQuery(accessOptions);
  const client = useQueryClient();
  const hydrated = useHydrated();
  const unlockFn = useServerFn(unlockAccess);
  const lockFn = useServerFn(lockAccess);
  const unlockMutation = useMutation({ mutationFn: unlockFn });
  const lockMutation = useMutation({ mutationFn: lockFn });
  const [password, setPassword] = useState('');
  const [accessError, setAccessError] = useState('');
  const [share, setShare] = useState(false);
  const [copied, setCopied] = useState(false);
  async function enter(e: React.FormEvent) {
    e.preventDefault(); setAccessError('');
    try {
      const response = await unlockMutation.mutateAsync({ data: { password } });
      if (!response.ok) { setAccessError(response.error); return; }
      setPassword(''); await client.invalidateQueries({ queryKey: ['access'] });
    } catch { setAccessError('Access could not be checked. Please try again.'); }
  }
  async function leave() { await lockMutation.mutateAsync({}); await client.invalidateQueries({ queryKey: ['access'] }); }
  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.origin); setCopied(true); } catch { setCopied(false); }
  }
  return <div className={`app-shell ${access.unlocked ? '' : 'paper-landing'}`}>
    <header className="site-header"><div className="header-inner">
      <div className="brand"><Mark/><span>Calibration Swiftly</span><span className="brand-tag">PRACTICE, SMARTER.</span></div>
      <nav aria-label="Main navigation"><span className="nav-active">Solver</span><button onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>How it works</button></nav>
      <div className="header-actions"><button className="share-button" disabled={!hydrated} onClick={() => setShare(true)}><ArrowUpRight size={16}/> Share with friends</button>{access.unlocked && <button className="icon-button" aria-label="End session" onClick={leave} disabled={lockMutation.isPending}><LockKeyhole size={17}/></button>}</div>
    </div></header>
    <main>
      {access.unlocked ? <section className="intro"><div className="eyebrow"><span className="status-dot"/> YOUR NEXT STEP STARTS WITH PRACTICE</div><h1>Think clearer.<br className="mobile-break"/> <span>{'\n'}</span></h1><p>A little clarity goes a long way. Turn a tricky question<br className="desktop-break"/> into an answer you can understand.</p><div className="intro-chips"><span><Zap size={14}/> Local-first solving</span><span><Sparkles size={14}/> AI when you need it</span><span><ShieldCheck size={14}/> Private by design</span></div></section> : <section className="paper-intro">
        <span className="paper-kicker">a small tool for curious minds</span>
        <h1>There’s a pattern<br/>in here <em>somewhere.</em></h1>
        <p>Let’s find it.</p>
      </section>}
      {!access.unlocked ? <section className="access-card" aria-labelledby="access-title">
        <div className="notebook-scrap" aria-hidden="true"><span className="scrap-caption">back of an envelope, no. 01</span><div className="scrap-sequence">2, 4, 8, 16, <span>?</span></div><div className="pencil-note">there it is.</div><span className="scrap-bottom">look a little closer ↗</span></div>
        <form className="access-form" onSubmit={enter}><span className="door-note">psst. you’re in the right place.</span><h3 id="access-title">Got the password?</h3><label htmlFor="password">Session passcode</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your shared password" maxLength={256} required disabled={unlockMutation.isPending}/>{accessError && <p className="error-message" role="alert">{accessError}</p>}{!access.configured && <p className="error-message">Friend access is waiting for the owner to set a passcode.</p>}<button className="primary-button" type="submit" disabled={!hydrated || !password || !access.configured || unlockMutation.isPending}>{unlockMutation.isPending ? 'Checking access…' : 'Come on in'}<ArrowRight size={18}/></button><div className="form-note">Enter once. Then it’s just you and the questions.</div></form>
      </section> : <Workspace/>}
      {access.unlocked ? <section className="how-section" id="how-it-works"><div className="section-heading"><h2>A simpler way to work it out.</h2><span>LESS GUESSWORK. MORE UNDERSTANDING.</span></div><div className="how-grid"><article><span className="step-number">01</span><div><h3>Bring your question</h3><p>Use your camera, upload an image,<br className="desktop-break"/> or type it out. Whatever works for you.</p></div><ScanLine size={21}/></article><article><span className="step-number">02</span><div><h3>Take the smart path</h3><p>Simple patterns stay on your device.<br className="desktop-break"/> Claude helps with the harder questions.</p></div><Zap size={21}/></article><article><span className="step-number">03</span><div><h3>Understand the why</h3><p>Get the answer and a clear explanation.<br className="desktop-break"/> Build confidence, one question at a time.</p></div><Sparkles size={21}/></article></div></section> : <section className="paper-how" id="how-it-works"><span>bring a question.</span><span>find the thread.</span><span>see what clicks.</span></section>}
      <div className="practice-note"><ShieldCheck size={16}/><p>{access.unlocked ? 'Made for preparation and practice. Only use assistance in assessments that allow it. AI answers can be wrong—always check the reasoning.' : 'For practice, or where help is allowed. Answers can be wrong; check the reasoning.'}</p></div>
    </main>
    <footer><div className="footer-brand"><Mark/>{'\n'}</div><span>A little help with the unknown.</span><span className="footer-leaf">made for the next question.</span></footer>
    {share && <div className="modal-backdrop" onClick={() => setShare(false)}><section className="share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}><button className="modal-close icon-button" aria-label="Close sharing" onClick={() => setShare(false)}><X size={19}/></button><ArrowUpRight size={26}/><h2 id="share-title">Better practice, together.</h2><p>Share this link and send your passcode separately. Your friends unlock their own session before solving.</p><input aria-label="Link to share" readOnly value={hydrated ? window.location.origin : ''}/><button className="primary-button" onClick={copyLink}>{copied ? <Check size={17}/> : <Copy size={17}/>} {copied ? 'Link copied' : 'Copy link'}</button><small>Send the passcode separately from the link.</small></section></div>}
  </div>;
}

type Mode = 'type' | 'camera' | 'upload';
function Workspace() {
  const [mode, setMode] = useState<Mode>('type');
  const [text, setText] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState<SolverAnswer | null>(null);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [readConfidence, setReadConfidence] = useState<number | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const active = useRef(false);
  const mounted = useRef(true);
  const cache = useRef(new Map<string, SolverAnswer>());
  const solveFn = useServerFn(solveWithAI);
  const ai = useMutation({ mutationFn: solveFn });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; stream.current?.getTracks().forEach((track) => track.stop()); void releaseOcr(); }; }, []);
  useEffect(() => { if (mode !== 'camera') { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCameraReady(false); setCameraActive(false); } }, [mode]);
  async function enableCamera() {
    setError(''); setCameraReady(false);
    if (!navigator.mediaDevices?.getUserMedia) { setError('Camera access needs HTTPS and a supported browser. You can upload an image or type instead.'); return; }
    try {
      stream.current?.getTracks().forEach((track) => track.stop());
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
      if (!mounted.current) { next.getTracks().forEach((t) => t.stop()); return; }
      stream.current = next; setCameraActive(true);
      const player = video.current;
      if (player) { player.srcObject = next; await player.play(); }
      next.getVideoTracks().forEach((track) => track.addEventListener('ended', () => { setCameraReady(false); setCameraActive(false); }));
    } catch { setCameraActive(false); setError('Camera access was not granted or the camera is unavailable. Allow access and retry, or upload an image.'); }
  }
  function changeMode(next: Mode) { if (busy) return; setMode(next); setImage(null); setReadConfidence(null); setText(''); setError(''); if (next !== 'type') void prepareOcr().catch(() => {}); }
  async function upload(file: File | undefined) {
    if (!file || active.current) return;
    try { setError(''); setImage(await readUpload(file)); setText(''); setReadConfidence(null); } catch (e) { setError(e instanceof Error ? e.message : 'The image could not be read.'); }
    if (input.current) input.current.value = '';
  }
  async function run(recheck = false) {
    if (active.current) return;
    active.current = true; setBusy(true); setError(''); setCopied(false);
    const start = performance.now();
    try {
      let picture = image;
      let question = text.trim();
      let confidence = readConfidence ?? 100;
      if (mode === 'camera' && !recheck) {
        if (!video.current || !guide.current || !cameraReady) throw new Error('Enable your camera and wait for a live picture first.');
        picture = captureFrame(video.current, guide.current); setImage(picture); question = ''; setText(''); setReadConfidence(null);
      }
      if (!question && picture && !recheck) {
        setPhase('Reading your image on this device…');
        try { const reading = await recogniseImage(picture); question = reading.text; confidence = reading.confidence; setText(question); setReadConfidence(confidence); } catch { confidence = 0; setPhase('Image reading unavailable. Claude will look at the image.'); }
      }
      if (!question && !picture) throw new Error('Add a question before solving.');
      const key = picture ? `${picture}|${question}` : question;
      const saved = cache.current.get(key);
      if (!recheck && saved) { setResult(saved); setPhase('Reused this session’s answer. No new AI request.'); }
      else {
        const decision = solveLocally(question, confidence);
        if (!recheck && decision.result) { setResult(decision.result); cache.current.set(key, decision.result); setPhase('Solved on your device. No AI used.'); }
        else {
          setPhase(recheck ? 'Claude is checking your answer…' : 'Claude is working through your question…');
          const response = await ai.mutateAsync({ data: { text: question, ...(picture ? { image: picture.split(',')[1] ?? '' } : {}), recheck } });
          if (response.error || !response.result) throw new Error(response.error || 'No answer was returned.');
          setResult(response.result); cache.current.set(key, response.result); setPhase('Answer ready. Check the reasoning below.');
        }
      }
      setElapsed((performance.now() - start) / 1000);
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); setPhase('Your input and previous answer are kept.'); }
    finally { active.current = false; if (mounted.current) setBusy(false); }
  }
  function reset() { setText(''); setImage(null); setReadConfidence(null); setResult(null); setError(''); setPhase(''); setElapsed(null); setCopied(false); }
  async function copyAnswer() { if (!result) return; const text = result.parts && result.parts.length > 1 ? result.parts.map((p) => `${p.label} ${p.answer}\n${p.explanation}`).join('\n\n') : `${result.answer}\n${result.explanation}`; try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setError('Copy was not allowed by your browser. You can select the answer instead.'); } }
  return <section className="workspace" aria-label="Problem-solving workspace">
    <div className="workspace-bar"><span><span className="status-dot"/> SESSION READY <span className="session-divider">/</span><span className="bar-muted"> One question at a time.</span></span><span><ShieldCheck size={14}/> Unlocked for this session</span></div>
    <div className="workspace-grid"><section className="question-panel"><div className="panel-title"><div><span className="small-label">LET’S WORK IT OUT</span><h2>Your question</h2></div><button className="text-button" disabled={busy} onClick={reset}>New question <span>+</span></button></div>
      <div className="source-switch" aria-label="Question input method">{([{ value: 'camera', label: 'Camera', icon: Camera }, { value: 'upload', label: 'Upload image', icon: ImagePlus }, { value: 'type', label: 'Type question', icon: Type }] as const).map(({ value, label, icon: Icon }) => <button key={value} aria-pressed={mode === value} disabled={busy} onClick={() => changeMode(value)}><Icon size={16}/>{label}</button>)}</div>
      {mode === 'type' ? <div className="typed-question"><label htmlFor="question">THE QUESTION, IN YOUR WORDS</label><textarea id="question" placeholder={'e.g. What comes next in the sequence?\n2, 4, 6, 8, ?'} value={text} maxLength={4000} disabled={busy} onChange={(e) => { setText(e.target.value); setReadConfidence(null); }}/><span className="character-count">{text.length} / 4,000</span></div> : mode === 'camera' ? <div className="camera-area"><video ref={video} autoPlay muted playsInline onLoadedData={() => setCameraReady(true)} onPause={() => setCameraReady(false)} onPlaying={() => { if ((video.current?.readyState ?? 0) >= 2) setCameraReady(true); }}/><div ref={guide} className="capture-guide"><i/><i/><i/><i/></div>{!cameraActive && <div className="camera-prompt"><Camera size={34}/><h3>A question. A quick capture.</h3><p>Fit the whole question and its choices<br/>inside the frame.</p><button className="secondary-button" onClick={enableCamera}>Enable camera <ArrowRight size={16}/></button></div>}<span className="camera-status">{cameraReady ? 'Live camera · ready to capture' : cameraActive ? 'Preparing the live picture…' : 'Your camera is off'}</span></div> : <div className={`upload-area ${image ? 'has-image' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void upload(e.dataTransfer.files[0]); }}>{image ? <img src={image} alt="Question uploaded for solving" width={1600} height={1000} fetchPriority="high"/> : <><span className="upload-icon"><ImagePlus size={29}/></span><h3>Drop in your question.</h3><p>A clear image makes a clearer answer.</p></>}<button className="secondary-button" disabled={busy} onClick={() => input.current?.click()}>{image ? 'Replace image' : 'Choose an image'} <ArrowUpRight size={16}/></button><small>JPG, PNG or WebP · Up to 12 MB</small><input ref={input} type="file" aria-label="Question image" accept="image/jpeg,image/png,image/webp" onChange={(e) => void upload(e.target.files?.[0])}/></div>}
      {mode === 'type' ? <div className="examples"><span>Try a pattern</span>{['2, 4, 6, 8, ?', '1, 2, 4, 8, ?', '1, 1, 2, 3, 5, ?'].map((example) => <button key={example} disabled={busy} onClick={() => { setText(example); setReadConfidence(null); setError(''); }}>{example}<ChevronRight size={12}/></button>)}</div> : <div className="image-tip"><ScanLine size={15}/> Include the full question and all answer choices.</div>}
      {image && <details className="detected-text"><summary>Review or correct detected text</summary><label htmlFor="detected-question">Image reading (the original image is kept)</label><textarea id="detected-question" value={text} maxLength={4000} disabled={busy} onChange={(e) => { setText(e.target.value); setReadConfidence(100); }}/></details>}
      <button className="primary-button solve-button" onClick={() => void run()} disabled={busy || (mode === 'type' ? !text.trim() : mode === 'upload' ? !image : !cameraReady)}>{busy ? <span className="spinner"/> : <Sparkles size={18}/>} {busy ? 'Working it out…' : mode === 'camera' ? 'Capture & solve' : 'Solve question'}{!busy && <ArrowRight size={18}/>}</button><div className="cost-note"><Leaf size={13}/> Simple patterns are free of AI cost. Other questions use paid AI.</div>
      {error && <p className="error-message" role="alert">{error}</p>}<p className="phase-message" role="status">{phase || 'Ready for your first question.'}</p>
    </section>
    <section className="answer-panel" aria-label="Answer"><div className="answer-heading"><span className="small-label">A LITTLE CLARITY</span><span className="answer-badge">{result ? result.source === 'local' ? <><Zap size={12}/> LOCAL ANSWER</> : <><Sparkles size={12}/> CLAUDE ANSWER</> : <><span className="tiny-dot"/> AWAITING QUESTION</>}</span></div>{result ? <div className="answer-content">{result.parts && result.parts.length > 1 ? <div className="answer-parts">{result.parts.map((part, i) => <div className="answer-part" key={i}><div className="small-label">PART {part.label || i + 1}</div><h2 className={part.answer.length > 45 ? 'long-answer' : ''}>{part.answer}</h2><div className="explanation"><h3>Here’s why</h3><p>{part.explanation || 'Review the answer against the original question.'}</p></div></div>)}<div className="result-meta"><CheckCircle2 size={14}/>{result.rule}{elapsed !== null && <span>· {elapsed < 0.1 ? '< 0.1' : elapsed.toFixed(1)}s</span>}</div></div> : <><div className="small-label">THE ANSWER</div><h2 className={result.answer.length > 45 ? 'long-answer' : ''}>{result.answer}</h2><div className="result-meta"><CheckCircle2 size={14}/>{result.rule}{elapsed !== null && <span>· {elapsed < 0.1 ? '< 0.1' : elapsed.toFixed(1)}s</span>}</div><div className="explanation"><h3>Here’s why</h3><p>{result.explanation || 'Review the answer against the original question.'}</p></div></>}{result.warning && <p className="warning-message">{result.warning}</p>}<div className="answer-actions"><button className="secondary-button" disabled={busy} onClick={copyAnswer}>{copied ? <Check size={15}/> : <Copy size={15}/>}{copied ? 'Copied' : 'Copy answer'}</button>{result.source === 'local' && <button className="text-button" disabled={busy} onClick={() => void run(true)}>Check with Claude <ArrowUpRight size={14}/></button>}</div>{result.source === 'local' && <p className="answer-footnote">A supported pattern, not a guarantee. Checking with Claude uses paid AI.</p>}</div> : <div className="empty-answer"><div className="pattern-art" aria-hidden="true"><span>2</span><span>4</span><span>6</span><span>?</span><i/><i/><i/></div><h2>The next step<br/>is a little clearer.</h2><p>Your answer and the reasoning<br/>will appear here. Let’s find the pattern.</p><div className="empty-line"/><span>NOT JUST THE WHAT. THE WHY.</span></div>}<div className="answer-bottom"><span><ShieldCheck size={14}/> Images stay on your device unless AI is used.</span><span className="mint-dot"/></div></section></div>
  </section>;
}
