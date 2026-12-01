import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../../api/account";

export const accountKeys = { profile: ["account", "profile"] };

export const useAccountProfile = () => useQuery({ queryKey: accountKeys.profile, queryFn: api.getAccountProfile });

export function useUpdateAccountProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateAccountProfile,
    onSuccess: (profile) => {
      qc.setQueryData(accountKeys.profile, profile);
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["seller", "profile"] }); // it embeds the owner's name
    },
  });
}

export const useChangePassword = () => useMutation({ mutationFn: api.changePassword });
