import { IsOptional, IsString } from 'class-validator';

export class CreateTranslateVoiceDto {
  @IsOptional()
  @IsString()
  targetLanguage?: string;

  @IsOptional()
  @IsString()
  model?: string;

  @IsOptional()
  @IsString()
  voice_url?: string;
}
