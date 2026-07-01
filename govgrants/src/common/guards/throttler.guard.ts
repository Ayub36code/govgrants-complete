// src/common/guards/throttler.guard.ts
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    // Use user ID when authenticated, otherwise fall back to IP
    const userId = req.user?.id;
    return userId ?? req.ips?.length ? req.ips[0] : req.ip;
  }
}
