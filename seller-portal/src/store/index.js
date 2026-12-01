import { configureStore } from "@reduxjs/toolkit";
import { setSessionExpiredHandler } from "../api/session";
import authReducer, { signedOut } from "./authSlice";
import uiReducer from "./uiSlice";

export const createStore = () => {
  const store = configureStore({ reducer: { auth: authReducer, ui: uiReducer } });
  // When the API layer gives up on refreshing, flip the app to "signed out"; guards do the redirect.
  setSessionExpiredHandler(() => store.dispatch(signedOut()));
  return store;
};

export const store = createStore();
