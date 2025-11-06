export interface AudioFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface AIResponse {
  pinyin: string | null;
  china: string | null;
  vietnamese: string | null;
}

export interface AudioInfo {
  fileName: string;
  fileSize: number;
  fileSizeFormatted: string;
  mimeType: string;
  fieldName?: string;
  url?: string;
}

export interface TranslateVoiceResponse {
  message: string;
  audioInfo: AudioInfo | null;
  aiResponse: AIResponse;
  model?: string;
  timestamp: Date;
  hasAudioFile: boolean;
  error?: string;
}
