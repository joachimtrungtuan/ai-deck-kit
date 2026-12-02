export type ExportSizeFile = { path: string; bytes: number };
export function collectExportSize(outDir: string): { totalBytes: number; files: ExportSizeFile[] };
export function formatMb(bytes: number): string;
