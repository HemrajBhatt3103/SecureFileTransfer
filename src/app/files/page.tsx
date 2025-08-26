'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Download, 
  FileText, 
  Upload, 
  ArrowLeft,
  Shield,
  CheckCircle,
  Clock
} from 'lucide-react';

interface FileTransfer {
  id: string;
  fileName: string;
  originalName: string;
  fileSize: number;
  fileType: string;
  status: string;
  createdAt: string;
  fileHash: string;
  sender?: {
    username: string;
    userId: string;
  };
  recipient?: {
    username: string;
    userId: string;
  };
}

export default function FilesPage() {
  const [sentFiles, setSentFiles] = useState<FileTransfer[]>([]);
  const [receivedFiles, setReceivedFiles] = useState<FileTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadMessage, setDownloadMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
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

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered':
        return <CheckCircle className="h-4 w-4" />;
      case 'downloaded':
        return <Download className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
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
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <Shield className="h-8 w-8 text-primary" />
              <h1 className="text-2xl font-bold">My Files</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Download Message */}
        {downloadMessage && (
          <Alert variant={downloadMessage.type === 'error' ? 'destructive' : 'default'} className="mb-6">
            {downloadMessage.type === 'error' ? (
              <Clock className="h-4 w-4" />
            ) : (
              <CheckCircle className="h-4 w-4" />
            )}
            <AlertDescription>{downloadMessage.text}</AlertDescription>
          </Alert>
        )}

        {/* Files Tabs */}
        <Tabs defaultValue="received" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="received" className="flex items-center space-x-2">
              <Download className="h-4 w-4" />
              <span>Received Files</span>
              <Badge variant="secondary">{receivedFiles.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="sent" className="flex items-center space-x-2">
              <Upload className="h-4 w-4" />
              <span>Sent Files</span>
              <Badge variant="secondary">{sentFiles.length}</Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="received">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Download className="h-5 w-5" />
                  <span>Received Files</span>
                </CardTitle>
                <CardDescription>
                  Files that have been sent to you by other users
                </CardDescription>
              </CardHeader>
              <CardContent>
                {receivedFiles.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No files received yet</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      When someone sends you a file, it will appear here
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {receivedFiles.map((file) => (
                      <Card key={file.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-3 mb-2">
                                <FileText className="h-5 w-5 text-blue-600" />
                                <h3 className="font-medium">{file.originalName}</h3>
                                <Badge className={getStatusColor(file.status)}>
                                  {file.status}
                                </Badge>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-muted-foreground">
                                <div>
                                  <span className="font-medium">Size:</span> {formatFileSize(file.fileSize)}
                                </div>
                                <div>
                                  <span className="font-medium">Type:</span> {file.fileType}
                                </div>
                                <div>
                                  <span className="font-medium">Received:</span> {new Date(file.createdAt).toLocaleDateString()}
                                </div>
                              </div>
                              <div className="mt-2 text-sm">
                                <span className="font-medium">From:</span> {file.sender?.username} 
                                <span className="text-xs text-muted-foreground ml-2">
                                  (ID: {file.sender?.userId})
                                </span>
                              </div>
                              <div className="mt-2 text-xs text-muted-foreground font-mono">
                                SHA-256: {file.fileHash.substring(0, 16)}...
                              </div>
                            </div>
                            <div className="ml-4">
                              <Button
                                onClick={() => handleDownload(file.id, file.originalName)}
                                size="sm"
                              >
                                <Download className="h-4 w-4 mr-2" />
                                Download
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sent">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="h-5 w-5" />
                  <span>Sent Files</span>
                </CardTitle>
                <CardDescription>
                  Files that you have sent to other users
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sentFiles.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No files sent yet</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      <Link href="/upload" className="text-primary hover:underline">
                        Upload a file
                      </Link>{' '}
                      to get started
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sentFiles.map((file) => (
                      <Card key={file.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-3 mb-2">
                                <FileText className="h-5 w-5 text-green-600" />
                                <h3 className="font-medium">{file.originalName}</h3>
                                <div className="flex items-center space-x-1">
                                  {getStatusIcon(file.status)}
                                  <Badge className={getStatusColor(file.status)}>
                                    {file.status}
                                  </Badge>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-muted-foreground">
                                <div>
                                  <span className="font-medium">Size:</span> {formatFileSize(file.fileSize)}
                                </div>
                                <div>
                                  <span className="font-medium">Type:</span> {file.fileType}
                                </div>
                                <div>
                                  <span className="font-medium">Sent:</span> {new Date(file.createdAt).toLocaleDateString()}
                                </div>
                              </div>
                              <div className="mt-2 text-sm">
                                <span className="font-medium">To:</span> {file.recipient?.username} 
                                <span className="text-xs text-muted-foreground ml-2">
                                  (ID: {file.recipient?.userId})
                                </span>
                              </div>
                              <div className="mt-2 text-xs text-muted-foreground font-mono">
                                SHA-256: {file.fileHash.substring(0, 16)}...
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}