import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { ChooseActiveRoleDto } from './dto/choose-active-role.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a user with one or more non-admin roles' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login and receive owned roles plus active-role session state' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('role')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Choose the active role for the current JWT session' })
  chooseActiveRole(@CurrentUser() user: CurrentUserPayload, @Body() dto: ChooseActiveRoleDto) {
    return this.authService.chooseActiveRole(user.sub, user.sid, dto);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current JWT session' })
  logout(@CurrentUser() user: CurrentUserPayload) {
    return this.authService.logout(user.sub, user.sid);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return current user profile, owned roles, and active role' })
  me(@CurrentUser() user: CurrentUserPayload) {
    return this.authService.getProfile(user.sub, user.sid);
  }
}
