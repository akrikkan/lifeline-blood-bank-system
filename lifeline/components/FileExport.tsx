"use client";
import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileText, FileSpreadsheet, Download, X, CheckCircle, AlertCircle } from "lucide-react";

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  status: "ready" | "processing" | "done" | "error";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface FileExportProps {
  title?: string;
  onExportPDF?: () => void;
  onExportExcel?: () => void;
}

export default function FileExport({
  title = "Export & Upload",
  onExportPDF,
  onExportExcel,
}: FileExportProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((fileList: FileList) => {
    const newFiles = Array.from(fileList).map((f) => ({
      id: Math.random().toString(36).slice(2),
      name: f.name,
      size: f.size,
      type: f.type,
      status: "ready" as const,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const fileIcon = (type: string, name: string) => {
    if (type.includes("pdf") || name.endsWith(".pdf"))
      return <FileText className="w-5 h-5 text-red-500" />;
    if (
      type.includes("sheet") ||
      name.endsWith(".xlsx") ||
      name.endsWith(".xls") ||
      name.endsWith(".csv")
    )
      return <FileSpreadsheet className="w-5 h-5 text-emerald-500" />;
    return <FileText className="w-5 h-5 text-blue-500" />;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-obsidian-900 dark:text-white">{title}</h3>
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onExportPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-medium hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel
          </motion.button>
        </div>
      </div>

      {/* Drop zone */}
      <motion.div
        animate={isDragging ? { scale: 1.02 } : { scale: 1 }}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
          isDragging
            ? "border-crimson-500 bg-crimson-50 dark:bg-crimson-950/20"
            : "border-obsidian-200 dark:border-obsidian-700 hover:border-crimson-300 dark:hover:border-crimson-700 hover:bg-obsidian-50 dark:hover:bg-obsidian-800/40"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          accept=".pdf,.xlsx,.xls,.csv,.doc,.docx"
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
        <motion.div
          animate={isDragging ? { y: -4 } : { y: 0 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col items-center gap-3"
        >
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
            isDragging ? "bg-crimson-100 dark:bg-crimson-950/60" : "bg-obsidian-100 dark:bg-obsidian-800"
          }`}>
            <Upload className={`w-6 h-6 transition-colors ${isDragging ? "text-crimson-600" : "text-obsidian-400"}`} />
          </div>
          <div>
            <p className="text-sm font-medium text-obsidian-700 dark:text-obsidian-300">
              {isDragging ? "Drop files here" : "Drag & drop files here"}
            </p>
            <p className="text-xs text-obsidian-400 dark:text-obsidian-500 mt-1">
              or <span className="text-crimson-600 dark:text-crimson-400 font-medium">browse to upload</span> · PDF, Excel, CSV supported
            </p>
          </div>
        </motion.div>
      </motion.div>

      {/* File list */}
      <AnimatePresence>
        {files.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-2"
          >
            {files.map((file) => (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-3 p-3 bg-obsidian-50 dark:bg-obsidian-800/60 rounded-xl border border-obsidian-100 dark:border-obsidian-700"
              >
                <div className="w-9 h-9 rounded-lg bg-white dark:bg-obsidian-700 flex items-center justify-center flex-shrink-0 shadow-sm">
                  {fileIcon(file.type, file.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-obsidian-900 dark:text-obsidian-100 truncate">{file.name}</p>
                  <p className="text-xs text-obsidian-400 dark:text-obsidian-500">{formatSize(file.size)}</p>
                </div>
                {file.status === "done" && <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />}
                {file.status === "error" && <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                <button
                  onClick={() => removeFile(file.id)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-obsidian-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors flex-shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}