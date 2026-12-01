from rest_framework import viewsets, filters, permissions
from django_filters.rest_framework import DjangoFilterBackend
from .models import Product, Category
from .serializers import ProductSerializer, CategorySerializer
from .filters import ProductFilter
from .pagination import ProductPagination


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """Public storefront catalog. Writes live in /api/seller/products/."""
    queryset = (
        Product.objects.purchasable()
        .prefetch_related("categories", "variants", "images")
    )
    serializer_class = ProductSerializer
    pagination_class = ProductPagination
    permission_classes = [permissions.AllowAny]

    filter_backends = [DjangoFilterBackend, filters.OrderingFilter, filters.SearchFilter]
    filterset_class = ProductFilter
    ordering_fields = ["regular_price", "created_at"]
    ordering = ["-created_at"]
    search_fields = ["name", "description"]


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]   # public, like the product catalog

# Create your views here.
