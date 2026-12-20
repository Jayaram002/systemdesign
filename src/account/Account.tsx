'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {Session} from '@supabase/supabase-js';
import {getBrowserDb,type AdminTotals} from './client';
import AccessPanel from './AccessPanel';
import {billingEnabled} from './billing';
import styles from './account.module.css';

type Props = { progress?: object; onRestore?: (data: Record<string, unknown>) => void; onAccessChange?:()=>void };

export default function Account({ progress, onRestore, onAccessChange }: Props = {}) {
  const supabase = useMemo(getBrowserDb, []);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [busy, setBusy] = useState(false);
  const [signUp, setSignUp] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const [remoteTime, setRemoteTime] = useState('');
  const [adminOverview, setAdminOverview] = useState<AdminTotals | null>(null);
  const [adminAllowedFor, setAdminAllowedFor] = useState<string | null>(null);
  const accountId = session?.user.id;
  const isAdmin = Boolean(accountId && adminAllowedFor === accountId);

  useEffect(() => {
    let live = true;
    setAdminOverview(null);
    setAdminAllowedFor(null);
    if (!supabase || !accountId) return;
    void supabase.rpc('systemdesign_is_admin', {}).then(({data,error}) => {
      if (live && !error && data === true) setAdminAllowedFor(accountId);
    });
    return () => {live = false;};
  }, [supabase, accountId]);

  async function adminRefresh() {
    if (!supabase || !isAdmin || busy) return;
    setMessage(''); setBusy(true);
    try {
      const {data,error} = await supabase.rpc('systemdesign_admin_overview', {});
      if (error || !data?.[0]) throw error ?? new Error('No overview');
      setAdminOverview(data[0]);
    } catch {
      setAdminOverview(null);
      setMessage('Could not load the admin overview.');
    } finally {setBusy(false);}
  }

  useEffect(() => {
    if (!supabase) return;
    let live = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!live) return;
      setSession(next); setLoading(false);
      if (!next) { setPending(null); setRemoteTime(''); }
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!live) return;
      if (error) setMessage('We could not open your session. Try signing in again.');
      setSession(data.session); setLoading(false);
    }).catch(() => { if (live) { setMessage('Cloud sign-in is unavailable. You can continue as a guest.'); setLoading(false); } });
    return () => { live = false; subscription.unsubscribe(); };
  }, [supabase]);

  async function authenticate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || busy) return;
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    setBusy(true); setMessage('');
    try {
      if (signUp) {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setMessage(data.session ? 'Account created.' : 'Check your email for a verification link, then sign in.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setMessage('Signed in. Your local progress is unchanged.');
      }
    } catch { setMessage(signUp ? 'Could not create an account. Try again or sign in with an existing account.' : 'Could not sign in. Check your email and password or try again.'); }
    finally { setBusy(false); }
  }

  async function signOut() {
    if (!supabase || busy) return;
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setMessage('Signed out. Progress on this device remains available.');
    } catch { setMessage('Sign-out failed. Try again.'); }
    finally { setBusy(false); }
  }

  async function upload() {
    if (!supabase || !session || !progress || busy) return;
    setBusy(true); setMessage(''); setPending(null);
    try {
      if (new TextEncoder().encode(JSON.stringify(progress)).length > 131072) {
        setMessage('Progress is too large to back up. Shorten long notes or export them separately.'); return;
      }
      const { error } = await supabase.from('learning_progress').upsert({
        user_id: session.user.id, state: progress as Record<string,unknown>, updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
      if (error) throw error;
      setMessage('Progress backed up. This replaces your previous cloud copy.');
    } catch { setMessage('Could not back up progress. Local progress is unchanged.'); }
    finally { setBusy(false); }
  }

  async function download() {
    if (!supabase || !session || busy) return;
    setBusy(true); setMessage(''); setPending(null);
    try {
      const { data, error } = await supabase.from('learning_progress').select('state,updated_at').eq('user_id', session.user.id).maybeSingle();
      if (error) throw error;
      if (!data || !data.state || typeof data.state !== 'object' || Array.isArray(data.state)) { setMessage('No cloud backup found.'); return; }
      setPending(data.state as Record<string, unknown>);
      setRemoteTime(new Date(data.updated_at).toLocaleString());
      setMessage('Cloud backup found. Review its date before replacing local progress.');
    } catch { setMessage('Could not load your backup. Local progress is unchanged.'); }
    finally { setBusy(false); }
  }

  return (
    <section className={styles.panel} aria-labelledby="account-title">
      <h2 id="account-title">Learning account</h2>
      <p>Lessons and progress work without an account. Cloud backup is optional and never runs automatically.</p>
      {!supabase && <div className={styles.notice}><strong>Guest mode</strong><p>Cloud accounts are disabled on this installation. Your progress is stored in this browser.</p></div>}
      {loading && <p role="status">Checking your account…</p>}
      {supabase && !loading && !session && <form className={styles.form} onSubmit={authenticate}>
        <h3>{signUp ? 'Create an account' : 'Sign in'}</h3>
        <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} required disabled={busy} /></label>
        <label>Password<input type="password" name="password" autoComplete={signUp ? 'new-password' : 'current-password'} minLength={signUp ? 8 : undefined} maxLength={128} required disabled={busy} /></label>
        <div className={styles.actions}>
          <button type="submit" disabled={busy}>{busy ? 'Working…' : signUp ? 'Create account' : 'Sign in'}</button>
          <button type="button" disabled={busy} onClick={() => { setSignUp(!signUp); setMessage(''); }}>{signUp ? 'Back to sign in' : 'Sign up with email'}</button>
        </div>
      </form>}
      {supabase && !loading && session && <div className={styles.notice}>
        <strong>Signed in as {session.user.email ?? 'learner'}{isAdmin?' · Administrator':''}</strong>
        {isAdmin && <section className={styles.confirm} aria-label="Administrator overview">
          <h3>Administrator overview</h3>
          {adminOverview && <p>Verified accounts: {adminOverview.registered_users}. Cloud progress backups: {adminOverview.learning_backups}.</p>}
          <button type="button" disabled={busy} onClick={adminRefresh}>Load account totals</button>
        </section>}
        <p>Back up to replace the saved cloud copy. Load a backup to review its date before restoring it on this device.</p>
        <div className={styles.actions}>
          <button type="button" disabled={!progress || busy} onClick={upload}>Back up progress</button>
          <button type="button" disabled={!onRestore || busy} onClick={download}>Load cloud backup</button>
          <button type="button" disabled={busy} onClick={signOut}>Sign out</button>
        </div>
        {pending && onRestore && <div className={styles.confirm}>
          <p>Backup saved {remoteTime}. Restoring replaces your local progress.</p>
          <div className={styles.actions}>
            <button type="button" onClick={() => {
              try { onRestore(pending); setPending(null); setMessage('Cloud progress restored.'); }
              catch { setMessage('This backup is incompatible with the app. Local progress was not replaced.'); }
            }}>Replace local progress</button>
            <button type="button" onClick={() => { setPending(null); setMessage('Restore cancelled.'); }}>Cancel</button>
          </div>
        </div>}
      </div>}
      {billingEnabled && supabase && session && !loading && <AccessPanel key={session.user.id} client={supabase} isAdmin={isAdmin} onAccessChange={onAccessChange}/>}
      {message && <p className={styles.feedback} role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
