import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Upload, FileJson, FileSpreadsheet, CheckCircle2, Clock, AlertTriangle, Trash2, Eye } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Dataset, InventoryItem, Tenant } from "@shared/schema";

function parseCSV(text: string): Record<string, unknown>[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      const val = values[i] || "";
      const num = Number(val);
      obj[h] = isNaN(num) || val === "" ? val : num;
    });
    return obj;
  });
}

interface DataIngestionProps {
  tenant: Tenant | null;
}

export default function DataIngestion({ tenant }: DataIngestionProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [datasetName, setDatasetName] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [previewDatasetId, setPreviewDatasetId] = useState<string | null>(null);

  const { data: datasets = [], isLoading: datasetsLoading } = useQuery<Dataset[]>({
    queryKey: ["/api/datasets", tenant?.id],
    enabled: !!tenant,
  });

  const { data: previewItems = [], isLoading: previewLoading } = useQuery<InventoryItem[]>({
    queryKey: ["/api/datasets", previewDatasetId, "items"],
    enabled: !!previewDatasetId,
  });

  const uploadMutation = useMutation({
    mutationFn: async (payload: { name: string; fileType: string; data: Record<string, unknown>[] }) => {
      const res = await apiRequest("POST", "/api/datasets/upload", {
        tenantId: tenant?.id,
        ...payload,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/datasets"] });
      toast({ title: "Upload successful", description: "Your data has been ingested and is being processed." });
      setDatasetName("");
      setUploadProgress(0);
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
      setIsUploading(false);
      setUploadProgress(0);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (datasetId: string) => {
      await apiRequest("DELETE", `/api/datasets/${datasetId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/datasets"] });
      toast({ title: "Dataset deleted" });
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !tenant) return;

    const name = datasetName || file.name.replace(/\.[^/.]+$/, "");
    setIsUploading(true);
    setUploadProgress(20);

    try {
      const text = await file.text();
      setUploadProgress(50);

      let data: Record<string, unknown>[];
      let fileType: string;

      if (file.name.endsWith(".json")) {
        fileType = "json";
        const parsed = JSON.parse(text);
        data = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        fileType = "csv";
        data = parseCSV(text);
      }

      setUploadProgress(70);
      uploadMutation.mutate({ name, fileType, data });
      setUploadProgress(100);
    } catch {
      toast({ title: "Parse error", description: "Failed to parse the file. Ensure it is valid CSV or JSON.", variant: "destructive" });
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "ready": return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
      case "processing": return <Clock className="h-4 w-4 text-amber-500" />;
      default: return <AlertTriangle className="h-4 w-4 text-red-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ready": return <Badge variant="secondary" data-testid="badge-status-ready">Ready</Badge>;
      case "processing": return <Badge variant="outline" data-testid="badge-status-processing">Processing</Badge>;
      default: return <Badge variant="destructive" data-testid="badge-status-error">Error</Badge>;
    }
  };

  if (!tenant) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8" data-testid="empty-state-no-tenant">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Upload className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold">Select a Tenant</h2>
        <p className="text-muted-foreground text-center max-w-md">
          Choose a tenant from the sidebar to begin uploading and managing inventory data.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-data-ingestion">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">Data Ingestion</h1>
        <p className="text-muted-foreground mt-1">
          Upload CSV or JSON inventory data for {tenant.name}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload Inventory Data</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="dataset-name">Dataset Name (optional)</Label>
              <Input
                id="dataset-name"
                placeholder="e.g., Q1 2026 Inventory"
                value={datasetName}
                onChange={(e) => setDatasetName(e.target.value)}
                data-testid="input-dataset-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="file-upload">File (CSV or JSON)</Label>
              <Input
                id="file-upload"
                type="file"
                accept=".csv,.json"
                ref={fileInputRef}
                onChange={handleFileUpload}
                disabled={isUploading}
                data-testid="input-file-upload"
              />
            </div>
          </div>
          {isUploading && (
            <div className="space-y-2" data-testid="upload-progress">
              <div className="flex items-center justify-between gap-1 text-sm">
                <span className="text-muted-foreground">Processing...</span>
                <span className="font-medium">{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} />
            </div>
          )}
          <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
            <FileSpreadsheet className="h-5 w-5 text-muted-foreground flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              Supported fields: sku, name, category, quantity, reorderPoint, unitCost, leadTimeDays, demandRate, location.
              CSV files should have headers matching these fields.
            </p>
          </div>
        </CardContent>
      </Card>

      <div>
        <h2 className="text-lg font-semibold mb-3" data-testid="text-datasets-heading">Uploaded Datasets</h2>
        {datasetsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-md" />
            ))}
          </div>
        ) : datasets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 gap-3">
              <FileJson className="h-10 w-10 text-muted-foreground" />
              <p className="text-muted-foreground text-sm">No datasets uploaded yet. Upload a CSV or JSON file to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {datasets.map((dataset) => (
              <Card key={dataset.id}>
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {getStatusIcon(dataset.status)}
                    <div className="min-w-0">
                      <p className="font-medium truncate" data-testid={`text-dataset-name-${dataset.id}`}>{dataset.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {dataset.recordCount} records
                        <span className="mx-1.5">|</span>
                        {dataset.fileType.toUpperCase()}
                        <span className="mx-1.5">|</span>
                        {new Date(dataset.uploadedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    {getStatusBadge(dataset.status)}
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setPreviewDatasetId(dataset.id)}
                          data-testid={`button-preview-${dataset.id}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-3xl max-h-[80vh] overflow-auto">
                        <DialogHeader>
                          <DialogTitle>{dataset.name} - Preview</DialogTitle>
                        </DialogHeader>
                        {previewLoading ? (
                          <div className="space-y-2">
                            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
                          </div>
                        ) : previewItems.length === 0 ? (
                          <p className="text-muted-foreground text-sm py-4">No items in this dataset.</p>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>SKU</TableHead>
                                <TableHead>Name</TableHead>
                                <TableHead>Category</TableHead>
                                <TableHead>Qty</TableHead>
                                <TableHead>Reorder Pt</TableHead>
                                <TableHead>Unit Cost</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {previewItems.slice(0, 20).map((item) => (
                                <TableRow key={item.id}>
                                  <TableCell className="font-mono text-xs">{item.sku}</TableCell>
                                  <TableCell>{item.name}</TableCell>
                                  <TableCell>{item.category || "-"}</TableCell>
                                  <TableCell>{item.quantity}</TableCell>
                                  <TableCell>{item.reorderPoint}</TableCell>
                                  <TableCell>${item.unitCost.toFixed(2)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </DialogContent>
                    </Dialog>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(dataset.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${dataset.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
