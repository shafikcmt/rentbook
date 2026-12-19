import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { type AuthUser, AuthGuard, CurrentUser } from '../common/auth.guard';
import { SendMessageDto } from './chat.dto';
import { ChatService } from './chat.service';

/** Trip chat for the customer and the driver (same endpoints for both). */
@Controller('chat')
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get(':tripId')
  list(@CurrentUser() user: AuthUser, @Param('tripId') tripId: string) {
    return this.chat.list(user.id, tripId);
  }

  @Post(':tripId')
  send(
    @CurrentUser() user: AuthUser,
    @Param('tripId') tripId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chat.send(user.id, tripId, dto.body);
  }
}
