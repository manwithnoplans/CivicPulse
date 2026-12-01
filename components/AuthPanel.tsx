'use client';
import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { X } from 'lucide-react';
export default function AuthPanel({ onClose, initialSignup = false }: {
    onClose: () => void;
    initialSignup?: boolean;
}) {
    const [signup, setSignup] = useState(initialSignup);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    async function submit(e: FormEvent) {
        e.preventDefault();
        if (!supabase || busy)
            return;
        setBusy(true);
        try {
            const result = signup
                ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
                : await supabase.auth.signInWithPassword({ email, password });
            if (result.error)
                throw result.error;
            if (result.data.session)
                onClose();
            else
                setMessage('Check your email to confirm your account, then sign in.');
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Authentication failed.');
        }
        finally {
            setBusy(false);
        }
    }
    return <div className="overlay" onClick={onClose}>
        
      <section className="detail panel form-panel" role="dialog" aria-modal="true" aria-label="Account" onClick={e => e.stopPropagation()}>
            
        <button className="icon-button close" aria-label="Close" onClick={onClose}>
          <X />
        </button>
            
        <div className="eyebrow">CIVICPULSE ACCOUNT</div>
            
        <h2>
          {signup ? 'Join your community' : 'Welcome back'}
        </h2>
            
        <form onSubmit={submit}>
                
          <label>Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email"/></label>
                
          <label>Password<input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'}/></label>
                
          {message && <p role="status">
            {message}
          </p>}
                
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          </button>
            
        </form>
            
        <button className="text-button" onClick={() => { setSignup(!signup); setMessage(''); }}>
          {signup ? 'Already registered? Sign in' : 'New here? Create an account'}
        </button>
        
      </section>
    
    </div>;
}
