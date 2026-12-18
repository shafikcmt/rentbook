import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { VehicleType } from '@rentbook/types';
import type { Server, Socket } from 'socket.io';

/**
 * Real-time channel for trip updates, new bids and new requests.
 * Rooms: `trip:<tripId>` (customer + driver of a trip), `requests:<VehicleType>` (online partners).
 * Events: `trip:update` (TripDto), `trip:bid` (BidDto), `request:new` / `request:gone` ({ id }).
 * The web apps also poll, so sockets only make things feel instant.
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class RealtimeGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('trip:join')
  joinTrip(@ConnectedSocket() client: Socket, @MessageBody() tripId: string) {
    if (typeof tripId !== 'string' || tripId.length > 40) return { joined: false };
    void client.join(`trip:${tripId}`);
    return { joined: tripId };
  }

  @SubscribeMessage('requests:join')
  joinRequests(@ConnectedSocket() client: Socket, @MessageBody() type: string) {
    if (!(Object.values(VehicleType) as string[]).includes(type)) return { joined: false };
    void client.join(`requests:${type}`);
    return { joined: type };
  }

  /** Broadcast an update (status change, bid, driver location) to everyone following a trip. */
  emitTripUpdate(tripId: string, event: string, payload: unknown) {
    this.server?.to(`trip:${tripId}`).emit(event, payload);
  }

  emitRequest(vehicleType: string, event: 'request:new' | 'request:gone', payload: unknown) {
    this.server?.to(`requests:${vehicleType}`).emit(event, payload);
  }
}
