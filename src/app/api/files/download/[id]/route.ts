import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { verifyJWT } from '@/lib/auth';
import { decrypt, EncryptionAlgorithm } from '@/lib/encryption';
import { createHash } from 'crypto';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const user = await usersCollection.findOne({ userId: payload.userId });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const fileTransfer = await fileTransfersCollection.findOne({
      _id: new ObjectId(params.id),
    });

    if (!fileTransfer) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    if (
      fileTransfer.recipientId !== user._id.toString() &&
      fileTransfer.senderId !== user._id.toString()
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    let decryptedData;
    const { encryptedData, encryptionKey, algorithm, iv, authTag } = fileTransfer;

    if (algorithm === 'rsa') {
      // For RSA, the user needs their private key to decrypt.
      if (fileTransfer.recipientId !== user._id.toString()) {
        return NextResponse.json({ error: 'Only the recipient can decrypt an RSA-encrypted file.' }, { status: 403 });
      }
      const recipientUser = await usersCollection.findOne({ _id: new ObjectId(fileTransfer.recipientId) });
      if (!recipientUser?.privateKey) {
        return NextResponse.json({ error: 'Recipient private key not found for RSA decryption.' }, { status: 500 });
      }
      const result = decrypt(encryptedData, encryptionKey, algorithm as EncryptionAlgorithm, iv, authTag, recipientUser.privateKey);
      decryptedData = result.decryptedData;
    } else {
      const result = decrypt(encryptedData, encryptionKey, algorithm as EncryptionAlgorithm, iv, authTag);
      decryptedData = result.decryptedData;
    }

    const calculatedHash = createHash('sha256').update(decryptedData).digest('hex');
    if (calculatedHash !== fileTransfer.fileHash) {
      return NextResponse.json({ error: 'File integrity check failed' }, { status: 400 });
    }

    if (fileTransfer.recipientId === user._id.toString() && fileTransfer.status !== 'downloaded') {
      await fileTransfersCollection.updateOne(
        { _id: new ObjectId(params.id) },
        { $set: { status: 'downloaded' } }
      );
    }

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
