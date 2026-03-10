function getDisplayName(party) {
  if (!party) return '';
  return party.displayName || party.identifier || '';
}

export default function WalletStatus({ user, onDisconnect, onOpenModal }) {
  const displayName = getDisplayName(user);
  const isConnected = !!user;

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onOpenModal}
        className="flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${isConnected ? 'bg-success' : 'bg-muted'}`}
        />
        <span className="text-muted text-xs font-sans">Canton</span>
        <span className="font-mono text-sm text-foreground">{displayName || '—'}</span>
        <span className="text-secondary text-xs">▼</span>
      </button>
      <button
        onClick={onDisconnect}
        className="px-4 py-2 border border-border rounded text-sm font-sans font-medium hover:border-danger hover:text-danger transition-colors"
      >
        Logout
      </button>
    </div>
  );
}
