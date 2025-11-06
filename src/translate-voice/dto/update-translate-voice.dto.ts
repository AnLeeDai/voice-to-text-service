import { PartialType } from '@nestjs/mapped-types';
import { CreateTranslateVoiceDto } from './create-translate-voice.dto';

export class UpdateTranslateVoiceDto extends PartialType(
  CreateTranslateVoiceDto,
) {}
