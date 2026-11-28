import {
  Body, CanActivate, Controller, ExecutionContext, ForbiddenException, Get, Header, HttpCode,
  Injectable, Post, SetMetadata, UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import { createHash, randomBytes } from 'node:crypto';
import { Request } from 'express';
import { DataSource, IsNull, Repository } from 'typeorm';
import { AuthSession, Role, UserAccount } from '../database/entities';
import { verifyPassword } from './password';

const publicRoute = Symbol('publicRoute');
const routeRoles = Symbol('routeRoles');
const Public = () => SetMetadata(publicRoute, true);
export const Roles = (...roles: Role[]) => SetMetadata(routeRoles, roles);
export const allRoles = Object.values(Role);
const ttl = 15 * 60;
const lifetimeMs = 7 * 24 * 60 * 60 * 1000;
export const jwtIssuer = 'loan-auth';
export const jwtAudience = 'loan-api';

interface Claims {
  sub: string;
  sid: string;
  role: Role;
  exp: number;
}

export interface Actor {
  id: number;
  role: Role;
  sessionId: string;
}

type AuthenticatedRequest = Request & { actor: Actor };
export const CurrentActor = createParamDecorator((_, context: ExecutionContext): Actor =>
  context.switchToHttp().getRequest<AuthenticatedRequest>().actor,
);

class LoginDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(150)
  email!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}

class RefreshDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{43}$/)
  refreshToken!: string;
}

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserAccount) private readonly users: Repository<UserAccount>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
    private readonly db: DataSource,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const account = await this.users.createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.email = :email', { email: dto.email })
      .getOne();
    const valid = await verifyPassword(dto.password, account?.passwordHash);
    if (!account || !valid) throw new UnauthorizedException('Invalid email or password.');

    const refreshToken = randomBytes(32).toString('base64url');
    const session = await this.sessions.save({
      userId: account.userId,
      role: account.role,
      refreshTokenHash: digest(refreshToken),
      expiresAt: new Date(Date.now() + lifetimeMs),
      revokedAt: null,
    });
    return this.tokens(session, refreshToken);
  }

  async refresh(oldToken: string) {
    return this.db.transaction(async manager => {
      const session = await manager.findOne(AuthSession, {
        where: { refreshTokenHash: digest(oldToken), revokedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session || session.expiresAt.getTime() <= Date.now()) {
        throw new UnauthorizedException('Invalid or expired refresh token.');
      }
      const account = await manager.findOneBy(UserAccount, { userId: session.userId });
      if (!account || account.role !== session.role) {
        throw new UnauthorizedException('Sign in again to continue.');
      }
      const refreshToken = randomBytes(32).toString('base64url');
      await manager.update(AuthSession, session.sessionId, { refreshTokenHash: digest(refreshToken) });
      return this.tokens(session, refreshToken);
    });
  }

  async logout(actor: Actor): Promise<void> {
    await this.sessions.update(
      { sessionId: actor.sessionId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  async authenticate(token: string): Promise<Actor> {
    let claims: Claims;
    try {
      claims = await this.jwt.verifyAsync<Claims>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    const id = Number(claims.sub);
    if (!Number.isInteger(id) || id < 1 || id > 4294967295 || typeof claims.exp !== 'number' ||
        typeof claims.sid !== 'string' || !/^[a-f0-9-]{36}$/i.test(claims.sid)) {
      throw new UnauthorizedException('Invalid access token.');
    }
    const session = await this.sessions.findOne({
      where: { sessionId: claims.sid, userId: id, revokedAt: IsNull() },
      relations: { user: true },
    });
    if (!session || session.expiresAt.getTime() <= Date.now() ||
        session.role !== claims.role || session.user.role !== claims.role) {
      throw new UnauthorizedException('Session is no longer active.');
    }
    return { id, role: session.role, sessionId: session.sessionId };
  }

  async profile(actor: Actor) {
    return this.users.findOneByOrFail({ userId: actor.id });
  }

  private tokens(session: Pick<AuthSession, 'userId' | 'sessionId' | 'role'>, refreshToken: string) {
    const accessToken = this.jwt.sign({
      sub: String(session.userId), role: session.role, sid: session.sessionId,
    });
    return { accessToken, tokenType: 'Bearer', expiresIn: ttl, refreshToken };
  }
}

export function jwtOptions() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('Set JWT_SECRET to a random value at least 32 bytes long in your local .env.');
  }
  return {
    secret,
    signOptions: { algorithm: 'HS256' as const, issuer: jwtIssuer, audience: jwtAudience, expiresIn: ttl },
    verifyOptions: { algorithms: ['HS256' as const], issuer: jwtIssuer, audience: jwtAudience },
  };
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(publicRoute, handler)) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer ([^\s]+)$/i.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('A bearer access token is required.');
    request.actor = await this.auth.authenticate(match[1]);
    const allowed = this.reflector.getAllAndOverride<Role[]>(routeRoles, handler) ?? [];
    if (!allowed.includes(request.actor.role)) {
      throw new ForbiddenException('This role cannot perform the operation.');
    }
    return true;
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('refresh')
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 24, ttl: 60_000 } })
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Get('me')
  @Roles(...allRoles)
  @Header('Cache-Control', 'no-store')
  me(@CurrentActor() actor: Actor) {
    return this.auth.profile(actor);
  }

  @Post('logout')
  @Roles(...allRoles)
  @HttpCode(204)
  logout(@CurrentActor() actor: Actor) {
    return this.auth.logout(actor);
  }
}
