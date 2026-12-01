export const queryKeys = {
    products: (params = {}) => ['products', params],
    product: (id) => ['product', String(id)],
    categories: ['categories'],
    cart: ['cart'],
    wishlist: ['wishlist'],
    orders: ['orders'],
    profile: ['account', 'profile'],
    addresses: ['account', 'addresses'],
    order: (id) => ['order', String(id)],
}