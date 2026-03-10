import { useEffect, useMemo, useState } from "react";

const ROLE_OPTIONS = [
  {
    value: "borrower",
    label: "Borrower",
    description: "Collateralize CC to borrow USDC",
    indicator: "B",
    indicatorClass: "text-accent",
  },
  {
    value: "lender",
    label: "Lender",
    description: "Deploy USDC to earn yield",
    indicator: "L",
    indicatorClass: "text-warning",
  },
  {
    value: "protocol",
    label: "Protocol",
    description: "Full access - both sides + risk monitoring",
    indicator: "P",
    indicatorClass: "text-success",
  },
];

const ROLE_VALUES = ROLE_OPTIONS.map((option) => option.value);

function normalizeRole(role) {
  if (typeof role !== "string") return null;
  const normalized = role.trim().toLowerCase();
  return ROLE_VALUES.includes(normalized) ? normalized : null;
}

export default function RoleSelectionScreen({ currentRole = null, onRoleConfirmed }) {
  const normalizedCurrentRole = useMemo(
    () => normalizeRole(currentRole),
    [currentRole]
  );
  const [selectedRole, setSelectedRole] = useState(normalizedCurrentRole);

  useEffect(() => {
    setSelectedRole(normalizedCurrentRole);
  }, [normalizedCurrentRole]);

  const moveSelection = (direction) => {
    const currentIndex = ROLE_VALUES.indexOf(selectedRole);
    if (currentIndex === -1) {
      setSelectedRole(direction > 0 ? ROLE_VALUES[0] : ROLE_VALUES[ROLE_VALUES.length - 1]);
      return;
    }

    const nextIndex = (currentIndex + direction + ROLE_VALUES.length) % ROLE_VALUES.length;
    setSelectedRole(ROLE_VALUES[nextIndex]);
  };

  const handleConfirm = () => {
    if (!selectedRole) return;
    onRoleConfirmed?.(selectedRole);
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      moveSelection(-1);
      return;
    }

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      moveSelection(1);
      return;
    }

    if (event.key === "Enter") {
      const roleCard = event.target?.closest?.("[data-role-card='true']");
      if (roleCard || !selectedRole) return;

      event.preventDefault();
      handleConfirm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-canvas text-foreground flex items-center justify-center px-6 py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-selection-title"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-6xl border border-border bg-panel px-6 py-8 md:px-10 md:py-10">
        <header>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-secondary">
            Session Profile
          </p>
          <h1 id="role-selection-title" className="mt-2 font-mono text-2xl md:text-3xl text-accent">
            Welcome to your Terminal
          </h1>
          <p className="mt-3 text-sm text-secondary font-sans">
            Select your operating role to configure dashboard views.
          </p>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-3">
          {ROLE_OPTIONS.map((option) => {
            const isSelected = selectedRole === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-role-card="true"
                onClick={() => setSelectedRole(option.value)}
                aria-pressed={isSelected}
                className={[
                  "border px-4 py-5 text-left transition-colors",
                  "focus:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  isSelected
                    ? "border-accent bg-panel"
                    : "border-border bg-panel-hover hover:border-accent",
                ].join(" ")}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={[
                      "inline-flex h-6 w-6 items-center justify-center",
                      "border border-border font-mono text-xs",
                      option.indicatorClass,
                    ].join(" ")}
                    aria-hidden="true"
                  >
                    {option.indicator}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                    {option.value}
                  </span>
                </div>
                <h2 className="mt-4 font-mono text-base text-foreground">{option.label}</h2>
                <p className="mt-2 font-sans text-sm text-secondary">{option.description}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-8 border-t border-border pt-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="font-mono text-xs text-muted">
            Arrow keys navigate roles. Press Enter to confirm.
          </p>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedRole}
            className={[
              "px-5 py-2 bg-accent text-canvas font-mono text-sm transition-opacity",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-accent",
              "disabled:cursor-not-allowed disabled:opacity-50 hover:opacity-90",
            ].join(" ")}
          >
            Enter Terminal
          </button>
        </div>
      </div>
    </div>
  );
}
