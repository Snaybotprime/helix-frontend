import { useState, useCallback, useEffect } from 'react';
import OnboardingProgress from './OnboardingProgress';
import VaultTypeStep from './steps/VaultTypeStep';
import ConfigurationStep from './steps/ConfigurationStep';
import ReviewStep from './steps/ReviewStep';
import DeployingStep from './steps/DeployingStep';

const STEP_ORDER = ['type', 'config', 'review', 'deploy'];

export default function OnboardingFlow({ onComplete, onLogout, userParty = '' }) {
  const [currentStep, setCurrentStep] = useState('type');
  const [vaultType, setVaultType] = useState(null);
  const [config, setConfig] = useState({});
  const [transitioning, setTransitioning] = useState(false);

  const goToStep = useCallback((step) => {
    setTransitioning(true);
    setTimeout(() => {
      setCurrentStep(step);
      setTransitioning(false);
    }, 200);
  }, []);

  const handleTypeSelect = useCallback((type) => {
    setVaultType(type);
    setConfig(
      type === 'compliance'
        ? { svPartyId: userParty || '', lockTier: 0, lockPercentage: 0, lockAmount: '' }
        : { asset: '', depositAmount: '' },
    );
  }, [userParty]);

  const handleNext = useCallback(() => {
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex < STEP_ORDER.length - 1) {
      goToStep(STEP_ORDER[currentIndex + 1]);
    }
  }, [currentStep, goToStep]);

  const handleBack = useCallback(() => {
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex > 0) {
      goToStep(STEP_ORDER[currentIndex - 1]);
    }
  }, [currentStep, goToStep]);

  const handleDeploy = useCallback(() => {
    goToStep('deploy');
  }, [goToStep]);

  const handleTransitionToDashboard = useCallback(() => {
    onComplete({ vaultType, config });
  }, [onComplete, vaultType, config]);

  const canAdvance = (() => {
    switch (currentStep) {
      case 'type':
        return vaultType != null;
      case 'config':
        if (vaultType === 'compliance') {
          return (
            config.svPartyId?.trim().length > 0 &&
            config.lockTier > 0 &&
            parseFloat(config.lockAmount) > 0
          );
        }
        return config.asset?.length > 0 && parseFloat(config.depositAmount) > 0;
      default:
        return false;
    }
  })();

  const showNavButtons = currentStep !== 'deploy';
  const showBackButton = currentStep !== 'type' && currentStep !== 'deploy';

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (currentStep === 'deploy') return;
      if (e.key === 'Enter') {
        if (currentStep === 'review') handleDeploy();
        else if (canAdvance) handleNext();
      }
      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (currentStep === 'type' || currentStep === 'deploy') return;
        if (e.key === 'Backspace' && ['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
        handleBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, canAdvance, handleNext, handleBack, handleDeploy]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <div className="px-8 pt-8 pb-4 flex justify-between items-center">
        <span className="text-lg font-semibold text-accent font-sans tracking-tight">Helix</span>
        <div className="flex items-center gap-4">
          <OnboardingProgress currentStep={currentStep} />
          <button
            type="button"
            onClick={() => onLogout?.()}
            className="px-3 py-1.5 rounded text-sm font-sans font-medium border border-border hover:border-danger hover:text-danger transition-colors"
          >
            Back to Login
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-8">
        <div
          className={`transition-opacity duration-200 ${
            transitioning ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {currentStep === 'type' && (
            <VaultTypeStep selectedType={vaultType} onSelect={handleTypeSelect} />
          )}
          {currentStep === 'config' && vaultType && (
            <ConfigurationStep vaultType={vaultType} config={config} onChange={setConfig} userParty={userParty} />
          )}
          {currentStep === 'review' && vaultType && (
            <ReviewStep vaultType={vaultType} config={config} onDeploy={handleDeploy} />
          )}
          {currentStep === 'deploy' && (
            <DeployingStep
              vaultType={vaultType}
              onTransitionToDashboard={handleTransitionToDashboard}
            />
          )}
        </div>
      </div>

      {showNavButtons && (
        <div className="px-8 pb-8 pt-4 flex justify-between items-center max-w-3xl mx-auto w-full">
          <div>
            {showBackButton && (
              <button
                type="button"
                onClick={handleBack}
                className="text-secondary hover:text-foreground text-sm font-sans transition-colors"
              >
                ← Back
              </button>
            )}
          </div>
          <div>
            {currentStep !== 'review' && (
              <button
                type="button"
                onClick={handleNext}
                disabled={!canAdvance}
                className={`px-8 py-3 rounded-lg font-mono font-medium text-sm transition-all duration-300 ${
                  canAdvance
                    ? 'bg-accent text-canvas hover:opacity-90'
                    : 'bg-border text-muted cursor-not-allowed'
                }`}
              >
                Continue →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

