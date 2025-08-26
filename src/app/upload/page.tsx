'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { 
  Upload, 
  FileText, 
  Shield, 
  ArrowLeft,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

export default function UploadPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [recipientUserId, setRecipientUserId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [preview, setPreview] = useState<{
    name: string;
    size: string;
    type: string;
  } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreview({
        name: file.name,
        size: formatFileSize(file.size),
        type: file.type || 'Unknown',
      });
      setMessage(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !recipientUserId.trim()) {
      setMessage({ type: 'error', text: 'Please select a file and enter recipient User ID' });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setMessage(null);

    try {
      // Read file as ArrayBuffer
      const arrayBuffer = await selectedFile.arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuffer);

      // Create FormData and append file data
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('recipientUserId', recipientUserId.trim());

      // Upload with progress tracking
      const xhr = new XMLHttpRequest();
      
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100;
          setUploadProgress(progress);
        }
      };

      xhr.onload = () => {
        if (xhr.status === 200) {
          const response = JSON.parse(xhr.responseText);
          setMessage({ type: 'success', text: response.message });
          setSelectedFile(null);
          setPreview(null);
          setRecipientUserId('');
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        } else {
          const response = JSON.parse(xhr.responseText);
          setMessage({ type: 'error', text: response.error || 'Upload failed' });
        }
        setUploading(false);
        setUploadProgress(0);
      };

      xhr.onerror = () => {
        setMessage({ type: 'error', text: 'Network error during upload' });
        setUploading(false);
        setUploadProgress(0);
      };

      xhr.open('POST', '/api/files/upload');
      xhr.send(formData);
    } catch (error) {
      setMessage({ type: 'error', text: 'Error preparing file for upload' });
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm dark:bg-slate-900/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <Shield className="h-8 w-8 text-primary" />
              <h1 className="text-2xl font-bold">Secure File Upload</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Upload className="h-5 w-5" />
              <span>Upload Encrypted File</span>
            </CardTitle>
            <CardDescription>
              Your file will be encrypted with AES-256 before transfer and can only be decrypted by the recipient
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* File Selection */}
            <div className="space-y-2">
              <Label htmlFor="file">Select File</Label>
              <div className="flex items-center space-x-4">
                <Input
                  ref={fileInputRef}
                  id="file"
                  type="file"
                  onChange={handleFileSelect}
                  className="flex-1"
                  disabled={uploading}
                />
              </div>
            </div>

            {/* File Preview */}
            {preview && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center space-x-4">
                    <FileText className="h-8 w-8 text-blue-600" />
                    <div className="flex-1">
                      <p className="font-medium">{preview.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {preview.size} • {preview.type}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Recipient User ID */}
            <div className="space-y-2">
              <Label htmlFor="recipientUserId">Recipient User ID</Label>
              <Input
                id="recipientUserId"
                type="text"
                value={recipientUserId}
                onChange={(e) => setRecipientUserId(e.target.value)}
                placeholder="Enter the recipient's User ID"
                disabled={uploading}
              />
              <p className="text-sm text-muted-foreground">
                The recipient can find their User ID on their dashboard
              </p>
            </div>

            {/* Security Info */}
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Shield className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium">AES-256 Encryption</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">SHA-256 Integrity Verification</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">End-to-End Secure Transfer</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Upload Progress */}
            {uploading && (
              <div className="space-y-2">
                <Label>Upload Progress</Label>
                <Progress value={uploadProgress} className="w-full" />
                <p className="text-sm text-muted-foreground text-center">
                  {Math.round(uploadProgress)}% complete
                </p>
              </div>
            )}

            {/* Message */}
            {message && (
              <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
                {message.type === 'error' ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                <AlertDescription>{message.text}</AlertDescription>
              </Alert>
            )}

            {/* Upload Button */}
            <Button 
              onClick={handleUpload} 
              disabled={!selectedFile || !recipientUserId.trim() || uploading}
              className="w-full"
            >
              {uploading ? 'Encrypting & Uploading...' : 'Upload Encrypted File'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}