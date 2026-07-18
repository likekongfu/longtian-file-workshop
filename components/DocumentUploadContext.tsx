"use client";

import { createContext, ReactNode, useCallback, useContext, useState } from "react";

type DocumentUploadContextValue = {
  pendingFile: File | null;
  queueFile: (file: File) => void;
  clearPendingFile: () => void;
};

const DocumentUploadContext = createContext<DocumentUploadContextValue | null>(null);

export function DocumentUploadProvider({ children }: { children: ReactNode }) {
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const queueFile = useCallback((file: File) => setPendingFile(file), []);
  const clearPendingFile = useCallback(() => setPendingFile(null), []);
  return <DocumentUploadContext.Provider value={{ pendingFile, queueFile, clearPendingFile }}>{children}</DocumentUploadContext.Provider>;
}

export function useDocumentUpload() {
  const context = useContext(DocumentUploadContext);
  if (!context) throw new Error("useDocumentUpload must be used inside DocumentUploadProvider");
  return context;
}
