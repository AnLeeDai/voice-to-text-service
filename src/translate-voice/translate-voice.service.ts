import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { ConfigService } from '@nestjs/config';
import { CreateTranslateVoiceDto } from './dto/create-translate-voice.dto';
import {
  AudioFile,
  AIResponse,
  TranslateVoiceResponse,
  AudioInfo,
} from './types';

@Injectable()
export class TranslateVoiceService {
  private readonly logger = new Logger(TranslateVoiceService.name);
  private googleGenAI: GoogleGenAI;

  constructor(private configService: ConfigService) {
    this.googleGenAI = new GoogleGenAI({
      apiKey: this.configService.get<string>('GOOGLE_API_KEY'),
    });
  }

  private getMultiLanguagePrompt(): string {
    return `Hãy chuyển đổi audio này thành text và trả về kết quả theo định dạng JSON chính xác như sau:
            {
              "pinyin": "text được chuyển sang pinyin",
              "china": "text được dịch sang tiếng Trung giản thể", 
              "vietnamese": "text được chuyển sang tiếng Việt"
            }

            YÊU CẦU ĐỘ CHÍNH XÁC CAO:
            - Hãy NGHE KỸ toàn bộ audio nhiều lần để đảm bảo độ chính xác tuyệt đối
            - Phiên âm chính xác từng âm tiết, từng thanh điệu trong audio
            - Nếu không chắc chắn, hãy nghe lại và xác nhận trước khi trả kết quả
            - Ưu tiên độ chính xác hơn tốc độ xử lý

            QUAN TRỌNG VỀ ĐỊNH DẠNG: 
            - Chỉ trả về JSON object thuần túy, KHÔNG sử dụng markdown code blocks
            - Không thêm text hay giải thích gì khác, chỉ JSON object duy nhất

            QUY TRÌNH XỬ LÝ ĐỀ XUẤT:
            1. Nghe và phiên âm chính xác nội dung tiếng Trung từ audio
            2. Chuyển đổi sang pinyin với đầy đủ thanh điệu
            3. Viết lại bằng chữ Hán giản thể chính xác
            4. Dịch sang tiếng Việt sát nghĩa với văn phong tự nhiên
            5. Kiểm tra lại tất cả các field trước khi trả kết quả`;
  }

  private allowedModels = [
    'gemini-2.0-flash-exp',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.5-flash',
  ];

  private convertGoogleDriveUrl(url: string): string {
    // Chuyển đổi URL chia sẻ Google Drive sang URL tải trực tiếp
    const driveRegex =
      /https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/;
    const match = url.match(driveRegex);

    if (match) {
      const fileId = match[1];
      return `https://drive.google.com/uc?export=download&id=${fileId}`;
    }

    return url;
  }

