import { useDispatch } from 'react-redux'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    changePassword,
    createAddress,
    deleteAddress,
    getAddresses,
    getProfile,
    updateAddress,
    updateProfile,
} from '../../api/account.api'
import { queryKeys } from '../../api/queryKeys'
import { loggedOut, userUpdated } from '../auth/authSlice'
import { clearAuth } from '../auth/tokenStorage'

export const useProfile = () => useQuery({ queryKey: queryKeys.profile, queryFn: getProfile })

export function useUpdateProfile() {
    const qc = useQueryClient()
    const dispatch = useDispatch()
    return useMutation({
        mutationFn: updateProfile,
        onSuccess: (profile) => {
            qc.setQueryData(queryKeys.profile, profile)
            dispatch(userUpdated({ full_name: profile.full_name, avatar: profile.avatar }))
        },
    })
}

export const useChangePassword = () => useMutation({ mutationFn: changePassword })

// After a password change the server has already ended every session and cleared the cookie,
// so there is nothing to call: just forget the session in this browser.
export function useLocalSignOut() {
    const qc = useQueryClient()
    const dispatch = useDispatch()
    return () => {
        clearAuth()
        dispatch(loggedOut())
        qc.removeQueries({ queryKey: queryKeys.profile })
        qc.removeQueries({ queryKey: queryKeys.addresses })
        qc.removeQueries({ queryKey: queryKeys.orders })
        qc.removeQueries({ queryKey: queryKeys.wishlist })
        qc.invalidateQueries({ queryKey: queryKeys.cart })
    }
}

export const useAddresses = () => useQuery({ queryKey: queryKeys.addresses, queryFn: getAddresses })

// Any change can move the "default" badge on OTHER rows, so always refetch the whole (tiny) list.
function useAddressMutation(mutationFn) {
    const qc = useQueryClient()
    return useMutation({
        mutationFn,
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.addresses }),
    })
}

export const useSaveAddress = () =>
    useAddressMutation(({ id, ...body }) => (id ? updateAddress(id, body) : createAddress(body)))
export const useDeleteAddress = () => useAddressMutation(deleteAddress)
