import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { verifyJWT } from '@/lib/auth';
import { encryptFile, calculateSHA256, generateEncryptionKey } from '@/lib/encryption';
import { writeFile } from 'fs/promises';
import path from 'path';

export async function POST(request: NextRequest) {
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
    const sender = await usersCollection.findOne({
      userId: payload.userId,
    });

    if (!sender) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const recipientUserId = formData.get('recipientUserId') as string;

    if (!file || !recipientUserId) {
      return NextResponse.json({ error: 'File and recipient User ID are required' }, { status: 400 });
    }

    // Find recipient
    const recipient = await usersCollection.findOne({
      userId: recipientUserId,
    });

    if (!recipient) {
      return NextResponse.json({ error: 'Recipient not found' }, { status: 404 });
    }

    if (recipient._id.toString() === sender._id.toString()) {
      return NextResponse.json({ error: 'Cannot send file to yourself' }, { status: 400 });
    }

    // Read file buffer
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    // Calculate file hash for integrity verification
    const fileHash = calculateSHA256(fileBuffer);

    // Generate encryption key and encrypt file
    const encryptionKey = generateEncryptionKey();
    const { encryptedData, iv } = encryptFile(fileBuffer, encryptionKey);

    // Create file transfer record
    const result = await fileTransfersCollection.insertOne({
      fileName: file.name,
      originalName: file.name,
      fileSize: file.size,
      fileType: file.type || 'unknown',
      fileHash,
      encryptedData,
      encryptionKey, // In production, this should be encrypted with recipient's public key
      iv,
      senderId: sender._id.toString(),
      recipientId: recipient._id.toString(),
      status: 'delivered',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const fileTransfer = await fileTransfersCollection.findOne({ _id: result.insertedId });

    if (!fileTransfer) {
      return NextResponse.json({ error: 'File transfer record creation failed' }, { status: 500 });
    }

    return NextResponse.json({
      message: 'File uploaded and encrypted successfully',
      fileTransfer: {
        id: fileTransfer._id.toString(),
        fileName: fileTransfer.fileName,
        status: fileTransfer.status,
      },
    });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}