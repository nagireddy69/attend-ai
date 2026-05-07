import crypto from "crypto";

export type FusionInput = {
  faceScore: number;
  rfidScore: number;
  networkStrength?: number;
  illuminationFactor?: number;
  deviceReliability?: number;
};

export function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function calculateAdaptiveFusion({
  faceScore,
  rfidScore,
  networkStrength = 70,
  illuminationFactor = 70,
  deviceReliability = 85,
}: FusionInput) {
  const illumination = clamp(illuminationFactor) / 100;
  const network = clamp(networkStrength) / 100;
  const reliability = clamp(deviceReliability) / 100;

  // CAHL-Sync prototype: face depends more on illumination; RFID depends more on device/network reliability.
  const rawFaceWeight = 0.35 + 0.45 * illumination + 0.20 * reliability;
  const rawRfidWeight = 0.35 + 0.35 * reliability + 0.30 * network;
  const totalWeight = rawFaceWeight + rawRfidWeight;

  const faceWeight = rawFaceWeight / totalWeight;
  const rfidWeight = rawRfidWeight / totalWeight;
  const finalScore = clamp(faceScore * faceWeight + rfidScore * rfidWeight);

  return {
    faceWeight: Number(faceWeight.toFixed(2)),
    rfidWeight: Number(rfidWeight.toFixed(2)),
    finalScore,
  };
}

export function calculateTrustIndex({
  networkStrength = 70,
  deviceReliability = 85,
  verificationFrames = 3,
  conflictPenalty = 0,
}: {
  networkStrength?: number;
  deviceReliability?: number;
  verificationFrames?: number;
  conflictPenalty?: number;
}) {
  const trust =
    0.35 * (clamp(networkStrength) / 100) +
    0.45 * (clamp(deviceReliability) / 100) +
    0.20 * (Math.min(verificationFrames, 5) / 5) -
    conflictPenalty;

  return Number(Math.max(0, Math.min(1, trust)).toFixed(2));
}

export function createLedgerHash(record: Record<string, unknown>, previousHash: string) {
  return crypto
    .createHash("sha256")
    .update(previousHash + JSON.stringify(record))
    .digest("hex");
}
