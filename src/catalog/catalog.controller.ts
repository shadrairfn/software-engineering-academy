import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CatalogService } from './catalog.service';

@ApiTags('Public Catalog')
@Controller('public/products')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  @ApiOperation({ summary: 'List public products for guests and logged-in users' })
  listProducts() {
    return this.catalogService.listProducts();
  }

  @Get(':id')
  @ApiOperation({ summary: 'View a public read-only product detail' })
  getProductDetail(@Param('id') id: string) {
    return this.catalogService.getProductDetail(id);
  }
}
