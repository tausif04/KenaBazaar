import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import FormField from '../common/FormField'
import { useChangePassword, useLocalSignOut } from '../../features/account/hooks'
import { applyServerErrors, setFormError } from '../../utils/formErrors'
import { buttonClasses } from '../../utils/ui'

const FIELDS = ['current_password', 'new_password', 'new_password2']

const schema = z
    .object({
        current_password: z.string().min(1, 'Enter your current password'),
        new_password: z.string().min(8, 'Use at least 8 characters'),
        new_password2: z.string().min(1, 'Please confirm the new password'),
    })
    .refine((v) => v.new_password === v.new_password2, { message: 'Passwords do not match', path: ['new_password2'] })

export default function PasswordSection() {
    const navigate = useNavigate()
    const change = useChangePassword()
    const signOutLocally = useLocalSignOut()
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { current_password: '', new_password: '', new_password2: '' },
    })

    const onSubmit = (values) =>
        change.mutate(values, {
            onSuccess: () => {
                // The server ended every session, this one included.
                toast.success('Password changed. Please log in again.')
                signOutLocally()
                navigate('/login', { replace: true })
            },
            onError: (error) => {
                if (!applyServerErrors(error, setError, FIELDS)) setFormError(error, setError)
            },
        })

    return (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {errors.root && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {errors.root.message}
                </div>
            )}
            <FormField
                label="Current password"
                type="password"
                autoComplete="current-password"
                error={errors.current_password?.message}
                {...register('current_password')}
            />
            <FormField
                label="New password"
                type="password"
                autoComplete="new-password"
                hint="At least 8 characters. Avoid common passwords."
                error={errors.new_password?.message}
                {...register('new_password')}
            />
            <FormField
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                error={errors.new_password2?.message}
                {...register('new_password2')}
            />
            <p className="text-xs text-gray-600">You'll be logged out on every device and need to log in again.</p>
            <button type="submit" disabled={change.isPending} className={buttonClasses('primary', 'md')}>
                {change.isPending ? 'Updating…' : 'Update password'}
            </button>
        </form>
    )
}
