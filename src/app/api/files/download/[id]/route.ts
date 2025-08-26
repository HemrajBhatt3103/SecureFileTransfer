import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { verifyJWT } from '@/lib/auth';
import { decryptFile } from '@/lib/encryption';
import { createHash } from 'crypto';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get token from cookie
    const token = request.cookies.get('auth-token')?.value;
    
    if (!token) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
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

    // Get file transfer record
    const fileTransfer = await fileTransfersCollection.findOne({
      _id: new ObjectId(params.id),
    });

    if (!fileTransfer) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    // Manually fetch sender and recipient details
    const sender = await usersCollection.findOne({
      _id: new ObjectId(fileTransfer.senderId),
    }, {
      projection: { username: 1, userId: 1 },
    });
    const recipient = await usersCollection.findOne({
      _id: new ObjectId(fileTransfer.recipientId),
    }, {
      projection: { username: 1, userId: 1 },
    });

    if (!fileTransfer) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    // Check if user is authorized to download this file
    if (fileTransfer.recipientId !== user._id.toString() && fileTransfer.senderId !== user._id.toString()) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Decrypt the file
    const { decryptedData } = decryptFile(
      fileTransfer.encryptedData,
      fileTransfer.encryptionKey,
      fileTransfer.iv
    );

    // Verify file integrity
    const calculatedHash = createHash('sha256').update(decryptedData).digest('hex');
    
    if (calculatedHash !== fileTransfer.fileHash) {
      return NextResponse.json({ error: 'File integrity check failed' }, { status: 400 });
    }

    // Update file status if it's the recipient downloading
    if (fileTransfer.recipientId === user._id.toString() && fileTransfer.status !== 'downloaded') {
      await fileTransfersCollection.updateOne(
        { _id: new ObjectId(params.id) },
        { $set: { status: 'downloaded' } }
      );
    }

    // Return the decrypted file
    return new NextResponse(decryptedData, {
      headers: {
        'Content-Type': fileTransfer.fileType,
        'Content-Disposition': `attachment; filename="${fileTransfer.originalName}"`,
        'Content-Length': decryptedData.length.toString(),
      },
    });
  } catch (error) {
    console.error('File download error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}