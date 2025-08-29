'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Upload, 
  Download, 
  FileText, 
  Users, 
  LogOut,
  Shield,
  Lock,
  Key,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

interface User {
  id: string;
  username: string;
  email: string;
  userId: string;
}

interface FileTransfer {
  id: string;
  fileName: string;
  originalName: string;
  fileSize: number;
  fileType: string;
  status: string;
  createdAt: string;
  sender?: {
    username: string;
  };
  recipient?: {
    username: string;
  };
}

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [sentFiles, setSentFiles] = useState<FileTransfer[]>([]);
  const [receivedFiles, setReceivedFiles] = useState<FileTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchUserData();
  }, []);

  useEffect(() => {
    if (user) {
      fetchFiles();
    }
  }, [user]);

  const handleDownload = async (fileId: string, fileName: string) => {
    console.log(`[handleDownload] Initiating download for fileId: ${fileId}`);
    try {
      setDownloadMessage(null);
      
      console.log(`[handleDownload] Fetching from: /api/files/download/${fileId}`);
      const response = await fetch(`/api/files/download/${fileId}`);
      console.log('[handleDownload] Fetch response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to parse error response' }));
        console.error('[handleDownload] Download API error:', errorData);
        setDownloadMessage({ type: 'error', text: errorData.error || 'Download failed' });
        return;
      }

      console.log('[handleDownload] Response OK. Getting blob...');
      const blob = await response.blob();
      console.log(`[handleDownload] Blob received. Size: ${blob.size}, Type: ${blob.type}`);
      
      console.log('[handleDownload] Creating download link...');
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      
      console.log('[handleDownload] Clicking download link...');
      a.click();
      
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      console.log('[handleDownload] Download link clicked and cleaned up.');
      
      setDownloadMessage({ type: 'success', text: 'File downloaded successfully' });
    } catch (error) {
      console.error('[handleDownload] A catch-block error occurred:', error);
      setDownloadMessage({ type: 'error', text: 'A network or client-side error occurred during download.' });
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  useEffect(() => {
    if (user) {
      fetchFiles();
    }
  }, [user]);

  const fetchUserData = async () => {
    try {
      const response = await fetch('/api/auth/me');
      if (response.ok) {
        const userData = await response.json();
        setUser(userData.user);
        setLoading(false);
      } else {
        // Only redirect if we get a 401, otherwise show error
        if (response.status === 401) {
          router.push('/login');
        } else {
          const errorData = await response.json();
          setError(errorData.error || 'Authentication failed');
          setLoading(false);
        }
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
      setError('Network error. Please check your connection.');
      setLoading(false);
    }
  };

  const fetchFiles = async () => {
    if (!user) return; // Only fetch files if we have a user
    
    try {
      const [sentResponse, receivedResponse] = await Promise.all([
        fetch('/api/files/sent'),
        fetch('/api/files/received')
      ]);

      if (sentResponse.ok) {
        const sentData = await sentResponse.json();
        setSentFiles(sentData.files);
      }

      if (receivedResponse.ok) {
        const receivedData = await receivedResponse.json();
        setReceivedFiles(receivedData.files);
      }
    } catch (error) {
      console.error('Error fetching files:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered':
        return 'bg-green-500';
      case 'downloaded':
        return 'bg-blue-500';
      default:
        return 'bg-yellow-500';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="text-center">
                  <h2 className="font-semibold mb-2">Authentication Error</h2>
                  <p className="mb-4">{error}</p>
                  <Button onClick={() => router.push('/login')} size="sm">
                    Go to Login
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm dark:bg-slate-900/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <Shield className="h-8 w-8 text-primary" />
              <h1 className="text-2xl font-bold">Secure Transfer</h1>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-sm text-muted-foreground">
                Welcome, {user?.username}
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Download Message */}
        {downloadMessage && (
          <Alert variant={downloadMessage.type === 'error' ? 'destructive' : 'default'} className="mb-6">
            {downloadMessage.type === 'error' ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <CheckCircle className="h-4 w-4" />
            )}
            <AlertDescription>{downloadMessage.text}</AlertDescription>
          </Alert>
        )}

        {/* User Info Card */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Users className="h-5 w-5" />
              <span>Your Profile</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Username</p>
                <p className="font-medium">{user?.username}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{user?.email}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Your User ID</p>
                <p className="font-mono text-sm bg-muted px-2 py-1 rounded">{user?.userId}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <Link href="/upload">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="h-5 w-5 text-blue-600" />
                  <span>Upload File</span>
                </CardTitle>
                <CardDescription>
                  Encrypt and send a file to another user
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/files">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="h-5 w-5 text-green-600" />
                  <span>My Files</span>
                </CardTitle>
                <CardDescription>
                  View and manage your transferred files
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Key className="h-5 w-5 text-purple-600" />
                <span>Security</span>
              </CardTitle>
              <CardDescription>
                All files are encrypted with AES-256 or ChaCha20 or RSA before transfer.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* File Lists */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Sent Files */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Upload className="h-5 w-5" />
                <span>Sent Files</span>
              </CardTitle>
              <CardDescription>Files you have sent to other users</CardDescription>
            </CardHeader>
            <CardContent>
              {sentFiles.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No files sent yet
                </p>
              ) : (
                <div className="space-y-4">
                  {sentFiles.map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium">{file.originalName}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatFileSize(file.fileSize)} • {new Date(file.createdAt).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          To: {file.recipient?.username}
                        </p>
                      </div>
                      <Badge className={getStatusColor(file.status)}>
                        {file.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Received Files */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Download className="h-5 w-5" />
                <span>Received Files</span>
              </CardTitle>
              <CardDescription>Files sent to you by other users</CardDescription>
            </CardHeader>
            <CardContent>
              {receivedFiles.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No files received yet
                </p>
              ) : (
                <div className="space-y-4">
                  {receivedFiles.map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium">{file.originalName}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatFileSize(file.fileSize)} • {new Date(file.createdAt).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          From: {file.sender?.username}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className={getStatusColor(file.status)}>
                          {file.status}
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => handleDownload(file.id, file.originalName)}>
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}