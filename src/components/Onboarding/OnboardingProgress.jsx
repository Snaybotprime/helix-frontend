const STEPS = [
  { key: 'type', label: 'Vault Type' },
  { key: 'config', label: 'Configuration' },
  { key: 'review', label: 'Review' },
  { key: 'deploy', label: 'Deploying' },
];

export default function OnboardingProgress({ currentStep }) {
  const currentIndex = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <div className="flex items-center gap-3">
      {STEPS.map((step, i) => {
        const isActive = i === currentIndex;
        const isComplete = i < currentIndex;

        return (
          <div key={step.key} className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                isActive
                  ? 'bg-accent scale-125'
                  : isComplete
                    ? 'bg-accent opacity-40'
                    : 'bg-border'
              }`}
            />
            {isActive && (
              <span className="text-xs font-mono text-secondary">
                {step.label}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

