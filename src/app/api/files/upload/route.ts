import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { verifyJWT } from '@/lib/auth';
import { encrypt, calculateSHA256, EncryptionAlgorithm, generateRSAKeyPair } from '@/lib/encryption';

export async function POST(request: NextRequest) {
  try {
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

    const sender = await usersCollection.findOne({ userId: payload.userId });
    if (!sender) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const recipientUserId = formData.get('recipientUserId') as string;
    const algorithm = formData.get('algorithm') as EncryptionAlgorithm;

    if (!file || !recipientUserId || !algorithm) {
      return NextResponse.json({ error: 'File, recipient User ID, and algorithm are required' }, { status: 400 });
    }

    const recipient = await usersCollection.findOne({ userId: recipientUserId });
    if (!recipient) {
      return NextResponse.json({ error: 'Recipient not found' }, { status: 404 });
    }

    if (recipient._id.toString() === sender._id.toString()) {
      return NextResponse.json({ error: 'Cannot send file to yourself' }, { status: 400 });
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const fileHash = calculateSHA256(fileBuffer);

    let encryptionResult;
    let recipientPublicKey = recipient.publicKey as string | undefined;

    if (algorithm === 'rsa') {
      // In a real app, recipient would have a pre-generated public key.
      // For demonstration, we generate it if it doesn't exist.
      if (!recipientPublicKey) {
        const { publicKey, privateKey } = generateRSAKeyPair();
        recipientPublicKey = publicKey;
        // Store keys for the recipient
        await usersCollection.updateOne(
          { _id: recipient._id },
          { $set: { publicKey, privateKey } }
        );
      }
      encryptionResult = encrypt(fileBuffer, algorithm, recipientPublicKey);
    } else {
      encryptionResult = encrypt(fileBuffer, algorithm);
    }

    const { encryptedData, key, iv, authTag } = encryptionResult;

    const result = await fileTransfersCollection.insertOne({
      fileName: file.name,
      originalName: file.name,
      fileSize: file.size,
      fileType: file.type || 'unknown',
      fileHash,
      encryptedData,
      encryptionKey: key,
      iv,
      authTag,
      algorithm,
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
      message: `File uploaded and encrypted successfully with ${algorithm}`,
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
