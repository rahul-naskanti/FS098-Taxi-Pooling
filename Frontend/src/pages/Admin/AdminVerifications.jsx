import React, { useState, useEffect } from 'react';
import { FileText, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { adminService } from '@/services/adminService';

function AdminVerifications() {
  const [drivers, setDrivers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [activeTab, setActiveTab] = useState('pending'); // 'pending', 'verified', 'rejected'
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null); // { label, url }

  const fetchDriversQueue = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getDrivers({
        page: 1,
        limit: 50,
        verificationStatus: activeTab,
      });
      if (res.success) {
        setDrivers(res.drivers);
        setSelectedDriver(res.drivers[0] || null);
      }
    } catch (err) {
      console.error('Error fetching verification queue:', err);
      toast.error('Failed to load verification queue.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDriversQueue();
    setRejectionReason('');
    setPreviewDoc(null);
  }, [activeTab]);

  const handleVerify = async (status) => {
    if (!selectedDriver) return;
    if (status === 'rejected' && !rejectionReason.trim()) {
      toast.error('Please enter a rejection reason first.');
      return;
    }

    setSubmittingStatus(true);
    try {
      const res = await adminService.updateVerificationStatus(selectedDriver._id, {
        status,
        rejectionReason: status === 'rejected' ? rejectionReason.trim() : '',
      });

      if (res.success) {
        toast.success(
          status === 'verified'
            ? `${selectedDriver.fullName} verified.`
            : `${selectedDriver.fullName} marked rejected.`
        );
        const remaining = drivers.filter((d) => d._id !== selectedDriver._id);
        setDrivers(remaining);
        setSelectedDriver(remaining[0] || null);
        setRejectionReason('');
      }
    } catch (err) {
      console.error('Failed to update driver status:', err);
      toast.error('Failed to update verification status.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const getDocUrl = (docName, driver) => {
    if (!driver) return null;
    const docs = driver.uploadedDocuments || {};
    let docObj = docs[docName];
    if (!docObj && (docName === 'licenseImage' || docName === 'licenseDocument')) {
      docObj = docs.licenseDocument || docs.licenseImage || driver.licenseDocument;
    } else if (!docObj && docName === 'rcDocument') {
      docObj = driver.rcDocument;
    }

    if (docObj) {
      if (typeof docObj === 'object' && docObj.secureUrl) {
        return docObj.secureUrl;
      }
      if (typeof docObj === 'string' && docObj.trim() !== '') {
        if (docObj.startsWith('/uploads') || docObj.startsWith('uploads')) {
          const isLocal =
            window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
          const serverUrl = isLocal
            ? 'http://localhost:5001'
            : 'https://fs098-taxi-pooling.onrender.com';
          const cleanPath = docObj.startsWith('/') ? docObj : `/${docObj}`;
          return `${serverUrl}${cleanPath}`;
        }
        return docObj;
      }
    }
    return null;
  };

  const isPdfUrl = (url) => Boolean(url && url.toLowerCase().endsWith('.pdf'));

  const docCards = selectedDriver
    ? [
        { key: 'licenseImage', label: 'Driver License' },
        { key: 'rcDocument', label: 'Vehicle RC' },
        { key: 'idProof', label: 'National ID Proof' },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Driver Verifications</h2>
        <p className="text-sm text-muted-foreground">
          Review driver documents, approve applications, or submit rejection feedback.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending">Pending Review</TabsTrigger>
          <TabsTrigger value="verified">Verified</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="flex min-h-[260px] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {drivers.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  No drivers in this queue.
                </CardContent>
              </Card>
            ) : (
              drivers.map((d) => (
                <button
                  key={d._id}
                  type="button"
                  onClick={() => {
                    setSelectedDriver(d);
                    setRejectionReason('');
                  }}
                  className={`w-full cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                    selectedDriver?._id === d._id
                      ? 'border-primary bg-accent/50'
                      : 'bg-card hover:bg-muted/40'
                  }`}
                >
                  <p className="font-semibold">{d.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.vehicleName || 'No Vehicle'} · {d.vehicleNumber || 'N/A'}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Submitted {new Date(d.createdAt).toLocaleDateString()}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8">
            {!selectedDriver ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  Select a driver from the queue to inspect documents.
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>{selectedDriver.fullName}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {selectedDriver.email} · {selectedDriver.phone || 'N/A'}
                    </p>
                  </div>
                  <Badge
                    variant={
                      selectedDriver.verificationStatus === 'verified'
                        ? 'secondary'
                        : selectedDriver.verificationStatus === 'rejected'
                        ? 'destructive'
                        : 'default'
                    }
                    className="capitalize"
                  >
                    {selectedDriver.verificationStatus}
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <span className="text-muted-foreground">Vehicle:</span>{' '}
                      {selectedDriver.vehicleName || 'N/A'}
                    </div>
                    <div>
                      <span className="text-muted-foreground">Plate:</span>{' '}
                      {selectedDriver.vehicleNumber || 'N/A'}
                    </div>
                    <div>
                      <span className="text-muted-foreground">License No:</span>{' '}
                      {selectedDriver.licenseNumber || 'N/A'}
                    </div>
                    <div>
                      <span className="text-muted-foreground">Seats:</span>{' '}
                      {selectedDriver.availableSeats || 0}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Uploaded Documents</p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {docCards.map((doc) => {
                        const url = getDocUrl(doc.key, selectedDriver);
                        return (
                          <div key={doc.key} className="overflow-hidden rounded-lg border bg-muted/30">
                            <div className="flex h-28 items-center justify-center bg-muted/50">
                              {!url ? (
                                <span className="text-xs text-muted-foreground">Not Uploaded</span>
                              ) : isPdfUrl(url) ? (
                                <div className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                                  <FileText className="h-7 w-7 text-primary" />
                                  <span>PDF Document</span>
                                </div>
                              ) : (
                                <img
                                  src={url}
                                  alt={doc.label}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="flex items-center justify-between border-t bg-card px-3 py-2">
                              <span className="text-xs font-medium">{doc.label}</span>
                              {url && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2"
                                  onClick={() => setPreviewDoc({ label: doc.label, url })}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {selectedDriver.rejectionReason && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
                      <strong>Rejection Reason:</strong> {selectedDriver.rejectionReason}
                    </div>
                  )}

                  {Array.isArray(selectedDriver.verificationHistory) &&
                    selectedDriver.verificationHistory.length > 0 && (
                      <div className="space-y-1.5 border-t pt-3">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Audit Trail ({selectedDriver.verificationHistory.length})
                        </p>
                        {selectedDriver.verificationHistory
                          .slice()
                          .reverse()
                          .map((h, i) => (
                            <div
                              key={i}
                              className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted/40 px-3 py-1.5 text-xs"
                            >
                              <span>
                                <strong className="capitalize">{h.status}</strong> by{' '}
                                {h.adminName || 'Admin'}
                                {h.reason ? ` — ${h.reason}` : ''}
                              </span>
                              <span className="text-muted-foreground">
                                {h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}

                  {activeTab === 'pending' && (
                    <div className="space-y-3 border-t pt-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="rej-reason">
                          Rejection Reason (required to reject)
                        </Label>
                        <Textarea
                          id="rej-reason"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Explain what needs to be re-uploaded..."
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={submittingStatus}
                          onClick={() => handleVerify('verified')}
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          Approve Driver
                        </Button>
                        <Button
                          variant="destructive"
                          disabled={submittingStatus}
                          onClick={() => handleVerify('rejected')}
                        >
                          <XCircle className="mr-1.5 h-4 w-4" />
                          Reject Application
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <Dialog open={!!previewDoc} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Document Preview: {previewDoc?.label}</DialogTitle>
          </DialogHeader>
          {previewDoc && (
            <div className="flex max-h-[70vh] items-center justify-center overflow-hidden rounded-lg border bg-muted/40 p-2">
              {isPdfUrl(previewDoc.url) ? (
                <iframe
                  src={previewDoc.url}
                  title="Document Verification Preview"
                  className="h-[60vh] w-full rounded-md border bg-card"
                />
              ) : (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.label}
                  className="max-h-[60vh] max-w-full rounded-md object-contain"
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdminVerifications;
