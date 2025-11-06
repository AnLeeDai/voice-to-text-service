import { Test, TestingModule } from '@nestjs/testing';
import { TranslateVoiceService } from './translate-voice.service';

describe('TranslateVoiceService', () => {
  let service: TranslateVoiceService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TranslateVoiceService],
    }).compile();

    service = module.get<TranslateVoiceService>(TranslateVoiceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
