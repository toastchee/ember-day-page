import { useState } from 'react';
import { cloudAuth, signIn, signUp, confirmSignUp } from '../auth';
import { setUser } from '../api';

const fieldBox = {
  display: 'flex', alignItems: 'center', gap: 10, background: '#fffdf8',
  border: '1px solid #e8ddc9', borderRadius: 14, padding: '13px 16px',
};
const fieldInput = { flex: 1, border: 'none', background: 'transparent', font: "400 15px Karla,sans-serif", color: '#2e2620' };
const primaryBtn = { border: 'none', background: '#2e2620', color: '#f6efe1', font: "700 14px Karla,sans-serif", padding: '14px 0', borderRadius: 14 };
const errStyle = { font: "600 12px Karla,sans-serif", color: '#b4573e' };

// Minimal sign-in — shown only when there's no active session. On success it
// hands control back to the app, which drops straight into the to-do list.
export default function SignIn({ onAuthed }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [phase, setPhase] = useState('form'); // 'form' | 'code'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const addr = email.trim().toLowerCase();
    if (!cloudAuth) {
      if (addr) setUser(addr); // local dev: namespace the dev-API user
      return onAuthed();
    }
    if (!addr || !password) return setError('Email and password, please.');
    setBusy(true);
    setError('');
    try {
      await signIn(addr, password);
      onAuthed();
    } catch (err) {
      if (err.code === 'UserNotFoundException' || err.code === 'NotAuthorizedException') {
        // Unknown email → create the account (a wrong password on an existing
        // account also lands here; signUp then surfaces a clear message).
        try {
          await signUp(addr, password);
          setPhase('code'); // Cognito emailed a verification code
        } catch (err2) {
          setError(
            err2.code === 'UsernameExistsException'
              ? 'That email is taken — check your password and try again.'
              : err2.message || 'Could not create the account.'
          );
        }
      } else {
        setError(err.message || 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError('');
    try {
      await confirmSignUp(email.trim().toLowerCase(), code.trim());
      await signIn(email.trim().toLowerCase(), password);
      onAuthed();
    } catch (err) {
      setError(err.message || 'That code didn’t match.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 30px', gap: 10 }}>
      <div style={{ font: "500 34px/1.1 Newsreader,serif", textAlign: 'center', marginBottom: 2 }}>Ember</div>
      <div style={{ font: "400 14px/1.55 Karla,sans-serif", color: '#8a7a6a', textAlign: 'center', marginBottom: 14 }}>
        {phase === 'code' ? `We emailed a code to ${email.trim()}.` : 'Sign in to see your list.'}
      </div>

      {phase === 'form' ? (
        <>
          <div style={fieldBox}>
            <input
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              onKeyDown={(e) => e.key === 'Enter' && !cloudAuth && submit()}
              style={fieldInput}
            />
          </div>
          {cloudAuth && (
            <div style={fieldBox}>
              <input
                type="password"
                placeholder="password (10+ characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                style={fieldInput}
              />
            </div>
          )}
          {error && <div style={errStyle}>{error}</div>}
          <button onClick={submit} disabled={busy} style={{ ...primaryBtn, opacity: busy ? 0.6 : 1 }}>
            {busy ? 'One moment…' : 'Continue'}
          </button>
          {cloudAuth && (
            <div style={{ font: "400 11px/1.5 Karla,sans-serif", color: '#a4906f', textAlign: 'center', marginTop: 2 }}>
              New here? Entering an email sets up your account.
            </div>
          )}
        </>
      ) : (
        <>
          <div style={fieldBox}>
            <input
              placeholder="verification code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && verify()}
              inputMode="numeric"
              style={{ ...fieldInput, letterSpacing: '.2em' }}
            />
          </div>
          {error && <div style={errStyle}>{error}</div>}
          <button onClick={verify} disabled={busy} style={{ ...primaryBtn, opacity: busy ? 0.6 : 1 }}>
            {busy ? 'One moment…' : 'Verify'}
          </button>
          <button
            onClick={() => { setPhase('form'); setError(''); }}
            style={{ border: 'none', background: 'transparent', color: '#b4573e', font: "600 12px Karla,sans-serif", textDecoration: 'underline' }}
          >
            Use a different email
          </button>
        </>
      )}
    </div>
  );
}
