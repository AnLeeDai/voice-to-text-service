import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Dịch vụ chuyển đổi giọng nói sang văn bản đã sẵn sàng!';
  }
}
