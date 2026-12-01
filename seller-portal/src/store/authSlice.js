import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { restoreSession } from "../api/auth";

/** Try to turn the HttpOnly refresh cookie into an access token (runs once on app load). */
export const bootstrapSession = createAsyncThunk("auth/bootstrap", async () => {
  await restoreSession();
});

const authSlice = createSlice({
  name: "auth",
  // booting -> (authenticated | anonymous). Only the *state of the session* lives here;
  // who the user is (and their seller status) is server state, owned by TanStack Query.
  initialState: { status: "booting" },
  reducers: {
    signedIn: (state) => {
      state.status = "authenticated";
    },
    signedOut: (state) => {
      state.status = "anonymous";
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.fulfilled, (state) => {
        state.status = "authenticated";
      })
      .addCase(bootstrapSession.rejected, (state) => {
        state.status = "anonymous";
      });
  },
});

export const { signedIn, signedOut } = authSlice.actions;
export default authSlice.reducer;
