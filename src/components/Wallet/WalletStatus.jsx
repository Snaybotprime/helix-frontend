function getDisplayName(party) {
  if (!party) return '';
  const name = party.displayName || party.identifier || '';
  return name.length > 12 ? `${name.slice(0, 6)}...${name.slice(-4)}` : name;
}

export default function WalletStatus({ user, onDisconnect, onOpenModal }) {
  const displayName = getDisplayName(user);
  const isConnected = !!user;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onOpenModal}
        className="btn btn-ghost btn-sm gap-2"
      >
        <span className="relative flex h-2 w-2">
          <span
            className={`absolute inset-0 rounded-full ${
              isConnected ? 'bg-success live-dot' : 'bg-muted'
            }`}
          />
        </span>
        <span className="font-mono text-[11px] text-foreground">
          {displayName || 'Connect'}
        </span>
      </button>
      {isConnected && (
        <button
          type="button"
          onClick={onDisconnect}
          className="btn btn-ghost btn-sm text-muted hover:text-danger text-[11px]"
        >
          Disconnect
        </button>
      )}
    </div>
  );
}
