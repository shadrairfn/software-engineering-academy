import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@ApiTags('Seller Products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('SELLER')
@Controller('seller/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List products owned by the active Seller user store' })
  listMyProducts(@CurrentUser() user: CurrentUserPayload) {
    return this.productsService.listMyProducts(user.sub);
  }

  @Post()
  @ApiOperation({ summary: 'Create a product under the active Seller user store' })
  createProduct(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateProductDto) {
    return this.productsService.createProduct(user.sub, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a product owned by the active Seller user store' })
  updateProduct(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.updateProduct(user.sub, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete a product owned by the active Seller user store' })
  deleteProduct(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.productsService.deleteProduct(user.sub, id);
  }
}
