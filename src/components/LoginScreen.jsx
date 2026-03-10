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
    <div className="w-full max-w-md border border-border bg-panel rounded-sm p-6">
      <header className="mb-6 text-center">
        <h1 className="font-mono text-accent text-2xl tracking-[0.2em]">HELIX</h1>
        <p className="mt-2 text-xs text-secondary font-sans">
          Canton Network Custody Infrastructure
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="helix-username" className="block text-xs text-secondary font-mono mb-2">
            USERNAME
          </label>
          <input
            id="helix-username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={loading}
            required
            className="w-full bg-canvas border border-border text-foreground font-mono text-sm px-3 py-2.5 focus:border-accent/60 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="helix-password" className="block text-xs text-secondary font-mono mb-2">
            PASSWORD
          </label>
          <input
            id="helix-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={loading}
            required
            className="w-full bg-canvas border border-border text-foreground font-mono text-sm px-3 py-2.5 focus:border-accent/60 focus:outline-none disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full border border-accent/60 bg-accent/10 text-accent font-mono text-sm py-2.5 hover:bg-accent/15 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? 'AUTHENTICATING...' : 'LOGIN'}
        </button>

        {error ? (
          <p className="text-danger text-sm font-sans" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
