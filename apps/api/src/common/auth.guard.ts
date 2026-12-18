import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { RoleName } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuthUser {
  id: string;
  phone: string;
  name: string;
  roles: RoleName[];
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'BLOCKED';
}

export interface AccessPayload {
  sub: string;
  typ: 'access' | 'refresh';
}

const ROLES_KEY = 'roles';
/** Restrict a route to users having at least one of these roles. */
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);
export const ADMIN_ROLES: RoleName[] = ['SUPER_ADMIN', 'ADMIN'];
export const PARTNER_ROLES: RoleName[] = ['OWNER', 'DRIVER'];

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
  return req.user;
});

/** Bearer JWT guard. Loads the user fresh on each request so blocks and role changes apply at once. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new UnauthorizedException('Login required');

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token);
    } catch {
      throw new UnauthorizedException('Session expired');
    }
    if (payload.typ !== 'access') throw new UnauthorizedException('Wrong token');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        phone: true,
        name: true,
        status: true,
        roles: { select: { role: true } },
      },
    });
    if (!user) throw new UnauthorizedException('User not found');
    if (user.status === 'BLOCKED')
      throw new ForbiddenException('Account blocked. Please call support.');

    const authUser: AuthUser = {
      id: user.id,
      phone: user.phone,
      name: user.name,
      status: user.status,
      roles: user.roles.map((r) => r.role.name),
    };
    req.user = authUser;

    const required = this.reflector.getAllAndOverride<RoleName[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (required?.length && !required.some((r) => authUser.roles.includes(r))) {
      throw new ForbiddenException('Not allowed');
    }
    return true;
  }
}
