"use client";

import { WelcomeOrbitFlow } from "@/components/welcome-orbit";

interface WelcomeStepProps {
  onNext: () => void;
}

/** Onboarding gate: dual orbit welcome screens (合拍 AI). */
export function WelcomeStep({ onNext }: WelcomeStepProps) {
  return (
    <div className="hp-fade-in h-full min-h-0">
      <WelcomeOrbitFlow onComplete={onNext} />
    </div>
  );
}
