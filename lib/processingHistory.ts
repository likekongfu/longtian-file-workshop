const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";

export type ProcessingCategory = "ai" | "document" | "pdf" | "image" | "video";
export type ProcessingStatus = "processing" | "completed" | "failed";

export type ProcessingHistoryRecord = {
  id: string;
  source_filename: string;
  source_file_size: number;
  category: ProcessingCategory;
  tool_type: string;
  tool_label: string;
  status: ProcessingStatus;
  output_filename: string | null;
  output_url: string | null;
  output_expires_at: number | null;
  error_message: string | null;
  created_at: number;
  completed_at: number | null;
};

export type ProcessingHistoryInput = {
  sourceFilename: string;
  sourceFileSize: number;
  category: ProcessingCategory;
  toolType: string;
  toolLabel: string;
  status?: ProcessingStatus;
  outputFilename?: string;
  outputUrl?: string;
  outputExpiresAt?: number;
  errorMessage?: string;
};

export function batchSource(files: File[]) {
  const first = files[0];
  const filename = files.length > 1 ? `${first.name} 等 ${files.length} 个文件` : first.name;
  return {
    sourceFilename: filename.slice(0, 255),
    sourceFileSize: files.reduce((total, file) => total + file.size, 0),
  };
}

export async function recordProcessingHistory(input: ProcessingHistoryInput) {
  try {
    const response = await fetch(`${API_BASE}/auth/processing-history`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_filename: input.sourceFilename,
        source_file_size: input.sourceFileSize,
        category: input.category,
        tool_type: input.toolType,
        tool_label: input.toolLabel,
        status: input.status || "completed",
        output_filename: input.outputFilename || null,
        output_url: input.outputUrl || null,
        output_expires_at: input.outputExpiresAt || null,
        error_message: input.errorMessage || null,
      }),
    });
    if (response.ok) window.dispatchEvent(new Event("processing-history-updated"));
    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteProcessingHistory(id: string) {
  const response = await fetch(
    `${API_BASE}/auth/processing-history/${encodeURIComponent(id)}`,
    { method: "DELETE", credentials: "include" },
  );
  const payload = await response.json().catch(() => ({})) as { detail?: string };
  if (!response.ok) throw new Error(payload.detail || "历史记录删除失败");
  window.dispatchEvent(new Event("processing-history-updated"));
}
