import api from './axios'

// GET /account/profile/ -> { id, email, full_name, avatar }
export async function getProfile() {
    const { data } = await api.get('/account/profile/')
    return data
}

// PATCH /account/profile/ (multipart: full_name, avatar | remove_avatar) -> profile
export async function updateProfile(formData) {
    const { data } = await api.patch('/account/profile/', formData)
    return data
}

// POST /account/change-password/ { current_password, new_password, new_password2 } -> { detail }
// 400: field errors. On success the server ends every session, so the app must sign out.
export async function changePassword(body) {
    const { data } = await api.post('/account/change-password/', body)
    return data
}

// GET /account/addresses/ -> Address[] (default first, never paginated, max 10)
export async function getAddresses() {
    const { data } = await api.get('/account/addresses/')
    return data
}
export async function createAddress(body) {
    const { data } = await api.post('/account/addresses/', body)
    return data
}
export async function updateAddress(id, body) {
    const { data } = await api.patch(`/account/addresses/${id}/`, body)
    return data
}
export async function deleteAddress(id) {
    await api.delete(`/account/addresses/${id}/`)
}
