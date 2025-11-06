import { IsOptional } from 'class-validator';

export class CreateTranslateVoiceDto {
  @IsOptional()
  targetLanguage: string;

  @IsOptional()
  contents?: string;
}
