import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TranslateVoiceService } from './translate-voice.service';
import { TranslateVoiceController } from './translate-voice.controller';

@Module({
  imports: [ConfigModule],
  controllers: [TranslateVoiceController],
  providers: [TranslateVoiceService],
})
export class TranslateVoiceModule {}
