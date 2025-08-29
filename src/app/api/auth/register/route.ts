import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { hashPassword, generateUserId } from '@/lib/auth';
import { generateRSAKeyPair } from '@/lib/encryption';
import { z } from 'zod';

const registerSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").max(20, "Username must be at most 20 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, email, password } = registerSchema.parse(body);

    const db = await getDb();
    const usersCollection = db.collection('users');

    const existingUser = await usersCollection.findOne({
      $or: [{ username }, { email }],
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Username or email already exists' },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const userId = generateUserId();
    const { publicKey, privateKey } = generateRSAKeyPair();

    const result = await usersCollection.insertOne({
      username,
      email,
      passwordHash,
      userId,
      publicKey,
      privateKey, // In a real-world app, this should be encrypted before storing
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const user = await usersCollection.findOne({ _id: result.insertedId });

    if (!user) {
      return NextResponse.json({ error: 'User creation failed' }, { status: 500 });
    }

    return NextResponse.json({
      message: 'User created successfully',
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        userId: user.userId,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }

    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
