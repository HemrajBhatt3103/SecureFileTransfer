import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { verifyJWT } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    // Get token from cookie
    const token = request.cookies.get('auth-token')?.value;
    
    if (!token) {
      return NextResponse.json({ error: 'No token found' }, { status: 401 });
    }

    const payload = verifyJWT(token);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const db = await getDb();
    const usersCollection = db.collection('users');
    const fileTransfersCollection = db.collection('fileTransfers');

    // Get user from database
    const user = await usersCollection.findOne({
      userId: payload.userId,
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get sent files
    const sentFiles = await fileTransfersCollection.find({
      senderId: user._id.toString(),
    }).sort({
      createdAt: -1,
    }).toArray();

    // Manually fetch recipient usernames
    const filesWithRecipientUsernames = await Promise.all(
      sentFiles.map(async (file) => {
        const recipient = await usersCollection.findOne({
          _id: new ObjectId(file.recipientId),
        }, {
          projection: { username: 1 },
        });
        return {
          id: file._id.toString(), // Explicitly map _id to id
          ...file,
          recipient: recipient ? { username: recipient.username } : { username: 'Unknown' }, // Provide a fallback if recipient not found
        };
      })
    );

    return NextResponse.json({
      files: filesWithRecipientUsernames,
    });
  } catch (error) {
    console.error('Get sent files error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}