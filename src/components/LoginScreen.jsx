import { useState } from 'react';
import { loginWithCredentials } from '../services/damlApiV2';

export default function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedUsername = username.trim();
    setError('');
    setLoading(true);
    try {
      const result = await loginWithCredentials(trimmedUsername, password);
      if (!result || !result.token || !result.party) {
        throw new Error('Login response missing token or party.');
      }
      onLogin?.({ token: result.token, party: result.party, username: trimmedUsername });
    } catch (err) {
      setError(err?.message || 'Login failed. Check credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm glass p-8 fade-in ambient-glow">
      {/* Brand */}
      <header className="mb-8 text-center">
        <div className="flex items-center justify-center gap-2.5 mb-3">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
            <rect x="1" y="1" width="13" height="13" rx="3" fill="#7c5cfc" />
            <rect x="18" y="1" width="13" height="13" rx="3" fill="#c24af9" />
            <rect x="1" y="18" width="13" height="13" rx="3" fill="#c24af9" opacity="0.7" />
            <rect x="18" y="18" width="13" height="13" rx="3" fill="#7c5cfc" opacity="0.5" />
          </svg>
          <h1 className="font-mono text-foreground text-xl font-bold tracking-[2px] uppercase">
            Helix
          </h1>
        </div>
        <p className="text-shimmer text-[11px] font-sans font-medium tracking-wide">
          The Cross-Chain Liquidity Coordination Layer
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="helix-username" className="label-mono block mb-2">
            Username
          </label>
          <input
            id="helix-username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
            required
            className="w-full bg-elevated border border-border rounded-[10px] text-foreground font-mono text-[13px] px-4 py-2.5 focus:border-accent/40 focus:outline-none focus:ring-1 focus:ring-accent/20 disabled:opacity-50 transition-all placeholder:text-muted"
            placeholder="Enter username"
          />
        </div>

        <div>
          <label htmlFor="helix-password" className="label-mono block mb-2">
            Password
          </label>
          <input
            id="helix-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            required
            className="w-full bg-elevated border border-border rounded-[10px] text-foreground font-mono text-[13px] px-4 py-2.5 focus:border-accent/40 focus:outline-none focus:ring-1 focus:ring-accent/20 disabled:opacity-50 transition-all placeholder:text-muted"
            placeholder="Enter password"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn btn-gradient btn-lg w-full mt-2"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Authenticating...
            </span>
          ) : (
            'Connect'
          )}
        </button>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-[10px] bg-danger/[0.06] border border-danger/20">
            <span className="text-danger text-[11px] font-sans">{error}</span>
          </div>
        )}
      </form>

      <p className="text-center text-muted text-[10px] font-mono mt-6 tracking-wide">
        CANTON NETWORK · SECURED
      </p>
    </div>
  );
}
