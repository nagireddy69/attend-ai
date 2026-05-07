"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, RefreshCw, Wifi, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type StatusData = {
  total: number;
  hashChained: number;
  synced: number;
  pending: number;
  averageTrustIndex: number;
  recent: Array<{
    id: string;
    markedAt?: string;
    confidenceScore?: number;
    rfidScore?: number;
    finalAuthScore?: number;
    authMode?: string;
    syncStatus?: string;
    trustIndex?: number;
    currentHash?: string;
  }>;
};

export function CahlSyncStatus() {
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cahl-sync/status");
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">CAHL-Sync Prototype</h1>
          <p className="text-muted-foreground">
            Research-paper demo: hybrid face + RFID, adaptive fusion, hash ledger, and trust-index sync.
          </p>
        </div>
        <Button onClick={load} disabled={loading} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Total Records</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold flex items-center gap-2"><Database className="h-5 w-5" /> {data?.total ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Hash-Chained</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> {data?.hashChained ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Synced</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold flex items-center gap-2"><Wifi className="h-5 w-5" /> {data?.synced ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Avg Trust Index</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{data?.averageTrustIndex ?? 0}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Hybrid Attendance Records</CardTitle>
          <CardDescription>
            Use this screen in your demo to prove the research features were implemented in software.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {data?.recent?.length ? data.recent.map((record) => (
            <div key={record.id} className="rounded-lg border p-3 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium">{record.authMode || "Standard"}</span>
                <Badge variant="outline">{record.syncStatus || "synced"}</Badge>
              </div>
              <div className="grid gap-2 md:grid-cols-4 text-muted-foreground">
                <span>Face: {record.confidenceScore ?? 0}%</span>
                <span>RFID: {record.rfidScore ?? 0}%</span>
                <span>Final: {record.finalAuthScore ?? record.confidenceScore ?? 0}%</span>
                <span>Trust: {record.trustIndex ?? 0}</span>
              </div>
              <p className="text-xs text-muted-foreground">Ledger hash: {record.currentHash || "not generated"}</p>
            </div>
          )) : <p className="text-muted-foreground">No attendance marked yet. Mark attendance first, then come back here.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
