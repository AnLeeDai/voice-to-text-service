import {
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TranslateVoiceService } from './translate-voice.service';
import { CreateTranslateVoiceDto } from './dto/create-translate-voice.dto';
import type { AudioFile, TranslateVoiceResponse } from './types';

@Controller('translate-voice')
export class TranslateVoiceController {
  constructor(private readonly translateVoiceService: TranslateVoiceService) {}

  @Post('create')
  @UseInterceptors(FileInterceptor('voice'))
  create(
    @UploadedFile() voiceFile: AudioFile,
    @Body() createTranslateVoiceDto: CreateTranslateVoiceDto,
  ): Promise<TranslateVoiceResponse> {
    return this.translateVoiceService.create(
      voiceFile,
      createTranslateVoiceDto,
    );
  }
}
