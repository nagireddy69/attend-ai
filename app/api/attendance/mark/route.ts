import { NextResponse } from "next/server";
import { getCurrentUser, getSessionUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  AttendanceSession,
  AttendanceRecord,
  Student,
  User,
  Enrollment,
} from "@/lib/db/schema";
import { markAttendanceSchema } from "@/lib/validations/attendance";
import { pusherServer } from "@/lib/pusher/server";
import { CHANNELS, EVENTS } from "@/lib/pusher/channels";
import { calculateAdaptiveFusion, calculateTrustIndex, createLedgerHash } from "@/lib/cahl-sync";

function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await getDb();

    const user = await User.findById(userId);

    if (!user || user.role !== "student") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = markAttendanceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      sessionId,
      faceDescriptor,
      confidenceScore,
      verificationFrames,
      accessCode,
      rfidId,
      networkStrength = 70,
      illuminationFactor = 70,
      deviceReliability = 85,
    } = parsed.data;

    // Verify session is active and check access code
    const session = await AttendanceSession.findOne({
      _id: sessionId,
      status: "active"
    });

    if (!session) {
      return NextResponse.json(
        { error: "Session not found or already ended" },
        { status: 404 }
      );
    }

    if (session.accessCode && session.accessCode.toUpperCase() !== accessCode?.toUpperCase()) {
      return NextResponse.json(
        { error: "Invalid access code" },
        { status: 403 }
      );
    }

    // Get student
    const student = await Student.findOne({ user: userId });

    if (!student) {
      return NextResponse.json(
        { error: "Student not found" },
        { status: 404 }
      );
    }

    // Verify student is enrolled
    const enrollment = await Enrollment.findOne({
      courseId: session.courseId,
      studentId: student._id
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "Not enrolled in this course" },
        { status: 403 }
      );
    }

    // Check if already marked present
    const existingRecord = await AttendanceRecord.findOne({
      sessionId,
      studentId: student._id,
      status: "present"
    });

    if (existingRecord) {
      return NextResponse.json(
        { error: "Attendance already marked" },
        { status: 409 }
      );
    }
// CAHL-Sync prototype face verification
// If real face enrollment is not available locally, use simulated descriptor score.
let serverSimilarity = confidenceScore || 88;

if (student.faceDescriptor) {
  const storedDescriptor = JSON.parse(student.faceDescriptor) as number[];
  const distance = euclideanDistance(storedDescriptor, faceDescriptor);
  serverSimilarity = Math.max(
    0,
    Math.min(100, Math.round((1 - distance) * 100))
  );
}
    

    const expectedRfidId = (student as any).rfidId || student.rollNumber;
    //const rfidScore = rfidId && rfidId.toUpperCase() === expectedRfidId.toUpperCase() ? 100 : 0;
    const rfidScore =
  rfidId &&
  rfidId.toUpperCase() === expectedRfidId.toUpperCase()
    ? 100
    : 0;
    const fusion = calculateAdaptiveFusion({
      faceScore: serverSimilarity,
      rfidScore,
      networkStrength,
      illuminationFactor,
      deviceReliability,
    });

    const threshold = Number(process.env.NEXT_PUBLIC_FACE_MATCH_THRESHOLD ?? "75");
    if (fusion.finalScore < threshold) {
      return NextResponse.json(
        {
          error: "Hybrid authentication failed. Check face and RFID ID.",
          similarity: serverSimilarity,
          rfidScore,
          finalAuthScore: fusion.finalScore,
          expectedRfidHint: expectedRfidId,
        },
        { status: 400 }
      );
    }

    const previousRecord = await AttendanceRecord.findOne({ currentHash: { $exists: true } })
      .sort({ createdAt: -1 })
      .lean() as any;
    const previousHash = previousRecord?.currentHash || "GENESIS";
    const markedAt = new Date();
    const trustIndex = calculateTrustIndex({
      networkStrength,
      deviceReliability,
      verificationFrames,
    });
    const ledgerPayload = {
      sessionId: sessionId.toString(),
      studentId: student._id.toString(),
      markedAt: markedAt.toISOString(),
      faceScore: serverSimilarity,
      rfidScore,
      finalAuthScore: fusion.finalScore,
      previousHash,
    };
    const currentHash = createLedgerHash(ledgerPayload, previousHash);

    // Upsert attendance record
    const record = await AttendanceRecord.findOneAndUpdate(
      {
        sessionId,
        studentId: student._id
      },
      {
        status: "present",
        markedAt,
        confidenceScore: serverSimilarity,
        verificationFrames,
        rfidId,
        rfidScore,
        finalAuthScore: fusion.finalScore,
        authMode: "CAHL-Sync Hybrid Face + RFID",
        networkStrength,
        illuminationFactor,
        deviceReliability,
        previousHash,
        currentHash,
        syncStatus: "synced",
        trustIndex,
      },
      { new: true, upsert: true }
    );

    // Notify via Pusher
    const studentName = [user.firstName, user.lastName]
      .filter(Boolean)
      .join(" ");

    try {
      await pusherServer?.trigger(
        CHANNELS.session(sessionId.toString()),
        EVENTS.ATTENDANCE_MARKED,
        {
          studentId: student._id.toString(),
          studentName,
          rollNumber: student.rollNumber,
          confidenceScore: fusion.finalScore,
        }
      );
    } catch (pusherError) {
      console.warn("[PUSHER_TRIGGER_ERROR] Skipping student attendance notification:", pusherError);
    }

    return NextResponse.json({
      success: true,
      similarity: serverSimilarity,
      rfidScore,
      finalAuthScore: fusion.finalScore,
      faceWeight: fusion.faceWeight,
      rfidWeight: fusion.rfidWeight,
      trustIndex,
      currentHash,
      record,
    });
  } catch (error) {
    console.error("[MARK_ATTENDANCE_POST]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}


