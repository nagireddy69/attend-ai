import { z } from "zod";

export const markAttendanceSchema = z.object({
  sessionId: z.string(),
  faceDescriptor: z.array(z.number()),
  confidenceScore: z.number(),

  // NEW FIELDS (important)
  rfidId: z.string().optional(),
  networkStrength: z.number().optional(),
  illuminationFactor: z.number().optional(),
  deviceReliability: z.number().optional(),

  verificationFrames: z.number(),
  accessCode: z.string().optional(),
});
export const startSessionSchema = z.object({
  courseId: z.string(),
  date: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  accessCode: z.string().optional(),
});