import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { User } from 'lucide-react'
import toast from 'react-hot-toast'
import FormField from '../common/FormField'
import { ErrorState } from '../common/StateMessage'
import { useProfile, useUpdateProfile } from '../../features/account/hooks'
import { applyServerErrors } from '../../utils/formErrors'
import { getErrorMessage } from '../../utils/getErrorMessage'
import { buttonClasses } from '../../utils/ui'
import ImagePicker from './ImagePicker'

const schema = z.object({ full_name: z.string().trim().min(1, 'Please enter your name').max(150) })
const NO_CHANGE = { file: null, remove: false }

function ProfileForm({ profile }) {
    const update = useUpdateProfile()
    const [photo, setPhoto] = useState(NO_CHANGE)
    const [resetKey, setResetKey] = useState(0)
    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: { errors, isDirty },
    } = useForm({ resolver: zodResolver(schema), defaultValues: { full_name: profile.full_name } })

    useEffect(() => {
        reset({ full_name: profile.full_name })
    }, [profile.full_name, reset])

    const onSubmit = (values) => {
        // Multipart because the photo is a file. Only send the photo if it changed, so an
        // unrelated edit can never wipe it.
        const body = new FormData()
        body.append('full_name', values.full_name)
        if (photo.file) body.append('avatar', photo.file)
        else if (photo.remove) body.append('remove_avatar', 'true')
        update.mutate(body, {
            onSuccess: () => {
                setPhoto(NO_CHANGE)
                setResetKey((k) => k + 1)
                toast.success('Profile saved')
            },
            onError: (error) => {
                if (!applyServerErrors(error, setError, ['full_name', 'avatar'])) toast.error(getErrorMessage(error))
            },
        })
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <ImagePicker
                label="Profile photo"
                currentUrl={profile.avatar}
                resetKey={resetKey}
                onChange={setPhoto}
                fallback={<User className="h-8 w-8" aria-hidden="true" />}
            />
            <FormField label="Full name" autoComplete="name" error={errors.full_name?.message} {...register('full_name')} />
            <FormField
                label="Email"
                value={profile.email}
                readOnly
                disabled
                hint="This is your login email. It can't be changed here."
            />
            <button
                type="submit"
                disabled={update.isPending || !(isDirty || photo.file || photo.remove)}
                className={buttonClasses('primary', 'md')}
            >
                {update.isPending ? 'Saving…' : 'Save profile'}
            </button>
        </form>
    )
}

export default function ProfileSection() {
    const { data, isLoading, isError, error, refetch } = useProfile()
    if (isLoading) return <div className="h-64 animate-pulse rounded-xl bg-gray-100" role="status" aria-label="Loading profile" />
    if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
    return <ProfileForm profile={data} />
}
