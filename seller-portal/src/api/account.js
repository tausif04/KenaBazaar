import { api } from "./client";

// The signed-in user's own name + picture (used for the shop owner).
export const getAccountProfile = () => api.get("/account/profile/").then((r) => r.data);
/** body: FormData (full_name, avatar | remove_avatar). The browser sets the multipart boundary. */
export const updateAccountProfile = (body) => api.patch("/account/profile/", body).then((r) => r.data);
export const changePassword = (body) => api.post("/account/change-password/", body).then((r) => r.data);
