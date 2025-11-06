import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { ConfigService } from '@nestjs/config';
import { CreateTranslateVoiceDto } from './dto/create-translate-voice.dto';
import { AudioFile, AIResponse, TranslateVoiceResponse } from './types';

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
  "pinyin": "[text được chuyển sang pinyin]",
  "china": "[text được dịch sang tiếng Trung giản thể]", 
  "vietnamese": "[text được chuyển sang tiếng Việt]"
}

QUAN TRỌNG: Chỉ trả về JSON object thuần túy, KHÔNG sử dụng markdown code blocks, không thêm text hay giải thích gì khác. Chỉ JSON object duy nhất.`;
  }

  async create(
    voiceFile: AudioFile | undefined,
    createTranslateVoiceDto: CreateTranslateVoiceDto,
  ): Promise<TranslateVoiceResponse> {
    const { contents } = createTranslateVoiceDto;

    // Chuẩn bị thông tin audio để trả về
    const audioInfo = voiceFile
      ? {
          fileName: voiceFile.originalname,
          fileSize: voiceFile.size,
          fileSizeFormatted: `${(voiceFile.size / 1024 / 1024).toFixed(2)} MB`,
          mimeType: voiceFile.mimetype,
          fieldName: voiceFile.fieldname,
        }
      : null;

    try {
      if (!voiceFile) {
        throw new BadRequestException('Voice file is required');
      }

      // Upload audio file và xử lý với Gemini
      const audioData = {
        inlineData: {
          data: voiceFile.buffer.toString('base64'),
          mimeType: voiceFile.mimetype,
        },
      };

      const responseGoogle = await this.googleGenAI.models.generateContent({
        model: 'gemini-2.0-flash-exp',
        contents: [
          {
            parts: [
              {
                text: contents || this.getMultiLanguagePrompt(),
              },
              audioData,
            ],
          },
        ],
      });

      const generatedText: string =
        responseGoogle.candidates?.[0]?.content?.parts?.[0]?.text ??
        'Failed to generate text or response was incomplete.';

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
          aiResponse = parsedResponse;
        } else {
          throw new Error('Invalid response format');
        }
      } catch (error) {
        this.logger.warn(
          'Failed to parse AI response as JSON, using fallback:',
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
        message: 'Data retrieved successfully',
        audioInfo: audioInfo,
        aiResponse: aiResponse,
        timestamp: new Date(),
        hasAudioFile: !!voiceFile,
      };
    } catch (err) {
      this.logger.error('Error processing request:', err);

      // Trả về thông tin audio ngay cả khi AI generation thất bại
      return {
        message: 'Audio file received but AI processing failed',
        audioInfo: audioInfo,
        aiResponse: {
          pinyin: null,
          china: null,
          vietnamese: null,
        },
        error: 'Failed to fetch data from Google GenAI',
        timestamp: new Date(),
        hasAudioFile: !!voiceFile,
      };
    }
  }
}