  private async downloadAudioFromUrl(url: string): Promise<{
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    size: number;
  }> {
    try {
      // Chuyển đổi URL Google Drive nếu cần
      const downloadUrl = this.convertGoogleDriveUrl(url);

      this.logger.log(`Đang tải audio từ: ${downloadUrl}`);

      const response = await fetch(downloadUrl, {
        method: 'GET',
        headers: {
          'User-Agent': 'VoiceToTextService/1.0',
        },
        redirect: 'follow',
      });

      if (!response.ok) {
        throw new Error(`Lỗi HTTP! trạng thái: ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const mimeType = response.headers.get('content-type') || 'audio/mpeg';
      const fileName = url.split('/').pop()?.split('?')[0] || 'audio_from_url';

      // Check file size (max 50MB)
      if (buffer.length > 50 * 1024 * 1024) {
        throw new Error('Kích thước file âm thanh quá lớn (tối đa 50MB)');
      }

      // Basic validation that it's not HTML
      const bufferStart = buffer.toString(
        'utf8',
        0,
        Math.min(100, buffer.length),
      );
      if (
        bufferStart.toLowerCase().includes('<html') ||
        bufferStart.toLowerCase().includes('<!doctype')
      ) {
        throw new Error(
          'URL trả về nội dung HTML thay vì file âm thanh. Hãy đảm bảo file Google Drive được chia sẻ công khai.',
        );
      }

      return {
        buffer,
        mimeType,
        fileName,
        size: buffer.length,
      };
    } catch (error) {
      this.logger.error('Lỗi khi tải audio từ URL:', error);
      const errorMessage =
        error instanceof Error ? error.message : 'Lỗi không xác định';
      throw new BadRequestException(
        `Không thể tải file âm thanh từ URL: ${errorMessage}`,
      );
    }
  }

  async create(
    voiceFile: AudioFile | undefined,
    createTranslateVoiceDto: CreateTranslateVoiceDto,
  ): Promise<TranslateVoiceResponse> {
    const { model, voice_url } = createTranslateVoiceDto;

    // Kiểm tra model có hợp lệ không
    if (model && !this.allowedModels.includes(model)) {
      throw new BadRequestException(
        `Model không hợp lệ. Các model được phép: ${this.allowedModels.join(', ')}`,
      );
    }

    // Kiểm tra có ít nhất một trong hai: file hoặc URL
    if (!voiceFile && !voice_url) {
      throw new BadRequestException(
        'Yêu cầu cung cấp file âm thanh hoặc đường dẫn URL',
      );
    }

    let audioBuffer: Buffer;
    let audioMimeType: string;
    let audioInfo: AudioInfo | null = null;

    if (voiceFile) {
      // Sử dụng file upload
      audioBuffer = voiceFile.buffer;
      audioMimeType = voiceFile.mimetype;
      audioInfo = {
        fileName: voiceFile.originalname,
        fileSize: voiceFile.size,
        fileSizeFormatted: `${(voiceFile.size / 1024 / 1024).toFixed(2)} MB`,
        mimeType: voiceFile.mimetype,
        fieldName: voiceFile.fieldname,
      };
    } else if (voice_url) {
      // Tải file từ URL
      const downloadedAudio = await this.downloadAudioFromUrl(voice_url);
      audioBuffer = downloadedAudio.buffer;
      audioMimeType = downloadedAudio.mimeType;
      audioInfo = {
        fileName: downloadedAudio.fileName,
        fileSize: downloadedAudio.size,
        fileSizeFormatted: `${(downloadedAudio.size / 1024 / 1024).toFixed(2)} MB`,
        mimeType: downloadedAudio.mimeType,
        url: voice_url,
      };
    } else {
      throw new BadRequestException('Không có nguồn âm thanh được cung cấp');
    }

    try {
      // Chuẩn bị audio data cho Gemini
      const audioDataForGemini = {
        inlineData: {
          data: audioBuffer.toString('base64'),
          mimeType: audioMimeType,
        },
      };

      const responseGoogle = await this.googleGenAI.models.generateContent({
        model: model || 'gemini-2.0-flash-exp',
        contents: [
          {
            parts: [
              {
                text: this.getMultiLanguagePrompt(),
              },
              audioDataForGemini,
            ],
          },
        ],
        config: {
          temperature: 0.1, // Giảm temperature để kết quả ổn định và chính xác hơn
          topK: 1, // Chọn token có xác suất cao nhất
          topP: 0.8, // Giảm diversity để tập trung vào kết quả chính xác
          maxOutputTokens: 8192, // Tăng giới hạn token cho văn bản dài
        },
      });

      const generatedText: string =
        responseGoogle.candidates?.[0]?.content?.parts?.[0]?.text ??
        'Không thể tạo văn bản hoặc phản hồi không đầy đủ.';

      // Parse JSON response từ AI
      let aiResponse: AIResponse;
      try {
        // Extract JSON từ markdown code block nếu có
        let jsonText = generatedText.trim();

        // Loại bỏ markdown code blocks nếu có
        if (jsonText.startsWith('```json')) {
          jsonText = jsonText.replace(/```json\s*/, '').replace(/\s*```$/, '');
        } else if (jsonText.startsWith('```')) {
          jsonText = jsonText.replace(/```\s*/, '').replace(/\s*```$/, '');
        }

        const parsedResponse = JSON.parse(jsonText) as AIResponse;

        // Validate response có đủ fields không
        if (
          parsedResponse.pinyin &&
          parsedResponse.china &&
          parsedResponse.vietnamese
        ) {
          // Giữ nguyên response từ AI, không custom
          aiResponse = parsedResponse;
        } else {
          throw new Error('Định dạng phản hồi không hợp lệ');
        }
      } catch (error) {
        this.logger.warn(
          'Không thể phân tích phản hồi AI thành JSON, sử dụng fallback:',
          error,
        );
        // Fallback nếu AI không trả về JSON đúng format
        aiResponse = {
          pinyin: generatedText,
          china: generatedText,
          vietnamese: generatedText,
        };
      }

      return {
        message: 'Lấy dữ liệu thành công',
        audioInfo: audioInfo,
        aiResponse: aiResponse,
        model: model || 'gemini-2.0-flash-exp',
        timestamp: new Date(),
        hasAudioFile: !!(voiceFile || voice_url),
      };
    } catch (err) {
      this.logger.error('Lỗi khi xử lý yêu cầu:', err);

      // Trả về thông tin audio ngay cả khi AI generation thất bại
      return {
        message: 'Đã nhận audio nhưng xử lý AI thất bại',
        audioInfo: audioInfo,
        aiResponse: {
          pinyin: null,
          china: null,
          vietnamese: null,
        },
        model: model || 'gemini-2.0-flash-exp',
        error: 'Không thể lấy dữ liệu từ Google GenAI',
        timestamp: new Date(),
        hasAudioFile: !!(voiceFile || voice_url),
      };
    }
  }
}
