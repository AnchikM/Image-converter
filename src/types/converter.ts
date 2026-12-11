export type PrimaryOutputFormat = 'webp' | 'png' | 'jpg' | 'gif';

export type MoreOutputFormat = 'pdf' | 'svg' | 'avif' | 'ico' | 'bmp' | 'tiff';

export type OutputFormat = PrimaryOutputFormat | MoreOutputFormat;

export type ResizeMode = 'fit' | 'crop' | 'stretch';

export type SizingMode = 'original' | 'custom';

export type OptimizationMode = 'quality' | 'targetSize';

export type TargetSizeUnit = 'KB' | 'MB';

export type RotateAngle = 0 | 90 | 180 | 270;

export interface UploadedImageItem {
  id: string;
  file: File;
  name: string;
  originalWidth: number;
  originalHeight: number;
  originalFormat: string;
  originalSize: number;
  thumbnailUrl: string;
  isAnimated?: boolean;
}

export interface OutputVersionConfig {
  id: string;
  presetId?: string;
  name: string;
  sizingMode: SizingMode;
  widthInput: string;
  heightInput: string;
  resizeMode: ResizeMode;
  outputFormat: OutputFormat;
  quality: number; // 1 to 100
  optimizationMode: OptimizationMode;
  targetSizeValue: string;
  targetSizeUnit: TargetSizeUnit;
  icoSizes: number[];
}

export interface BatchRenameConfig {
  enabled: boolean;
  keepOriginalName: boolean;
  prefix: string;
  suffix: string;
  sequentialNumbering: boolean;
  startNumber: number;
  padding: number;
}

export interface BatchTransformConfig {
  rotate: RotateAngle;
  flipHorizontal: boolean;
  flipVertical: boolean;
}

export interface ConversionSettings {
  primaryVersionName: string;
  sizingMode: SizingMode;
  widthInput: string;
  heightInput: string;
  resizeMode: ResizeMode;
  outputFormat: OutputFormat;
  quality: number; // 1 to 100
  optimizationMode: OptimizationMode;
  targetSizeValue: string;
  targetSizeUnit: TargetSizeUnit;
  icoSizes: number[];
  multipleVersionsEnabled: boolean;
  extraVersions: OutputVersionConfig[];
  rename: BatchRenameConfig;
  transform: BatchTransformConfig;
}

export interface UserPreset {
  id: string;
  name: string;
  settings: ConversionSettings;
  updatedAt: number;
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
  versionId: string;
  versionName: string;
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
  warningMessage?: string;
  targetSizeBytes?: number;
  targetSizeMet?: boolean;
}

export interface BatchProgress {
  isProcessing: boolean;
  processed: number;
  total: number;
  currentFileName: string;
}
