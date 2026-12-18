import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

/**
 * Real-time channel for trip updates, new bids and live driver locations.
 * Clients join a room per trip: `trip:<tripId>`.
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class RealtimeGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('trip:join')
  joinTrip(@ConnectedSocket() client: Socket, @MessageBody() tripId: string) {
    void client.join(`trip:${tripId}`);
    return { joined: tripId };
  }

  /** Broadcast an update (status change, bid, driver location) to everyone following a trip. */
  emitTripUpdate(tripId: string, event: string, payload: unknown) {
    this.server.to(`trip:${tripId}`).emit(event, payload);
  }
}
