import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../../api/admin";

export const adminKeys = {
  sellers: ["admin", "sellers"],
  summary: ["admin", "sellers", "summary"],
};

export const useSellerApplications = (params) =>
  useQuery({
    queryKey: [...adminKeys.sellers, "list", params],
    queryFn: () => api.listSellers(params),
    placeholderData: keepPreviousData,
  });

export const useSellerSummary = () => useQuery({ queryKey: adminKeys.summary, queryFn: api.getSellerSummary });

export function useReviewSeller() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, note }) => api.reviewSeller(id, action, note),
    // A decision moves a row between tabs and changes every count, so refresh the lists AND the summary.
    onSettled: () => qc.invalidateQueries({ queryKey: adminKeys.sellers }),
  });
}
