import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { User, Student, Stream } from "@/lib/db/schema";
import { createSession } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const {
      email,
      password,
      firstName,
      lastName,
      rollNumber,
    } = await req.json();

    if (
      !email ||
      !password ||
      !firstName ||
      !lastName ||
      !rollNumber
    ) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    await getDb();

    const existing = await User.findOne({
      email: email.toLowerCase(),
    });

    if (existing) {
      return NextResponse.json(
        { error: "Email already in use" },
        { status: 400 }
      );
    }

    const existingStudent = await Student.findOne({
      rollNumber: rollNumber.toUpperCase(),
    });

    if (existingStudent) {
      return NextResponse.json(
        { error: "Roll number already exists" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      email: email.toLowerCase(),
      password: hashedPassword,
      firstName,
      lastName,
      role: "student",
    });

    const defaultStream = await Stream.findOne();

if (!defaultStream) {
  return NextResponse.json(
    { error: "No stream found. Please seed database first." },
    { status: 400 }
  );
}

await Student.create({
  user: user._id,
  rollNumber: rollNumber.toUpperCase(),
  streamId: defaultStream._id,
  department: "Computer Science",
  semester: 1,
  section: "A",
});

    await createSession(user._id.toString());

    return NextResponse.json(
      {
        success: true,
        role: "student",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[REGISTER_ERROR]", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}