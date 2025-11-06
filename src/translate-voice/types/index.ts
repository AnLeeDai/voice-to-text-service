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

export interface TranslateVoiceResponse {
  message: string;
  audioInfo: {
    fileName: string;
    fileSize: number;
    fileSizeFormatted: string;
    mimeType: string;
    fieldName: string;
  } | null;
  aiResponse: AIResponse;
  timestamp: Date;
  hasAudioFile: boolean;
  error?: string;
}
