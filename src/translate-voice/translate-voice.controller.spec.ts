import { Test, TestingModule } from '@nestjs/testing';
import { TranslateVoiceController } from './translate-voice.controller';
import { TranslateVoiceService } from './translate-voice.service';

describe('TranslateVoiceController', () => {
  let controller: TranslateVoiceController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TranslateVoiceController],
      providers: [TranslateVoiceService],
    }).compile();

    controller = module.get<TranslateVoiceController>(TranslateVoiceController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
