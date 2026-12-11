export type OutputFormat = 'webp' | 'png' | 'jpg';

export type ResizeMode = 'fit' | 'crop' | 'stretch';

export type PresetId = 'standard' | 'thumbnail' | 'original' | 'custom';

export interface UploadedImageItem {
  id: string;
  file: File;
  name: string;
  originalWidth: number;
  originalHeight: number;
  originalFormat: string;
  originalSize: number;
  thumbnailUrl: string;
}

export interface ConversionSettings {
  widthInput: string;
  heightInput: string;
  resizeMode: ResizeMode;
  outputFormat: OutputFormat;
  quality: number; // 1 to 100
}

export interface ResizeGeometry {
  outputWidth: number;
  outputHeight: number;
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
}

export interface ConvertedImageItem {
  id: string;
  sourceId: string;
  outputName: string;
  outputFormat: OutputFormat;
  outputWidth: number;
  outputHeight: number;
  originalSize: number;
  finalSize: number;
  blob: Blob;
  previewUrl: string;
  thumbnailUrl: string;
  status: 'success' | 'error';
  errorMessage?: string;
}

export interface BatchProgress {
  isProcessing: boolean;
  processed: number;
  total: number;
  currentFileName: string;
}
