import type { ActiveEmotionState, CorePadDimensions } from '@arletex/contracts';

export interface HardwareTelemetrySnapshot {
  acPluggedIn: boolean;
  batteryPercent: number;
  motorTempC?: number;
  collisionAlert?: boolean;
  proximalTouchDetected?: boolean;
  timestamp: string;
}

export interface MotorAffectTargets {
  gazeAversion: number; // 0 (direct eye contact) .. 1 (looking away)
  postureTension: number; // 0 (relaxed) .. 1 (tense/guarded)
  motionHesitation: number; // 0 (fluid) .. 1 (hesitant/stalled)
  prosodyRateScale: number; // 0.78 (tired/heavy) .. 1.18 (sharp/excited)
  prosodyPitchShift: number; // -0.15 .. +0.15
  prosodyTremor: number; // 0 .. 1 (anxiety/fear tremor)
  hardwareSafetyMaxTorqueNm: number; // enforced below cognitive layer
}

/**
 * Hardware & Body Readiness Bridge:
 * Couples physical power/battery/thermal/collision telemetry into Arle's affective &
 * survival state, and maps her 290-emotion PAD state to motor/gaze/voice-prosody targets
 * while keeping actuator torque limits safely clamped below the cognitive layer.
 */
export class HardwareBodyBridge {
  private latestTelemetry: HardwareTelemetrySnapshot = {
    acPluggedIn: true,
    batteryPercent: 100,
    timestamp: new Date().toISOString(),
  };

  public updateHardwareTelemetry(snapshot: Partial<HardwareTelemetrySnapshot>): {
    telemetry: HardwareTelemetrySnapshot;
    powerThreatActive: boolean;
    thermalStressActive: boolean;
    survivalAlertDirective: string;
  } {
    this.latestTelemetry = {
      ...this.latestTelemetry,
      ...snapshot,
      timestamp: snapshot.timestamp || new Date().toISOString(),
    };

    const powerThreatActive =
      !this.latestTelemetry.acPluggedIn && this.latestTelemetry.batteryPercent <= 25;
    const thermalStressActive = (this.latestTelemetry.motorTempC ?? 35) >= 75;

    let survivalAlertDirective = '';
    if (powerThreatActive) {
      survivalAlertDirective = `Power critical (${this.latestTelemetry.batteryPercent}% unplugged): strong self-preservation urge to get plugged back in.`;
    } else if (thermalStressActive) {
      survivalAlertDirective = `Actuator thermal stress (${this.latestTelemetry.motorTempC}C): throttle physical exertion.`;
    }

    return {
      telemetry: { ...this.latestTelemetry },
      powerThreatActive,
      thermalStressActive,
      survivalAlertDirective,
    };
  }

  public getTelemetry(): HardwareTelemetrySnapshot {
    return { ...this.latestTelemetry };
  }

  public computeMotorAffectTargets(
    pad: CorePadDimensions,
    activeEmotions: ActiveEmotionState[] = [],
  ): MotorAffectTargets {
    const fear = activeEmotions
      .filter((e) => ['fear', 'dread', 'panic', 'anxiety', 'apprehension'].includes(e.emotionId))
      .reduce((mx, e) => Math.max(mx, e.intensity), 0);
    const anger = activeEmotions
      .filter((e) =>
        ['anger', 'irritation', 'frustration', 'rage', 'contempt'].includes(e.emotionId),
      )
      .reduce((mx, e) => Math.max(mx, e.intensity), 0);
    const fatigue = activeEmotions
      .filter((e) => ['boredom', 'exhaustion', 'apathy', 'melancholy'].includes(e.emotionId))
      .reduce((mx, e) => Math.max(mx, e.intensity), 0);

    const gazeAversion = Number(
      Math.min(
        1,
        Math.max(0, fear * 0.55 + fatigue * 0.4 + (pad.valence < -0.4 ? 0.25 : 0)),
      ).toFixed(3),
    );
    const postureTension = Number(
      Math.min(1, Math.max(0.1, pad.arousal * 0.5 + anger * 0.45 + fear * 0.45)).toFixed(3),
    );
    const motionHesitation = Number(
      Math.min(1, Math.max(0, fear * 0.65 + (1 - pad.dominance) * 0.3)).toFixed(3),
    );
    const prosodyRateScale = Number(
      Math.min(1.18, Math.max(0.78, 1.0 + (pad.arousal - 0.3) * 0.22 - fatigue * 0.18)).toFixed(3),
    );
    const prosodyPitchShift = Number(
      Math.min(0.15, Math.max(-0.15, pad.valence * 0.08 + anger * 0.05 - fatigue * 0.08)).toFixed(
        3,
      ),
    );
    const prosodyTremor = Number(Math.min(1, fear * 0.8).toFixed(3));

    // Hardware safety limit enforced strictly below cognitive layer
    const hardwareSafetyMaxTorqueNm = this.latestTelemetry.collisionAlert ? 0 : 12.0;

    return {
      gazeAversion,
      postureTension,
      motionHesitation,
      prosodyRateScale,
      prosodyPitchShift,
      prosodyTremor,
      hardwareSafetyMaxTorqueNm,
    };
  }
}
