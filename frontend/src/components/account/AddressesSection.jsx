import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { MapPin, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import FormField from '../common/FormField'
import Modal from '../common/Modal'
import { EmptyState, ErrorState } from '../common/StateMessage'
import { useAddresses, useDeleteAddress, useSaveAddress } from '../../features/account/hooks'
import { applyServerErrors, setFormError } from '../../utils/formErrors'
import { getErrorMessage } from '../../utils/getErrorMessage'
import { buttonClasses } from '../../utils/ui'

export const MAX_ADDRESSES = 10
const FIELDS = ['label', 'recipient_name', 'phone', 'address_line', 'city', 'postal_code']

// The server accepts digits with an optional leading +, so strip spaces/dashes people type.
const cleanPhone = (v) => v.replace(/[\s-]/g, '')

const schema = z.object({
    label: z.string().trim().max(40, 'Keep the label short'),
    recipient_name: z.string().trim().min(1, 'Who will receive the parcel?').max(150),
    phone: z.string().refine((v) => /^\+?[0-9]{7,15}$/.test(cleanPhone(v)), 'Enter a valid phone number'),
    address_line: z.string().trim().min(5, 'Enter the full street address').max(255),
    city: z.string().trim().min(2, 'Enter your city').max(100),
    postal_code: z.string().trim().max(10, 'Postal code is too long'),
})

const EMPTY = { label: '', recipient_name: '', phone: '', address_line: '', city: '', postal_code: '' }

function AddressForm({ address, onDone }) {
    const save = useSaveAddress()
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: address ? Object.fromEntries(FIELDS.map((f) => [f, address[f] ?? ''])) : EMPTY,
    })

    const onSubmit = (values) =>
        save.mutate(
            { id: address?.id, ...values, phone: cleanPhone(values.phone) },
            {
                onSuccess: () => {
                    toast.success(address ? 'Address updated' : 'Address saved')
                    onDone()
                },
                onError: (error) => {
                    if (!applyServerErrors(error, setError, FIELDS)) setFormError(error, setError)
                },
            },
        )

    return (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
            {errors.root && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {errors.root.message}
                </div>
            )}
            <FormField label="Label (optional)" placeholder="Home, Office…" error={errors.label?.message} {...register('label')} />
            <FormField label="Recipient name" autoComplete="name" error={errors.recipient_name?.message} {...register('recipient_name')} />
            <FormField label="Phone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
            <FormField label="Street address" autoComplete="street-address" error={errors.address_line?.message} {...register('address_line')} />
            <div className="grid grid-cols-2 gap-3">
                <FormField label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
                <FormField label="Postal code (optional)" autoComplete="postal-code" error={errors.postal_code?.message} {...register('postal_code')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
                <button type="button" className={buttonClasses('outline', 'md')} onClick={onDone}>Cancel</button>
                <button type="submit" disabled={save.isPending} className={buttonClasses('primary', 'md')}>
                    {save.isPending ? 'Saving…' : 'Save address'}
                </button>
            </div>
        </form>
    )
}

function AddressCard({ address, onEdit, onDelete, onMakeDefault, busy }) {
    return (
        <li className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-semibold text-gray-900">
                        {address.label || 'Address'}
                        {address.is_default && (
                            <span className="ml-2 rounded-full bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-700">Default</span>
                        )}
                    </p>
                    <p className="mt-1 text-sm text-gray-700">{address.recipient_name} · {address.phone}</p>
                    <p className="text-sm text-gray-600">
                        {address.address_line}, {address.city}{address.postal_code ? ` ${address.postal_code}` : ''}
                    </p>
                </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={buttonClasses('outline', 'sm')} onClick={() => onEdit(address)} aria-label={`Edit ${address.label || 'address'}`}>Edit</button>
                {!address.is_default && (
                    <button type="button" className={buttonClasses('outline', 'sm')} disabled={busy} onClick={() => onMakeDefault(address)} aria-label={`Make ${address.label || 'address'} default`}>
                        Make default
                    </button>
                )}
                <button type="button" className={`${buttonClasses('ghost', 'sm')} text-red-600`} onClick={() => onDelete(address)} aria-label={`Delete ${address.label || 'address'}`}>
                    Delete
                </button>
            </div>
        </li>
    )
}

export default function AddressesSection() {
    const { data, isLoading, isError, error, refetch } = useAddresses()
    const save = useSaveAddress()
    const remove = useDeleteAddress()
    const [editing, setEditing] = useState(null) // null | 'new' | address
    const [deleting, setDeleting] = useState(null)

    if (isLoading) return <div className="h-32 animate-pulse rounded-xl bg-gray-100" role="status" aria-label="Loading addresses" />
    if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />

    const atLimit = data.length >= MAX_ADDRESSES
    const makeDefault = (address) =>
        save.mutate({ id: address.id, is_default: true }, {
            onSuccess: () => toast.success('Default address updated'),
            onError: (e) => toast.error(getErrorMessage(e)),
        })
    const confirmDelete = () =>
        remove.mutate(deleting.id, {
            onSuccess: () => toast.success('Address deleted'),
            onError: (e) => toast.error(getErrorMessage(e)),
            onSettled: () => setDeleting(null),
        })

    return (
        <div>
            {data.length === 0 ? (
                <EmptyState
                    icon={MapPin}
                    title="No saved addresses"
                    message="Save an address to fill in your details faster."
                />
            ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                    {data.map((a) => (
                        <AddressCard key={a.id} address={a} busy={save.isPending} onEdit={setEditing} onDelete={setDeleting} onMakeDefault={makeDefault} />
                    ))}
                </ul>
            )}

            <button
                type="button"
                disabled={atLimit}
                onClick={() => setEditing('new')}
                className={`${buttonClasses('outline', 'md')} mt-4`}
            >
                <Plus className="h-4 w-4" aria-hidden="true" /> Add address
            </button>
            {atLimit && <p className="mt-2 text-xs text-gray-600">You can save up to {MAX_ADDRESSES} addresses. Delete one to add another.</p>}

            <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add address' : 'Edit address'}>
                {editing !== null && <AddressForm address={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
            </Modal>

            <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete this address?">
                <p className="text-sm text-gray-700">
                    {deleting?.address_line}, {deleting?.city}. Past orders keep the address they were sent to.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className={buttonClasses('outline', 'md')} onClick={() => setDeleting(null)}>Cancel</button>
                    <button type="button" disabled={remove.isPending} className={`${buttonClasses('primary', 'md')} !bg-red-600 hover:!bg-red-700`} onClick={confirmDelete}>
                        {remove.isPending ? 'Deleting…' : 'Delete address'}
                    </button>
                </div>
            </Modal>
        </div>
    )
}
