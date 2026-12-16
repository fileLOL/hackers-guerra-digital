import { useEffect, useMemo, useState } from 'react';
import { Copy, LoaderCircle, LogIn, Radio, RefreshCw, Shield, Swords, Trophy, Users, WifiOff } from 'lucide-react';
import { cards, Card } from './cards';
import { supabase, supabaseConfigured } from './supabase';

type Match = { id: string; join_code: string; host_id: string; guest_id: string | null; status: string; state: any };
const color: Record<string,string> = { PHANTOM:'#bb85ff', NEXUS:'#36e9d1', ONYX:'#ff557d', VIRIDIAN:'#b5ed65' };

export default function OnlineMode() {
  const [userId, setUserId] = useState('');
  const [match, setMatch] = useState<Match | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      let id = session?.user.id;
      if (!id) {
        const { data, error: authError } = await supabase.auth.signInAnonymously();
        if (authError) throw authError;
        id = data.user?.id;
      }
      if (active && id) { setUserId(id); setConnected(true); }
    })().catch(e => { if (active) setError(`No s’ha pogut connectar: ${e.message}`); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase || !match?.id) return;
    const channel = supabase.channel(`match-${match.id}`).on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${match.id}`
    }, payload => setMatch(payload.new as Match)).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [match?.id]);

  const run = async (fn: () => Promise<any>) => {
    setBusy(true); setError('');
    try { const result = await fn(); if (result?.error) throw result.error; return result?.data; }
    catch (e) { setError((e as Error).message); return null; }
    finally { setBusy(false); }
  };
  const refresh = async (id = match?.id) => {
    if (!id || !supabase) return;
    const { data, error: readError } = await supabase.from('matches').select('*').eq('id', id).single();
    if (readError) setError(readError.message); else setMatch(data as Match);
  };
  const create = async () => {
    const data = await run(async () => supabase!.rpc('create_online_match'));
    if (data) setMatch(data as Match);
  };
  const join = async () => {
    const data = await run(async () => supabase!.rpc('join_online_match', { p_code: code.trim().toUpperCase() }));
    if (data) setMatch(data as Match);
  };
  const start = async () => {
    const data = await run(async () => supabase!.rpc('start_online_match', { p_match_id: match!.id }));
    if (data) setMatch(data as Match);
  };
  const play = async (cardId: string) => {
    const data = await run(async () => supabase!.rpc('play_online_card', { p_match_id: match!.id, p_card_id: cardId }));
    if (data) setMatch(data as Match);
  };
  const state = match?.state || {};
  const hand: Card[] = useMemo(() => (state.hands?.[userId] || []).map((id: string) => cards.find(c => c.id === id)).filter(Boolean), [state.hands, userId]);
  const isHost = match?.host_id === userId;
  const opponentId = isHost ? match?.guest_id : match?.host_id;
  const myHp = state.hp?.[userId] ?? 30;
  const foeHp = state.hp?.[opponentId || ''] ?? 30;
  const myTurn = state.active_player === userId;

  if (!supabaseConfigured) return <div className="onlineSetup">
    <div className="onlineIcon"><WifiOff size={30}/></div><small>INFRAESTRUCTURA // SUPABASE</small><h1>FALTA CONNECTAR EL SERVIDOR</h1>
    <p className="lead">El mode online encara no es pot connectar perquè el joc no té un projecte Supabase. Crea’n un de gratuït i afegeix-ne la URL i la clau pública a <code>.env.local</code>.</p>
    <div className="statusBox"><span className="statusDot"/><b>SUPABASE NO CONFIGURAT</b><p>Quan afegeixis les credencials i executis la migració, aquí podràs crear sales i jugar partides en temps real.</p></div>
    <a className="outline" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">OBRIR SUPABASE <Swords size={14}/></a>
    <pre className="envBlock">VITE_SUPABASE_URL=https://el-teu-projecte.supabase.co<br/>VITE_SUPABASE_ANON_KEY=la-teva-clau-publica</pre>
  </div>;

  return <div className="contentPage onlinePage"><div className="onlineIcon"><Radio size={30}/></div><small>INFRAESTRUCTURA // SUPABASE REALTIME</small><h1>DUEL ONLINE</h1>
    {!match ? <><p className="lead">Juga contra una altra persona en una partida per torns. Crea una sala i comparteix-ne el codi, o introdueix el codi que t’han enviat.</p>
      <div className="onlineStatus"><span className="statusDot"/> {connected ? 'CONNECTAT ANÒNIMAMENT' : 'CONNECTANT…'} <span className="userTag">{userId.slice(0, 8)}</span></div>
      <div className="onlineActions"><button disabled={busy || !connected} className="primary" onClick={create}>{busy?<LoaderCircle className="spin" size={16}/>:<Users size={16}/>} CREAR SALA</button><div className="joinRow"><input aria-label="Codi de sala" maxLength={6} placeholder="CODI DE SALA" value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/><button disabled={busy || !connected || code.trim().length<6} className="outline" onClick={join}>{busy?<LoaderCircle className="spin" size={16}/>:<LogIn size={16}/>} UNIR-ME</button></div></div>
      {error&&<div className="onlineError">{error}</div>}
      <div className="onlineHint"><Shield size={16}/> S’utilitza inici de sessió anònim de Supabase. No cal registrar un compte.</div>
    </> : <>
      <div className="roomHeader"><div><small>SALA PRIVADA</small><strong>{match.join_code}</strong></div><button className="outline" onClick={()=>{void navigator.clipboard?.writeText(match.join_code);setCopied(true);setTimeout(()=>setCopied(false),1500)}}><Copy size={14}/>{copied?'COPIAT':'COPIAR CODI'}</button><button className="outline iconOnly" aria-label="Actualitzar sala" onClick={()=>void refresh()}><RefreshCw size={14}/></button><button className="outline" onClick={()=>setMatch(null)}>SORTIR</button></div>
      {match.status==='waiting' ? <div className="statusBox"><span className="statusDot"/><b>ESPERANT OPONENT</b><p>Envia el codi de sala a l’altra persona. Aquesta pantalla s’actualitzarà quan s’uneixi.</p></div> : state.phase==='ready' ? <div className="statusBox"><span className="statusDot"/><b>OPONENT CONNECTAT</b><p>La sala està llesta. L’amfitrió pot iniciar el duel.</p>{isHost&&<button className="primary" onClick={start}>INICIAR PARTIDA <Swords size={15}/></button>}</div> : <>
        <div className="onlineArena"><div><small>EL TEU NUCLI</small><b>{myHp} HP</b><div className="health"><i style={{width:`${Math.max(0,myHp/30*100)}%`}}/></div></div><span className="vs">TORN {state.turn} · {myTurn?'EL TEU TORN':'TORN DE L’OPONENT'}</span><div><small>NUCLI RIVAL</small><b>{foeHp} HP</b><div className="health"><i className="enemyHealth" style={{width:`${Math.max(0,foeHp/30*100)}%`}}/></div></div></div>
        {state.phase==='finished' ? <div className="statusBox"><Trophy size={18}/><b>{state.winner===userId?'VICTÒRIA':'PARTIDA FINALITZADA'}</b><p>El nucli rival ha quedat fora de combat.</p></div> : <><p className="onlineTurn">{myTurn?'Juga una carta de la mà per atacar.':'Esperant que l’oponent jugui una carta…'}</p><div className="hand onlineHand">{hand.map(c=><button key={c.id} disabled={!myTurn||busy} className={`card mini ${!myTurn?'locked':''}`} style={{'--faction':color[c.faction]} as React.CSSProperties} onClick={()=>play(c.id)}><div className="cardTop"><span>{c.faction}</span><b>{c.cost}<Swords size={12}/></b></div><div className="art"><span className="artGlyph">{c.kind==='OPERATIVE'?'⌁':c.kind==='PROGRAM'?'⌬':'◈'}</span><small>{c.kind}</small></div><h3>{c.name}</h3><div className="rule"/><p>{c.description}</p><div className="cardBottom"><span>JUGAR CARTA</span><b>{c.attack||2}⚔</b></div></button>)}</div><div className="battleLog">{(state.log||[]).slice(-4).reverse().map((entry:string,i:number)=><span key={i}>{entry}</span>)}</div></>}
      </>}
      {error&&<div className="onlineError">{error}</div>}
    </>}
  </div>;
}
