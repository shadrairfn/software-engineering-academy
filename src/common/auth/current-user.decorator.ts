import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { CurrentUserPayload } from './jwt-payload';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentUserPayload => {
    const request = context.switchToHttp().getRequest<{ user: CurrentUserPayload }>();
    return request.user;
  },
);
